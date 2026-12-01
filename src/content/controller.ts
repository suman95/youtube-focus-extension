/**
 * Content-script main stage (LLD §8.4–§8.10).
 * Owns: settings/reveals snapshot, config version, html gate attributes,
 * navigation detection, MutationObserver → rAF flush, chips/panel/toast,
 * route guard, health, page stats, counters batching, inert transition.
 */
import { makeMatcher, addToList } from '../shared/channels';
import { FRAME_BUDGET_MS, EMPTY_BATCH_CAP, K } from '../shared/constants';
import { countBucket } from '../shared/diagnostics';
import type { PageStats, ToWorker } from '../shared/messages';
import { resolveSettings } from '../shared/settings';
import { effectiveState, isSessionComplete } from '../shared/state';
import type { FilterState, Settings, SurfaceId } from '../shared/types';
import { fnv1a } from '../shared/util';
import { surfaceMode, type EvalContext } from '../engine/rules';
import { CHIP_ANCHORS, SEARCH_FILTER_CHIPS } from '../selectors/selector-map';
import { Health } from './health';
import { OWN_CARD_ATTRS, Processor, type HiddenEntry, type ProcessContext } from './processor';
import { parseRoute, primarySurface, type Route } from './route';
import { RouteGuard, type GuardCause } from './route-guard';
import { BlockedPage } from './ui/blocked-page';
import { Chip } from './ui/chip';
import { ReviewPanel } from './ui/review-panel';
import { SessionToast } from './ui/toast';

export const STYLE_ID = 'ytf-style';
export const ATTR_SHORTS = 'data-ytf-shorts';
export const ATTR_INERT = 'data-ytf-inert';
export const ATTR_STOP_CONT = 'data-ytf-stop-continuation';
export const ATTR_SHORTS_CHIP = 'data-ytf-shorts-chip';

const CHIP_SURFACES: readonly SurfaceId[] = ['home', 'watchSidebar', 'search'];
const COUNTER_FLUSH_MS = 5000;
const HOME_BATCH_GAP_MS = 400;
const LIVENESS_MS = 2000;
const UI_TAGS = 'ytf-chip, ytf-panel, ytf-toast, ytf-blocked';

interface RevealsRecord {
  sessionId: string;
  ids: string[];
}

export interface ControllerOptions {
  token: string;
}

export class Controller {
  private settings: Settings = resolveSettings(undefined).settings;
  private revealsRec: RevealsRecord | null = null;
  private effState: FilterState = 'off';
  private cfg = '';
  private ctx!: ProcessContext;
  private route: Route;
  private loaded = false;
  private inert = false;

  private processor: Processor;
  private health: Health;
  private guard: RouteGuard;
  private blockedPage: BlockedPage;
  private panel: ReviewPanel;
  private toast: SessionToast;
  private chips = new Map<SurfaceId, Chip>();

  private observer: MutationObserver | null = null;
  private abort = new AbortController();
  private rafId: number | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private stateTimer: ReturnType<typeof setTimeout> | null = null;
  private liveness: ReturnType<typeof setInterval> | null = null;
  private counterTimer: ReturnType<typeof setTimeout> | null = null;

  // E-08 home fetch-loop cap
  private homeBatch = { fresh: 0, hidden: 0 };
  private homeBatchTimer: ReturnType<typeof setTimeout> | null = null;
  private homeAllHiddenStreak = 0;
  private continuationCapped = false;

  // per page view
  private pageHiddenMax = 0;

