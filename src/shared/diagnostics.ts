/**
 * Opt-in aggregate diagnostics schema + local counters (FR-23, PRD §11.2).
 * Props are validated against a fixed allowlist so free-form strings
 * (titles, URLs, ids, names, search terms) can never be queued.
 */
import { COUNTER_RETENTION_DAYS } from './constants';
import { MODE_IDS } from './types';
import { dayKey } from './util';

export type DiagEventName =
  | 'mode_activated'
  | 'session_ended'
  | 'cards_hidden'
  | 'reveal_used'
  | 'allowlist_added'
  | 'shorts_route_blocked'
  | 'degraded'
  | 'pause';

export const COUNT_BUCKETS = ['0', '1-5', '6-20', '21-50', '51+'] as const;
export const PLANNED_BUCKETS = ['none', '<=25', '<=50', '<=90', '>90'] as const;
const SURFACES = ['home', 'watchSidebar', 'search', 'subscriptions', 'channel', 'endScreens', 'other'] as const;
const RULE_IDS = ['R3_SURFACE_HIDE_ALL', 'R6_BLOCK', 'R7_HIGH', 'R8_MEDIUM', 'R9_UNKNOWN'] as const;

const SCHEMA: Record<DiagEventName, Record<string, readonly (string | number)[]>> = {
  mode_activated: { mode: MODE_IDS },
  session_ended: { mode: MODE_IDS, planned_bucket: PLANNED_BUCKETS, outcome: ['completed', 'switched', 'turned_off'] },
  cards_hidden: { surface: SURFACES, count_bucket: COUNT_BUCKETS },
  reveal_used: { surface: SURFACES, rule_id: RULE_IDS },
  allowlist_added: {},
  shorts_route_blocked: {},
  degraded: { surface: SURFACES },
  pause: { length: [5, 15, 30, 60] },
};

export interface DiagEvent {
  name: DiagEventName;
  props: Record<string, string | number>;
  day: string;
}

export function countBucket(n: number): (typeof COUNT_BUCKETS)[number] {
  if (n <= 0) return '0';
  if (n <= 5) return '1-5';
  if (n <= 20) return '6-20';
  if (n <= 50) return '21-50';
  return '51+';
}

export function plannedBucket(min: number | null): (typeof PLANNED_BUCKETS)[number] {
  if (!min) return 'none';
  if (min <= 25) return '<=25';
  if (min <= 50) return '<=50';
  if (min <= 90) return '<=90';
  return '>90';
}

/** Returns a sanitised event, or null if the payload doesn't fit the schema. */
export function makeEvent(name: unknown, props: unknown, now: number): DiagEvent | null {
  if (typeof name !== 'string' || !(name in SCHEMA)) return null;
  const schema = SCHEMA[name as DiagEventName];
  const p = (typeof props === 'object' && props !== null ? props : {}) as Record<string, unknown>;
  const out: Record<string, string | number> = {};
  for (const [key, allowed] of Object.entries(schema)) {
    const v = p[key];
    if (!(allowed as readonly unknown[]).includes(v)) return null;
    out[key] = v as string | number;
  }
  // Extra keys are rejected outright rather than silently dropped.
  if (Object.keys(p).some((k) => !(k in schema))) return null;
  return { name: name as DiagEventName, props: out, day: dayKey(now) };
}

/* ---------- local counters (always on, local only, rolling 30 days) ---------- */

export interface DayCounters {
  sessions: number;
  sessionsCompleted: number;
  cardsHidden: number;
  cardsSeen: number;
  unknownSeen: number;
  reveals: number;
  degraded: number;
  shortsBlocked: number;
}

export type Counters = Record<string, DayCounters>;

export function emptyDay(): DayCounters {
  return { sessions: 0, sessionsCompleted: 0, cardsHidden: 0, cardsSeen: 0, unknownSeen: 0, reveals: 0, degraded: 0, shortsBlocked: 0 };
}

export function bumpCounters(c: Counters, now: number, delta: Partial<DayCounters>): Counters {
  const key = dayKey(now);
  const next: Counters = {};
  const cutoff = dayKey(now - COUNTER_RETENTION_DAYS * 86400000);
  for (const [k, v] of Object.entries(c)) if (k > cutoff) next[k] = v;
  const day = { ...emptyDay(), ...(next[key] ?? {}) };
  for (const [k, v] of Object.entries(delta) as [keyof DayCounters, number][]) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) day[k] += Math.min(v, 10000);
  }
  next[key] = day;
  return next;
}
