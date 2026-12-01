/**
 * Alarm scheduling (LLD §9). Idempotent: derives the desired alarms from
 * settings and creates/clears to match. Past timestamps fire immediately.
 */
import { ALARM, DIAG_ENDPOINT } from '../shared/constants';
import type { Settings } from '../shared/types';

export interface DesiredAlarms {
  pauseEnd: number | null;
  sessionEnd: number | null;
  diagFlush: boolean;
}

export function desiredAlarms(s: Settings): DesiredAlarms {
  return {
    pauseEnd: s.state === 'paused' && s.pauseUntil !== null ? s.pauseUntil : null,
    sessionEnd:
      s.state !== 'off' && s.session && s.session.endsAt !== null && s.session.completedAt === null
        ? s.session.endsAt
        : null,
    diagFlush: s.diagnostics.optIn && DIAG_ENDPOINT !== '',
  };
}

async function syncOne(name: string, when: number | null): Promise<void> {
  const existing = await chrome.alarms.get(name);
  if (when === null) {
    if (existing) await chrome.alarms.clear(name);
    return;
  }
  const at = Math.max(when, Date.now() + 500);
  if (existing && Math.abs(existing.scheduledTime - at) < 1000) return;
  await chrome.alarms.create(name, { when: at });
}

export async function syncAlarms(s: Settings): Promise<void> {
  const d = desiredAlarms(s);
  await syncOne(ALARM.pauseEnd, d.pauseEnd);
  await syncOne(ALARM.sessionEnd, d.sessionEnd);
  const flush = await chrome.alarms.get(ALARM.diagFlush);
  if (d.diagFlush && !flush) await chrome.alarms.create(ALARM.diagFlush, { periodInMinutes: 60 });
  if (!d.diagFlush && flush) await chrome.alarms.clear(ALARM.diagFlush);
}
