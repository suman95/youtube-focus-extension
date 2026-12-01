/**
 * Runtime message router (LLD §9.1). Validates sender and payload shape;
 * anything unexpected is dropped silently.
 */
import { addToList } from '../shared/channels';
import { K, REVEALS_MAX } from '../shared/constants';
import { isValidVideoId, type ToWorker } from '../shared/messages';
import { activateMode, keepGoing, otherMode, pause, turnOff } from '../shared/state';
import { PAUSE_OPTIONS, type ChannelRef, type PauseMinutes, type SurfaceId } from '../shared/types';
import { isRecord, normaliseHandle } from '../shared/util';
import { readSettingsOnly, updateSettings } from '../shared/storage';
import { bump, record } from './diagnostics';
import { serial } from './queue';
import type { DiagEventName } from '../shared/diagnostics';

const SURFACES: readonly SurfaceId[] = ['home', 'watchSidebar', 'search', 'subscriptions', 'channel', 'playlistPanel', 'endScreens', 'other'];
const CONTENT_EVENTS: ReadonlySet<DiagEventName> = new Set(['cards_hidden', 'shorts_route_blocked']);
const PAGE_EVENTS: ReadonlySet<DiagEventName> = new Set(['pause', 'mode_activated', 'session_ended']);

export function isTrustedSender(sender: chrome.runtime.MessageSender, selfId: string): 'content' | 'page' | null {
  if (sender.id !== selfId) return null;
  if (sender.tab) {
    const url = sender.tab.url ?? sender.url ?? '';
    return /^https:\/\/www\.youtube\.com\//.test(url) ? 'content' : null;
  }
  const base = `chrome-extension://${selfId}`;
  if (sender.origin !== undefined) return sender.origin === base ? 'page' : null;
  return sender.url === base || sender.url?.startsWith(`${base}/`) ? 'page' : null;
}

function isSurface(v: unknown): v is SurfaceId {
  return typeof v === 'string' && (SURFACES as readonly string[]).includes(v);
}

/** Validate an untrusted message into a ToWorker, or null. */
export function parseMessage(m: unknown): ToWorker | null {
  if (!isRecord(m) || typeof m.type !== 'string') return null;
  switch (m.type) {
    case 'reveal':
      if (!isValidVideoId(m.videoId) || !isSurface(m.surface) || typeof m.ruleId !== 'string') return null;
      return { type: 'reveal', videoId: m.videoId, surface: m.surface, ruleId: m.ruleId.slice(0, 40) };
    case 'allowChannel': {
      if (!isSurface(m.surface) || typeof m.name !== 'string') return null;
      const id = typeof m.id === 'string' && /^UC[\w-]{10,40}$/.test(m.id) ? m.id : undefined;
      const handle = typeof m.handle === 'string' && /^@[^\s/?#]{1,100}$/.test(m.handle) ? normaliseHandle(m.handle) : undefined;
      const name = m.name.replace(/\s+/g, ' ').trim().slice(0, 200);
      if (!name && !id && !handle) return null;
      const out: ToWorker = { type: 'allowChannel', name: name || handle || id || '', surface: m.surface };
      if (id) out.id = id;
      if (handle) out.handle = handle;
      return out;
    }
    case 'pause':
      return PAUSE_OPTIONS.includes(m.minutes as PauseMinutes) ? { type: 'pause', minutes: m.minutes as PauseMinutes } : null;
    case 'sessionAction':
      return m.action === 'keepGoing' || m.action === 'switchMode' || m.action === 'turnOff'
        ? { type: 'sessionAction', action: m.action }
        : null;
    case 'event':
      if (typeof m.name !== 'string' || !isRecord(m.props)) return null;
      return { type: 'event', name: m.name as DiagEventName, props: m.props as Record<string, string | number> };
    case 'counters': {
      if (!isRecord(m.delta)) return null;
      const delta: Record<string, number> = {};
      for (const k of ['cardsSeen', 'cardsHidden', 'unknownSeen'] as const) {
        const v = m.delta[k];
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) delta[k] = Math.floor(v);
      }
      return { type: 'counters', delta };
    }
    case 'health':
      return isSurface(m.surface) ? { type: 'health', surface: m.surface } : null;
    default:
      return null;
  }
}

export async function handleMessage(msg: ToWorker, from: 'content' | 'page', now = Date.now()): Promise<void> {
  switch (msg.type) {
    case 'reveal': {
      const s = await readSettingsOnly();
      const sid = s.session?.id;
      if (!sid) return;
      await serial(async () => {
        const got = await chrome.storage.session.get(K.reveals);
        const cur = got[K.reveals] as { sessionId?: string; ids?: string[] } | undefined;
        const ids = cur?.sessionId === sid && Array.isArray(cur.ids) ? cur.ids : [];
        if (!ids.includes(msg.videoId)) ids.push(msg.videoId);
        while (ids.length > REVEALS_MAX) ids.shift();
        await chrome.storage.session.set({ [K.reveals]: { sessionId: sid, ids } });
      });
      await bump({ reveals: 1 }, now);
      if (msg.surface !== 'playlistPanel') {
        await record('reveal_used', { surface: msg.surface, rule_id: msg.ruleId }, now);
      }
      return;
    }
    case 'allowChannel': {
      const ref: ChannelRef = { name: msg.name, addedAt: now };
      if (msg.id) ref.id = msg.id;
      if (msg.handle) ref.handle = msg.handle;
      await updateSettingsSerial((s) => addToList(s, 'allow', ref).settings);
      await record('allowlist_added', {}, now);
      return;
    }
    case 'pause':
      await updateSettingsSerial((s) => pause(s, msg.minutes, now));
      await record('pause', { length: msg.minutes }, now);
      return;
    case 'sessionAction':
      await updateSettingsSerial((s) => {
        if (msg.action === 'keepGoing') return keepGoing(s, now);
        if (msg.action === 'switchMode') return activateMode(s, otherMode(s.activeMode), now);
        return turnOff(s, now);
      });
      return;
    case 'event':
      if (from === 'content' && !CONTENT_EVENTS.has(msg.name)) return;
      if (from === 'page' && !PAGE_EVENTS.has(msg.name) && !CONTENT_EVENTS.has(msg.name)) return;
      if (msg.name === 'shorts_route_blocked') await bump({ shortsBlocked: 1 }, now);
      await record(msg.name, msg.props, now);
      return;
    case 'counters':
      await bump(msg.delta, now);
      return;
    case 'health': {
      await serial(async () => {
        const got = await chrome.storage.session.get(K.health);
        const cur = (isRecord(got[K.health]) ? got[K.health] : {}) as Record<string, number>;
        cur[msg.surface] = now;
        await chrome.storage.session.set({ [K.health]: cur });
      });
      await bump({ degraded: 1 }, now);
      await record('degraded', { surface: msg.surface }, now);
      return;
    }
  }
}

export function updateSettingsSerial(m: Parameters<typeof updateSettings>[0]) {
  return serial(() => updateSettings(m));
}
