/**
 * Card processor (LLD §8.4): extract → classify → decide → apply.
 * Thin DOM layer over the pure classifier and rules engine. No chrome APIs,
 * so it runs unchanged under jsdom in fixture tests.
 */
import { classify } from '../classifier/classifier';
import { decide, type EvalContext } from '../engine/rules';
import { CARD_SELECTOR, COLLAPSIBLE_SHELF_SELECTOR, IGNORE_MUTATIONS_IN } from '../selectors/selector-map';
import { REVIEW_LIST_MAX } from '../shared/constants';
import type { CategoryId, ChannelKey, Decision, SurfaceId } from '../shared/types';
import { channelKeyString } from '../shared/channels';
import { cardContainer, extract, findCards, resolveSurface } from './extract';

export const ATTR_HIDDEN = 'data-ytf-hidden';
export const ATTR_EMPTY = 'data-ytf-empty';
export const ATTR_VERSION = 'data-ytf-v';
/**
 * Our per-card attributes. YouTube's newer view-model hosts (e.g.
 * yt-lockup-view-model in the watch sidebar and search) strip every attribute
 * they don't own when they re-render, so the controller observes these and
 * the processor restores them from its state (LLD §8.4.1).
 */
export const OWN_CARD_ATTRS: readonly string[] = [ATTR_VERSION, ATTR_HIDDEN];
const OWN_ATTR_SET = new Set(OWN_CARD_ATTRS);

export interface ProcessContext {
  evalCtx: EvalContext;
  corrections: Readonly<Record<string, CategoryId>>;
  /** Config version: changes whenever any decision input changes. */
  cfg: string;
  /** Surfaces where filtering is suspended (degraded, FR-21). */
  suspended: ReadonlySet<SurfaceId>;
}

export interface HiddenEntry {
  el: Element;
  surface: SurfaceId;
  title: string | null;
  channelName: string | null;
  channel: ChannelKey | null;
  videoId: string | null;
  decision: Decision;
}

interface CardState {
  cfg: string;
  key: string;
  surface: SurfaceId;
  hidden: boolean;
  entry: HiddenEntry | null;
}

export interface SurfaceStats {
  seen: number;
  withData: number;
  hiddenRevealable: number;
  hiddenShorts: number;
}

export interface FlushResult {
  processed: number;
  more: boolean;
  touched: Set<SurfaceId>;
  newHome: number;
  newHomeHidden: number;
}

export interface CounterDelta {
  cardsSeen: number;
  cardsHidden: number;
  unknownSeen: number;
}

const CLASSIFY_CACHE_MAX = 1000;

export class Processor {
  private state = new WeakMap<Element, CardState>();
  private pending = new Set<Element>();
  private hiddenBySurface = new Map<SurfaceId, Map<Element, HiddenEntry>>();
  private stats = new Map<SurfaceId, SurfaceStats>();
  private classifyCache = new Map<string, ReturnType<typeof classify>>();
  private correctionsRef: unknown = null;
  private counters: CounterDelta = { cardsSeen: 0, cardsHidden: 0, unknownSeen: 0 };
  private restored = 0;

  constructor(
    private readonly doc: Document,
    private readonly getCtx: () => ProcessContext,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /* ---------------- queueing ---------------- */

  /** Queue every card in the document (config change, route change). */
  invalidateAll(): void {
    const set = new Set<Element>();
    findCards(this.doc, set);
    for (const el of set) this.pending.add(el);
  }

  queueSubtree(node: Node): void {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.closest(IGNORE_MUTATIONS_IN)) return;
    findCards(el, this.pending);
    const owner = this.ownerCard(el);
    if (owner) this.pending.add(owner);
  }

  /** Mark the card that owns a mutated node dirty (handles recycled nodes). */
  queueOwner(node: Node): void {
    const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
    if (!el) return;
    const owner = this.ownerCard(el);
    if (owner) this.pending.add(owner);
  }

  handleMutations(records: readonly MutationRecord[]): void {
    let repair: Set<Element> | null = null;
    for (const r of records) {
      if (r.type === 'attributes' && r.attributeName && OWN_ATTR_SET.has(r.attributeName)) {
        (repair ??= new Set()).add(r.target as Element);
        continue;
      }
      if (r.type === 'childList') {
        for (const n of r.addedNodes) this.queueSubtree(n);
        this.queueOwner(r.target);
      } else {
        this.queueOwner(r.target);
      }
    }
    // Synchronous (still inside the MutationObserver microtask, before paint)
    // so a stripped card never flashes back into view.
    if (repair) for (const el of repair) this.repairCard(el);
  }

