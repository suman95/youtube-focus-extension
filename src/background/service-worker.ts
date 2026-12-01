/**
 * Service worker entry (LLD §9). Stateless: everything lives in storage.
 * All listeners are registered synchronously at top level (MV3 wake-up).
 */
import { ALARM, K } from '../shared/constants';
import { plannedBucket } from '../shared/diagnostics';
import { completeSessionIfDue, normalisePause, turnOff } from '../shared/state';
import { loadSettings, readSettingsOnly } from '../shared/storage';
import { resolveSettings } from '../shared/settings';
import type { Settings } from '../shared/types';
import { syncAlarms } from './alarms';
import { updateBadge } from './badge';
import { bump, flush, record } from './diagnostics';
import { handleMessage, isTrustedSender, parseMessage, updateSettingsSerial } from './messages';

async function openSessionStorageToContent(): Promise<void> {
  try {
    await chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });
  } catch {
    /* older Chrome */
  }
}

async function refresh(s?: Settings): Promise<void> {
  const settings = s ?? (await readSettingsOnly());
  await syncAlarms(settings);
  await updateBadge(settings);
}

chrome.runtime.onInstalled.addListener((details) => {
  void (async () => {
    await openSessionStorageToContent();
    const s = await updateSettingsSerial((x) => normalisePause(x, Date.now()).settings);
    await refresh(s);
    if (details.reason === 'install' && !s.onboardingComplete) {
      await chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
    }
  })();
});

chrome.runtime.onStartup.addListener(() => {
  void (async () => {
    await openSessionStorageToContent();
    const now = Date.now();
    const s = await updateSettingsSerial((x) => {
      let n = normalisePause(x, now).settings;
      if (n.prefs.startup === 'off' && n.state !== 'off') n = turnOff(n, now);
      return n;
    });
    await refresh(s);
  })();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !(K.settings in changes)) return;
  const ch = changes[K.settings]!;
  const next = resolveSettings(ch.newValue).settings;
  const prev = ch.oldValue === undefined ? null : resolveSettings(ch.oldValue).settings;
  void refresh(next);
  void sessionTransitions(prev, next);
});

/** Session/diagnostic bookkeeping derived from settings diffs (single place for all writers). */
async function sessionTransitions(prev: Settings | null, next: Settings): Promise<void> {
  const now = Date.now();
  const pSess = prev?.session ?? null;
  const nSess = next.session;
  if (pSess?.id === nSess?.id) return;
  if (pSess && pSess.completedAt === null) {
    await record('session_ended', {
      mode: pSess.mode,
      planned_bucket: plannedBucket(pSess.plannedMin),
      outcome: nSess ? 'switched' : 'turned_off',
    }, now);
  }
  if (nSess) {
    await bump({ sessions: 1 }, now);
    await record('mode_activated', { mode: nSess.mode }, now);
  }
  if (pSess) await chrome.storage.session.remove(K.reveals).catch(() => undefined);
}

chrome.alarms.onAlarm.addListener((alarm) => {
  void (async () => {
    const now = Date.now();
    if (alarm.name === ALARM.pauseEnd) {
      await updateSettingsSerial((s) => normalisePause(s, now).settings);
    } else if (alarm.name === ALARM.sessionEnd) {
      let completed = false;
      let snapshot: Settings | null = null;
      await updateSettingsSerial((s) => {
        const r = completeSessionIfDue(s, now);
        completed = r.completed;
        snapshot = r.settings;
        return r.settings;
      });
      const done = snapshot as Settings | null;
      if (completed && done?.session) {
        await bump({ sessionsCompleted: 1 }, now);
        await record('session_ended', {
          mode: done.session.mode,
          planned_bucket: plannedBucket(done.session.plannedMin),
          outcome: 'completed',
        }, now);
        await updateBadge(done, now);
      }
    } else if (alarm.name === ALARM.diagFlush) {
      await flush().catch(() => undefined);
    }
  })();
});

chrome.runtime.onMessage.addListener((raw, sender, respond) => {
  const from = isTrustedSender(sender, chrome.runtime.id);
  if (!from) return undefined;
  const msg = parseMessage(raw);
  if (!msg) return undefined;
  handleMessage(msg, from)
    .then(() => respond({ ok: true }))
    .catch(() => respond({ ok: false }));
  return true;
});

// Cold start of the worker (e.g. after an update without onInstalled ordering guarantees).
void (async () => {
  await openSessionStorageToContent();
  await refresh(await loadSettings());
})();