  private onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string) =>
    this.guardFn(() => this.handleStorage(changes, area));
  private onRuntimeMessage = (
    msg: unknown,
    sender: chrome.runtime.MessageSender,
    respond: (r: unknown) => void,
  ): boolean | undefined => {
    if (this.inert || sender.id !== chrome.runtime.id) return undefined;
    if (msg && typeof msg === 'object' && (msg as { type?: unknown }).type === 'getPageStats') {
      respond(this.pageStats());
    }
    return undefined;
  };

  constructor(
    private readonly doc: Document,
    private readonly opts: ControllerOptions,
  ) {
    this.route = parseRoute(location.href);
    this.processor = new Processor(doc, () => this.ctx);
    this.health = new Health(doc, (s) => this.onDegraded(s));
    this.blockedPage = new BlockedPage(
      () => location.assign('/'),
      () => this.send({ type: 'pause', minutes: 15 }),
    );
    this.guard = new RouteGuard(doc, this.blockedPage, () => {
      this.send({ type: 'event', name: 'shorts_route_blocked', props: {} });
    });
    this.panel = new ReviewPanel({
      reveal: (e) => this.reveal(e),
      allowChannel: (e) => this.allowChannel(e),
    });
    this.toast = new SessionToast((a) => this.send({ type: 'sessionAction', action: a }));
    this.rebuildCtx();
  }

  /* ================= lifecycle ================= */

  async start(): Promise<void> {
    const sig = { signal: this.abort.signal, capture: true } as const;
    chrome.storage.onChanged.addListener(this.onStorage);
    chrome.runtime.onMessage.addListener(this.onRuntimeMessage);

    // Navigation detection: union of signals (LLD §8.2).
    this.doc.addEventListener('yt-navigate-finish', () => this.guardFn(() => this.checkRoute()), sig);
    window.addEventListener('popstate', () => this.guardFn(() => this.checkRoute()), sig);
    const nav = (window as unknown as { navigation?: EventTarget }).navigation;
    if (nav) {
      nav.addEventListener(
        'navigate',
        (e) =>
          this.guardFn(() => {
            const url = (e as unknown as { destination?: { url?: string } }).destination?.url;
            if (url) this.guard.preBlock(parseRoute(url), this.mode.shorts, this.effState);
          }),
        { signal: this.abort.signal },
      );
      nav.addEventListener('navigatesuccess', () => this.guardFn(() => this.checkRoute()), {
        signal: this.abort.signal,
      });
    }
    window.addEventListener('pagehide', () => this.guardFn(() => this.endPageView()), sig);
    this.doc.addEventListener(
      'visibilitychange',
      () => this.guardFn(() => this.doc.visibilityState === 'hidden' && this.flushCounters()),
      sig,
    );

    this.liveness = setInterval(() => this.checkAlive(), LIVENESS_MS);

    try {
      const [local, session] = await Promise.all([
        chrome.storage.local.get(K.settings),
        chrome.storage.session.get(K.reveals).catch(() => ({}) as Record<string, unknown>),
      ]);
      if (this.inert) return;
      this.settings = resolveSettings(local[K.settings]).settings;
      this.revealsRec = parseReveals((session as Record<string, unknown>)[K.reveals]);
    } catch (err) {
      if (isContextInvalidated(err)) return this.goInert();
      // Storage unreadable: stay with defaults (filtering off) — never break YouTube.
    }
    this.loaded = true;
    this.applySettings('settings');

    this.observer = new MutationObserver((records) =>
      this.guardFn(() => {
        this.processor.handleMutations(records);
        this.schedule();
      }),
    );
    this.observer.observe(this.doc.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href', 'title', ...OWN_CARD_ATTRS],
    });

    this.onRouteChange(this.route, true);
  }

  /** Remove every trace and stop (E-13, E-16). */
  goInert(): void {
    if (this.inert) return;
    this.inert = true;
    try {
      this.observer?.disconnect();
      this.abort.abort();
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      for (const t of this.timers) clearTimeout(t);
      if (this.stateTimer) clearTimeout(this.stateTimer);
      if (this.homeBatchTimer) clearTimeout(this.homeBatchTimer);
      if (this.counterTimer) clearTimeout(this.counterTimer);
      if (this.liveness) clearInterval(this.liveness);
      this.health.stop();
      try {
        chrome.storage.onChanged.removeListener(this.onStorage);
        chrome.runtime.onMessage.removeListener(this.onRuntimeMessage);
      } catch {
        /* context already gone */
      }
      this.panel.close(false);
      this.toast.hide();
      this.guard.reset();
      for (const c of this.chips.values()) c.unmount();
      this.chips.clear();
      this.doc.querySelectorAll(UI_TAGS).forEach((el) => el.remove());
      this.processor.clearAll();
      this.doc.querySelectorAll(`[${ATTR_SHORTS_CHIP}]`).forEach((el) => el.removeAttribute(ATTR_SHORTS_CHIP));
      this.doc.getElementById(STYLE_ID)?.remove();
      const html = this.doc.documentElement;
      for (const a of [...html.getAttributeNames()]) if (a.startsWith('data-ytf-')) html.removeAttribute(a);
      html.setAttribute(ATTR_INERT, '');
    } catch {
      /* never throw into YouTube */
    }
  }

  private checkAlive(): void {
    let alive = false;
    try {
      alive = !!chrome.runtime?.id;
    } catch {
      alive = false;
    }
    const w = window as unknown as { __ytfInstance?: string };
    if (!alive || w.__ytfInstance !== this.opts.token) this.goInert();
  }

  /** Every DOM callback runs inside this (LLD §8.9). */
  private guardFn(fn: () => unknown): void {
    if (this.inert) return;
    try {
      fn();
    } catch (err) {
      if (isContextInvalidated(err)) this.goInert();
      else if (DEBUG) console.warn('[Studywise]', err);
    }
  }

  private send(msg: ToWorker): void {
    if (this.inert) return;
    try {
      chrome.runtime.sendMessage(msg).catch((err: unknown) => {
        if (isContextInvalidated(err)) this.goInert();
      });
    } catch (err) {
      if (isContextInvalidated(err)) this.goInert();
    }
  }

  /* ================= settings / config ================= */

  private get mode() {
    return this.settings.modes[this.settings.activeMode];
  }

  private handleStorage(changes: Record<string, chrome.storage.StorageChange>, area: string): void {
    if (area === 'local' && K.settings in changes) {
      this.settings = resolveSettings(changes[K.settings]!.newValue).settings;
      this.applySettings('settings');
    } else if (area === 'session' && K.reveals in changes) {
      this.revealsRec = parseReveals(changes[K.reveals]!.newValue);
      this.applySettings('settings');
    }
  }

  /** Recompute effective state + cfg; re-evaluate everything if it changed. */
  private applySettings(cause: 'settings' | 'timer'): void {
    if (!this.loaded) return;
    const prevState = this.effState;
    const now = Date.now();
    this.effState = effectiveState(this.settings, now);
    this.armStateTimer(now);

    const prevCfg = this.cfg;
    this.rebuildCtx();
    this.applyGate();

    const resumed = prevState === 'paused' && this.effState === 'on';
    const gc: GuardCause = resumed ? 'resume' : 'settings';
    this.guard.evaluate(this.route, this.mode.shorts, this.effState, this.settings.activeMode, gc);

    if (isSessionComplete(this.settings, now) && this.settings.session) {
      this.toast.show(this.settings.session.id, this.settings.activeMode);
    } else {
      this.toast.hide();
    }

    if (this.cfg !== prevCfg || cause === 'timer') {
      if (this.effState !== 'on') this.resetContinuationCap();
      this.processor.invalidateAll();
      this.schedule();
    }
  }

  /** Wake up locally when a pause expires or a session ends (alarms may lag). */
  private armStateTimer(now: number): void {
    if (this.stateTimer) clearTimeout(this.stateTimer);
    this.stateTimer = null;
    const s = this.settings;
    const due: number[] = [];
    if (s.state === 'paused' && s.pauseUntil !== null && s.pauseUntil > now) due.push(s.pauseUntil);
    if (s.state !== 'off' && s.session?.endsAt && s.session.completedAt === null && s.session.endsAt > now) {
      due.push(s.session.endsAt);
    }
    if (due.length === 0) return;
    const wait = Math.min(...due) - now + 50;
    this.stateTimer = setTimeout(() => this.guardFn(() => this.applySettings('timer')), Math.min(wait, 2 ** 31 - 1));
  }

  private rebuildCtx(): void {
    const s = this.settings;
    const sessionId = s.session?.id ?? null;
    const ids =
      this.revealsRec && sessionId && this.revealsRec.sessionId === sessionId ? this.revealsRec.ids : [];
    const reveals = new Set(ids);
    const mode = s.modes[s.activeMode];
    const evalCtx: EvalContext = {
      state: this.effState,
      mode,
      reveals,
      allow: makeMatcher(s.channels.allow),
      block: makeMatcher(s.channels.block),
    };
    this.cfg = fnv1a(
      JSON.stringify([
        this.effState,
        s.activeMode,
        mode,
        s.channels,
        s.corrections,
        sessionId,
        [...reveals].sort(),
        this.health.list().sort(),
      ]),
    );
    this.ctx = { evalCtx, corrections: s.corrections, cfg: this.cfg, suspended: this.health.suspended };
  }

  /** html gate attributes read by the injected stylesheet (LLD §8.1). */
  private applyGate(): void {
    const html = this.doc.documentElement;
    const level = this.effState === 'on' ? this.mode.shorts : 'show';
    if (html.getAttribute(ATTR_SHORTS) !== level) html.setAttribute(ATTR_SHORTS, level);
  }

  /* ================= navigation ================= */

  private checkRoute(): void {
    const r = parseRoute(location.href);
    if (r.path !== this.route.path || r.shortsId !== this.route.shortsId) this.onRouteChange(r, false);
  }

  private onRouteChange(r: Route, initial: boolean): void {
    if (!initial) this.endPageView();
    this.route = r;
    this.processor.resetPageStats();
    this.health.start(primarySurface(r));
    this.rebuildCtx();
    this.panel.close(false);
    this.resetContinuationCap();
    this.guard.evaluate(r, this.mode.shorts, this.effState, this.settings.activeMode, 'navigation');
    this.processor.invalidateAll();
    this.schedule();
  }

  /** Emit cards_hidden once per page view (diagnostics; counts only). */
  private endPageView(): void {
    const surface = primarySurface(this.route);
    if (surface && this.effState === 'on' && surfaceMode(surface, this.mode) !== 'off') {
      this.send({
        type: 'event',
        name: 'cards_hidden',
        props: { surface, count_bucket: countBucket(this.pageHiddenMax) },
      });
    }
    this.pageHiddenMax = 0;
    this.flushCounters();
  }

  /* ================= processing ================= */

  private schedule(): void {
    if (this.inert || this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.guardFn(() => this.flush());
    });
  }

  /** Exposed for tests. */
  flush(): void {
    if (!this.loaded) return;
    this.checkRoute();
    const res = this.processor.flush(FRAME_BUDGET_MS);
    if (res.more) this.schedule();

    for (const s of res.touched) this.health.checkExtraction(s, this.processor.surfaceStats(s));
    if (res.newHome > 0) this.trackHomeBatch(res.newHome, res.newHomeHidden);
    this.markShortsChips();
    this.renderChips();
    this.queueCounters();
    if (this.panel.isOpen() && this.panel.openSurface) {
      this.panel.update(this.processor.hiddenEntries(this.panel.openSurface), this.settings.activeMode);
    }
  }

  /** Text-labelled Shorts controls that CSS can't target (search filter chip, unlabelled tabs). */
  private markShortsChips(): void {
    if (this.route.kind !== 'search' && this.route.kind !== 'channel' && this.route.kind !== 'channelShorts') return;
    this.doc.querySelectorAll(`${SEARCH_FILTER_CHIPS}, yt-tab-shape:not([tab-title])`).forEach((el) => {
      if (el.hasAttribute(ATTR_SHORTS_CHIP)) return;
      if (el.textContent?.trim() === 'Shorts') el.setAttribute(ATTR_SHORTS_CHIP, '');
    });
  }

  private trackHomeBatch(fresh: number, hidden: number): void {
    this.homeBatch.fresh += fresh;
    this.homeBatch.hidden += hidden;
    if (this.homeBatchTimer) clearTimeout(this.homeBatchTimer);
    this.homeBatchTimer = setTimeout(
      () =>
        this.guardFn(() => {
          this.homeBatchTimer = null;
          const { fresh: f, hidden: h } = this.homeBatch;
          this.homeBatch = { fresh: 0, hidden: 0 };
          if (f > 0 && f === h) this.homeAllHiddenStreak++;
          else this.homeAllHiddenStreak = 0;
          if (this.homeAllHiddenStreak >= EMPTY_BATCH_CAP && !this.continuationCapped) {
            this.continuationCapped = true;
            this.doc.documentElement.setAttribute(ATTR_STOP_CONT, '');
            this.renderChips();
          }
        }),
      HOME_BATCH_GAP_MS,
    );
  }

  private resetContinuationCap(): void {
    this.homeAllHiddenStreak = 0;
    this.homeBatch = { fresh: 0, hidden: 0 };
    this.continuationCapped = false;
    this.doc.documentElement.removeAttribute(ATTR_STOP_CONT);
  }

  private renderChips(): void {
    const primary = primarySurface(this.route);
    for (const s of CHIP_SURFACES) {
      const active =
        s === primary &&
        this.effState === 'on' &&
        surfaceMode(s, this.mode) !== 'off' &&
        !this.health.isDegraded(s);
      const anchorSel = CHIP_ANCHORS[s];
      const anchor = active && anchorSel ? this.doc.querySelector(anchorSel) : null;
      let chip = this.chips.get(s);
      if (!active || !anchor) {
        chip?.unmount();
        continue;
      }
      const count = this.processor.hiddenCount(s);
      if (count > this.pageHiddenMax) this.pageHiddenMax = count;
      if (!chip) {
        chip = new Chip(
          (opener) => this.guardFn(() => this.openPanel(s, opener)),
          () => this.guardFn(() => this.loadMore()),
        );
        this.chips.set(s, chip);
      }
      let empty = false;
      if (s === 'home' && count > 0) {
        const t = this.processor.surfaceTotals('home');
        empty = t.total > 0 && t.hidden === t.total;
      }
      chip.mount(anchor);
      chip.render({ count, mode: this.settings.activeMode, empty, capped: this.continuationCapped });
    }
  }

  private openPanel(s: SurfaceId, opener: HTMLElement): void {
    this.panel.open(s, this.processor.hiddenEntries(s), this.settings.activeMode, opener);
  }

  private loadMore(): void {
    this.resetContinuationCap();
    this.renderChips();
  }

  private reveal(e: HiddenEntry): void {
    if (!e.videoId) return;
    this.send({ type: 'reveal', videoId: e.videoId, surface: e.surface, ruleId: e.decision.ruleId });
    // Optimistic: reveal immediately; the SW write echoes back via onChanged.
    const sid = this.settings.session?.id;
    if (sid) {
      const ids = this.revealsRec?.sessionId === sid ? [...this.revealsRec.ids] : [];
      if (!ids.includes(e.videoId)) ids.push(e.videoId);
      this.revealsRec = { sessionId: sid, ids };
      this.applySettings('settings');
    }
  }

  private allowChannel(e: HiddenEntry): void {
    if (!e.channel) return;
    const name = e.channelName ?? e.channel.handle ?? e.channel.id ?? 'Channel';
    const msg: ToWorker = { type: 'allowChannel', name, surface: e.surface };
    if (e.channel.id) msg.id = e.channel.id;
    if (e.channel.handle) msg.handle = e.channel.handle;
    this.send(msg);
    const ref = { name, addedAt: Date.now(), ...(e.channel.id ? { id: e.channel.id } : {}), ...(e.channel.handle ? { handle: e.channel.handle } : {}) };
    this.settings = addToList(this.settings, 'allow', ref).settings;
    this.applySettings('settings');
  }

  private onDegraded(s: SurfaceId): void {
    this.processor.releaseSurface(s);
    this.chips.get(s)?.unmount();
    if (this.panel.openSurface === s) this.panel.close();
    this.send({ type: 'health', surface: s });
    this.rebuildCtx();
  }

  /* ================= counters / stats ================= */

  private queueCounters(): void {
    if (this.counterTimer) return;
    this.counterTimer = setTimeout(() => {
      this.counterTimer = null;
      this.guardFn(() => this.flushCounters());
    }, COUNTER_FLUSH_MS);
  }

  private flushCounters(): void {
    const c = this.processor.takeCounters();
    if (c.cardsSeen === 0 && c.cardsHidden === 0 && c.unknownSeen === 0) return;
    this.send({ type: 'counters', delta: c });
  }

  pageStats(): PageStats {
    const hiddenBySurface: Partial<Record<SurfaceId, number>> = {};
    let total = 0;
    for (const s of CHIP_SURFACES) {
      const n = this.processor.hiddenCount(s);
      if (n > 0) {
        hiddenBySurface[s] = n;
        total += n;
      }
    }
    return {
      route: this.route.kind,
      hiddenBySurface,
      totalHidden: total,
      shortsHidden: this.effState === 'on' && this.mode.shorts !== 'show',
      degraded: this.health.list(),
    };
  }
}

declare const DEBUG: boolean;

function parseReveals(v: unknown): RevealsRecord | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as { sessionId?: unknown; ids?: unknown };
  if (typeof r.sessionId !== 'string' || !Array.isArray(r.ids)) return null;
  return { sessionId: r.sessionId, ids: r.ids.filter((x): x is string => typeof x === 'string') };
}

export function isContextInvalidated(err: unknown): boolean {
  const m = err instanceof Error ? err.message : String(err);
  return /Extension context invalidated|context invalidated/i.test(m);
}