  /** Restore our attributes on a card whose host wiped them; re-evaluate if its content changed. */
  private repairCard(el: Element): void {
    const st = this.state.get(el);
    if (!st || !el.isConnected || this.domMatches(el, st)) return;
    if (st.cfg !== this.getCtx().cfg || extract(el).key !== st.key) {
      this.pending.add(el);
      return;
    }
    this.restoreDom(el, st);
  }

  private domMatches(el: Element, st: CardState): boolean {
    return el.getAttribute(ATTR_VERSION) === st.cfg && el.hasAttribute(ATTR_HIDDEN) === st.hidden;
  }

  private restoreDom(el: Element, st: CardState): void {
    this.restored++;
    el.setAttribute(ATTR_VERSION, st.cfg);
    if (st.hidden) el.setAttribute(ATTR_HIDDEN, st.entry?.decision.ruleId ?? '');
    else el.removeAttribute(ATTR_HIDDEN);
  }

  /** Times a card's attributes had to be restored after YouTube removed them (tests/diagnostics). */
  get restoredCount(): number {
    return this.restored;
  }

  private ownerCard(el: Element): Element | null {
    const card = el.closest(CARD_SELECTOR);
    return card ? cardContainer(card) : null;
  }

  hasPending(): boolean {
    return this.pending.size > 0;
  }

  /* ---------------- processing ---------------- */

  flush(budgetMs = Infinity): FlushResult {
    const ctx = this.getCtx();
    if (ctx.corrections !== this.correctionsRef) {
      this.classifyCache.clear();
      this.correctionsRef = ctx.corrections;
    }
    const start = this.now();
    const touched = new Set<SurfaceId>();
    const shelves = new Set<Element>();
    let processed = 0;
    let newHome = 0;
    let newHomeHidden = 0;

    for (const el of this.pending) {
      if (processed > 0 && this.now() - start > budgetMs) break;
      this.pending.delete(el);
      if (!el.isConnected) {
        this.forget(el);
        continue;
      }
      const res = this.processCard(el, ctx);
      if (!res) continue;
      processed++;
      touched.add(res.surface);
      if (res.isNew && res.surface === 'home') {
        newHome++;
        if (res.hidden) newHomeHidden++;
      }
      const shelf = el.parentElement?.closest(COLLAPSIBLE_SHELF_SELECTOR);
      if (shelf) shelves.add(shelf);
    }

    for (const shelf of shelves) this.updateShelf(shelf);
    return { processed, more: this.pending.size > 0, touched, newHome, newHomeHidden };
  }

  private processCard(
    el: Element,
    ctx: ProcessContext,
  ): { surface: SurfaceId; hidden: boolean; isNew: boolean } | null {
    const hit = resolveSurface(el);
    if (!hit) return null;
    const { surface } = hit;
    const prev = this.state.get(el);

    if (ctx.suspended.has(surface)) {
      if (prev?.hidden) this.setHidden(el, prev, false, null);
      return null;
    }

    const x = extract(el);
    if (prev && prev.cfg === ctx.cfg && prev.key === x.key && prev.surface === surface) {
      // Evaluated once per (cfg, content) — but the DOM must still reflect it.
      if (!this.domMatches(el, prev)) this.restoreDom(el, prev);
      return null;
    }

    const isNew = !prev || prev.key !== x.key;
    const cacheKey = `${x.channel ? channelKeyString(x.channel) : ''}|${x.channelName ?? ''}|${x.title ?? ''}`;
    let classification = this.classifyCache.get(cacheKey);
    if (!classification) {
      classification = classify(
        { title: x.title, channelName: x.channelName, channel: x.channel, kind: x.kind },
        ctx.corrections,
      );
      if (this.classifyCache.size >= CLASSIFY_CACHE_MAX) {
        const first = this.classifyCache.keys().next().value;
        if (first !== undefined) this.classifyCache.delete(first);
      }
      this.classifyCache.set(cacheKey, classification);
    }

    const decision = decide(
      { kind: x.kind, isAd: x.isAd, videoId: x.videoId, channel: x.channel, classification },
      surface,
      ctx.evalCtx,
    );
    const hidden = decision.action === 'hide';

    if (isNew) {
      const st = this.statsFor(surface);
      st.seen++;
      if (x.title || x.videoId) st.withData++;
      if (!x.isAd) {
        this.counters.cardsSeen++;
        if (classification.tier === 'unknown') this.counters.unknownSeen++;
      }
    }

    const entry: HiddenEntry | null = hidden
      ? { el, surface, title: x.title, channelName: x.channelName, channel: x.channel, videoId: x.videoId, decision }
      : null;
    const state: CardState = prev ?? { cfg: ctx.cfg, key: x.key, surface, hidden: false, entry: null };
    if (prev && prev.surface !== surface) this.removeEntry(prev);
    state.cfg = ctx.cfg;
    state.key = x.key;
    state.surface = surface;
    if (hidden && (!prev || !prev.hidden || isNew)) this.counters.cardsHidden++;
    this.setHidden(el, state, hidden, entry);
    this.state.set(el, state);
    el.setAttribute(ATTR_VERSION, ctx.cfg);
    return { surface, hidden, isNew };
  }

