/**
 * chrome.storage wrappers. The only write path for settings is updateSettings().
 */
import { K } from './constants';
import { resolveSettings } from './settings';
import type { Settings } from './types';

export async function readRawSettings(): Promise<unknown> {
  const got = await chrome.storage.local.get(K.settings);
  return got[K.settings];
}

/**
 * Load + migrate + validate. Persists the result when it changed, and keeps a
 * raw backup when the stored value was corrupt (E-14). Safe to call from
 * extension pages and the service worker; content scripts use readSettingsOnly.
 */
export async function loadSettings(): Promise<Settings> {
  const raw = await readRawSettings();
  const r = resolveSettings(raw);
  if (r.reset) {
    let backup: string;
    try {
      backup = JSON.stringify(raw).slice(0, 200_000);
    } catch {
      backup = String(raw);
    }
    await chrome.storage.local.set({ [K.settingsBackup]: backup, [K.settings]: r.settings });
  } else if (r.changed) {
    await chrome.storage.local.set({ [K.settings]: r.settings });
  }
  return r.settings;
}

/** Read without writing back (content scripts never write). */
export async function readSettingsOnly(): Promise<Settings> {
  return resolveSettings(await readRawSettings()).settings;
}

export async function saveSettings(s: Settings): Promise<void> {
  await chrome.storage.local.set({ [K.settings]: s });
}

/** Read → mutate → write. Mutator returns the next value (pure). */
export async function updateSettings(mutator: (s: Settings) => Settings): Promise<Settings> {
  const cur = await loadSettings();
  const next = mutator(cur);
  await saveSettings(next);
  return next;
}
