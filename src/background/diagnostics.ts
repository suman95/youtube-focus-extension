/**
 * Local counters (always on, local only) and the opt-in diagnostics queue
 * (FR-23, LLD §11.2). All writes are serialised.
 */
import { DIAG_ENDPOINT, DIAG_QUEUE_MAX, K } from '../shared/constants';
import { bumpCounters, makeEvent, type Counters, type DayCounters, type DiagEvent, type DiagEventName } from '../shared/diagnostics';
import { readSettingsOnly } from '../shared/storage';
import { serial } from './queue';

export function bump(delta: Partial<DayCounters>, now = Date.now()): Promise<void> {
  return serial(async () => {
    const got = await chrome.storage.local.get(K.counters);
    const cur = (got[K.counters] ?? {}) as Counters;
    await chrome.storage.local.set({ [K.counters]: bumpCounters(cur, now, delta) });
  });
}

/** Queue a diagnostics event if (and only if) the user opted in. */
export async function record(name: DiagEventName, props: Record<string, string | number> = {}, now = Date.now()): Promise<void> {
  const ev = makeEvent(name, props, now);
  if (!ev) return;
  const s = await readSettingsOnly();
  if (!s.diagnostics.optIn) return;
  await serial(async () => {
    const got = await chrome.storage.local.get(K.diagQueue);
    const q = Array.isArray(got[K.diagQueue]) ? (got[K.diagQueue] as DiagEvent[]) : [];
    q.push(ev);
    while (q.length > DIAG_QUEUE_MAX) q.shift();
    await chrome.storage.local.set({ [K.diagQueue]: q });
  });
}

export async function clearQueue(): Promise<void> {
  await serial(() => chrome.storage.local.remove(K.diagQueue));
}

/** Hourly flush. No-op in this build (DIAG_ENDPOINT is empty). */
export async function flush(): Promise<void> {
  if (!DIAG_ENDPOINT) return;
  const s = await readSettingsOnly();
  if (!s.diagnostics.optIn || !s.diagnostics.installId) return;
  const got = await chrome.storage.local.get(K.diagQueue);
  const q = Array.isArray(got[K.diagQueue]) ? (got[K.diagQueue] as DiagEvent[]) : [];
  if (q.length === 0) return;
  const res = await fetch(DIAG_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ installId: s.diagnostics.installId, events: q }),
    credentials: 'omit',
  });
  if (res.ok) {
    await serial(async () => {
      const again = await chrome.storage.local.get(K.diagQueue);
      const cur = Array.isArray(again[K.diagQueue]) ? (again[K.diagQueue] as DiagEvent[]) : [];
      await chrome.storage.local.set({ [K.diagQueue]: cur.slice(q.length) });
    });
  }
}