  private setHidden(el: Element, st: CardState, hidden: boolean, entry: HiddenEntry | null): void {
    this.removeEntry(st);
    st.hidden = hidden;
    st.entry = entry;
    if (hidden) {
      el.setAttribute(ATTR_HIDDEN, entry?.decision.ruleId ?? '');
      if (entry) {
        let m = this.hiddenBySurface.get(st.surface);
        if (!m) this.hiddenBySurface.set(st.surface, (m = new Map()));
        if (m.size < REVIEW_LIST_MAX) m.set(el, entry);
      }
    } else if (el.hasAttribute(ATTR_HIDDEN)) {
      el.removeAttribute(ATTR_HIDDEN);
    }
  }

  private removeEntry(st: CardState): void {
    if (st.entry) this.hiddenBySurface.get(st.surface)?.delete(st.entry.el);
  }

  private forget(el: Element): void {
    const st = this.state.get(el);
    if (st) this.removeEntry(st);
    this.state.delete(el);
  }

  private updateShelf(shelf: Element): void {
    const cards = new Set<Element>();
    findCards(shelf, cards);
    if (cards.size === 0) return;
    let all = true;
    for (const c of cards) {
      if (!c.hasAttribute(ATTR_HIDDEN)) {
        all = false;
        break;
      }
    }
    if (all) shelf.setAttribute(ATTR_EMPTY, '');
    else if (shelf.hasAttribute(ATTR_EMPTY)) shelf.removeAttribute(ATTR_EMPTY);
  }

  private statsFor(s: SurfaceId): SurfaceStats {
    let st = this.stats.get(s);
    if (!st) this.stats.set(s, (st = { seen: 0, withData: 0, hiddenRevealable: 0, hiddenShorts: 0 }));
    return st;
  }

  /* ---------------- queries ---------------- */

  /** Revealable hidden entries on a surface (excludes Shorts — not revealable, D-07). */
  hiddenEntries(surface: SurfaceId): HiddenEntry[] {
    const m = this.hiddenBySurface.get(surface);
    if (!m) return [];
    const out: HiddenEntry[] = [];
    for (const [el, e] of m) {
      if (!el.isConnected) {
        m.delete(el);
        continue;
      }
      if (e.decision.ruleId === 'R3_SHORTS') continue;
      out.push(e);
    }
    return out;
  }

  hiddenCount(surface: SurfaceId): number {
    return this.hiddenEntries(surface).length;
  }

  /** Visible (connected, processed) cards on a surface and how many are hidden. */
  surfaceTotals(surface: SurfaceId): { total: number; hidden: number } {
    const cards = new Set<Element>();
    findCards(this.doc, cards);
    let total = 0;
    let hidden = 0;
    for (const c of cards) {
      const st = this.state.get(c);
      if (!st || st.surface !== surface) continue;
      total++;
      if (st.hidden) hidden++;
    }
    return { total, hidden };
  }

  surfaceStats(surface: SurfaceId): SurfaceStats {
    return { ...this.statsFor(surface) };
  }

  takeCounters(): CounterDelta {
    const c = this.counters;
    this.counters = { cardsSeen: 0, cardsHidden: 0, unknownSeen: 0 };
    return c;
  }

  /** Route change: per-page stats reset; DOM state is kept (cards may persist). */
  resetPageStats(): void {
    this.stats.clear();
  }

  /** Un-hide everything on one surface (degraded) without forgetting state. */
  releaseSurface(surface: SurfaceId): void {
    const m = this.hiddenBySurface.get(surface);
    this.doc.querySelectorAll(`[${ATTR_HIDDEN}]`).forEach((el) => {
      const st = this.state.get(el);
      if (st && st.surface === surface) this.setHidden(el, st, false, null);
    });
    m?.clear();
  }

  /** Remove every trace from the DOM (inert / disabled). */
  clearAll(): void {
    this.pending.clear();
    this.hiddenBySurface.clear();
    this.doc.querySelectorAll(`[${ATTR_HIDDEN}],[${ATTR_EMPTY}],[${ATTR_VERSION}]`).forEach((el) => {
      el.removeAttribute(ATTR_HIDDEN);
      el.removeAttribute(ATTR_EMPTY);
      el.removeAttribute(ATTR_VERSION);
    });
    this.state = new WeakMap();
  }
}
