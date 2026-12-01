/**
 * Pure state transitions (LLD §4.4). Every function takes `now` explicitly
 * so it is deterministic and unit-testable. Callers persist the result.
 */
import type { FilterState, ModeId, PauseMinutes, Settings } from './types';
import { presetDefaults } from './presets';
import { randomId } from './util';

/** State as it should be treated right now (expired pause counts as on). */
export function effectiveState(s: Settings, now: number): FilterState {
  if (s.state === 'paused' && (s.pauseUntil === null || now >= s.pauseUntil)) return 'on';
  return s.state;
}

export function isSessionComplete(s: Settings, now: number): boolean {
  const sess = s.session;
  if (!sess || s.state === 'off') return false;
  // Prompt is pending while the session has an end time that has passed
  // (whether or not the service worker has stamped completedAt yet).
  return sess.endsAt !== null && (sess.completedAt !== null || now >= sess.endsAt);
}

function newSession(mode: ModeId, now: number, plannedMin: number | null) {
  return {
    id: randomId(),
    mode,
    startedAt: now,
    plannedMin,
    endsAt: plannedMin ? now + plannedMin * 60000 : null,
    completedAt: null,
    pausedMs: 0,
  };
}

/** Bank the elapsed pause time into the session. */
function settlePause(s: Settings, now: number): void {
  if (s.state === 'paused' && s.session && s.pausedAt !== null) {
    const end = s.pauseUntil !== null ? Math.min(now, s.pauseUntil) : now;
    s.session.pausedMs += Math.max(0, end - s.pausedAt);
  }
  s.pauseUntil = null;
  s.pausedAt = null;
}

/**
 * Select / activate a mode (FR-01). Starting a different mode, or starting
 * from Off, begins a new focus session (reveals are scoped to the session id).
 */
export function activateMode(s: Settings, mode: ModeId, now: number, plannedMin?: number | null): Settings {
  const n = structuredCloneSafe(s);
  const eff = effectiveState(n, now);
  const sameRunning = eff !== 'off' && n.activeMode === mode && n.session && n.session.mode === mode;
  settlePause(n, now);
  n.activeMode = mode;
  n.state = 'on';
  if (!sameRunning) {
    const planned = plannedMin === undefined ? n.prefs.sessionMin : plannedMin;
    n.session = newSession(mode, now, planned);
  } else if (plannedMin !== undefined) {
    n.session = setPlanned(n, plannedMin, now).session;
  }
  return n;
}

/** Change planned duration of the running session (popup chips). */
export function setPlanned(s: Settings, plannedMin: number | null, now: number): Settings {
  const n = structuredCloneSafe(s);
  n.prefs.sessionMin = plannedMin;
  if (n.session) {
    n.session.plannedMin = plannedMin;
    n.session.endsAt = plannedMin ? now + plannedMin * 60000 : null;
    n.session.completedAt = null;
  }
  return n;
}

export function pause(s: Settings, minutes: PauseMinutes, now: number): Settings {
  const n = structuredCloneSafe(s);
  if (effectiveState(n, now) === 'off') return n;
  settlePause(n, now);
  n.state = 'paused';
  n.pausedAt = now;
  n.pauseUntil = now + minutes * 60000;
  n.prefs.pauseMin = minutes;
  return n;
}

export function resume(s: Settings, now: number): Settings {
  const n = structuredCloneSafe(s);
  if (n.state !== 'paused') return n;
  settlePause(n, now);
  n.state = 'on';
  return n;
}

export function turnOff(s: Settings, now: number): Settings {
  const n = structuredCloneSafe(s);
  settlePause(n, now);
  n.state = 'off';
  n.session = null;
  return n;
}

/** Turn filtering back on using the last mode. */
export function turnOn(s: Settings, now: number): Settings {
  return activateMode(s, s.activeMode, now);
}

/** Mark a due session as complete. Mode stays on (D-05). */
export function completeSessionIfDue(s: Settings, now: number): { settings: Settings; completed: boolean } {
  const sess = s.session;
  if (!sess || sess.endsAt === null || sess.completedAt !== null || now < sess.endsAt || s.state === 'off') {
    return { settings: s, completed: false };
  }
  const n = structuredCloneSafe(s);
  n.session!.completedAt = now;
  return { settings: n, completed: true };
}

/** "Keep going": convert to open-ended, dismiss prompt. */
export function keepGoing(s: Settings, now: number): Settings {
  const n = structuredCloneSafe(s);
  if (n.session) {
    n.session.endsAt = null;
    if (n.session.completedAt === null) n.session.completedAt = now;
  }
  return n;
}

export function otherMode(m: ModeId): ModeId {
  return m === 'study' ? 'research' : 'study';
}

export function resetModeToPreset(s: Settings, mode: ModeId): Settings {
  const n = structuredCloneSafe(s);
  n.modes[mode] = presetDefaults(mode);
  return n;
}

/** Normalise an expired pause in storage (SW alarm / startup). */
export function normalisePause(s: Settings, now: number): { settings: Settings; changed: boolean } {
  if (s.state === 'paused' && s.pauseUntil !== null && now >= s.pauseUntil) {
    return { settings: resume(s, now), changed: true };
  }
  return { settings: s, changed: false };
}

function structuredCloneSafe<T>(v: T): T {
  return typeof structuredClone === 'function' ? structuredClone(v) : (JSON.parse(JSON.stringify(v)) as T);
}
