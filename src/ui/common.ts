/** Shared helpers for extension pages (popup, options, onboarding). */
import { K } from '../shared/constants';
import { resolveSettings } from '../shared/settings';
import { loadSettings, updateSettings } from '../shared/storage';
import type { Settings } from '../shared/types';

export { h } from '../content/ui/dom';

export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};

let chain: Promise<unknown> = Promise.resolve();

/** Serialised settings write from a page; returns the new value. */
export function mutate(fn: (s: Settings) => Settings): Promise<Settings> {
  const run = chain.then(() => updateSettings(fn));
  chain = run.catch(() => undefined);
  return run;
}

export { loadSettings };

/** Subscribe to settings changes from any context. */
export function onSettings(cb: (s: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && K.settings in changes) cb(resolveSettings(changes[K.settings]!.newValue).settings);
  });
}

export function sendEvent(name: string, props: Record<string, string | number> = {}): void {
  chrome.runtime.sendMessage({ type: 'event', name, props }).catch(() => undefined);
}

/** Announce text to screen readers via a polite live region on the page. */
export function announce(text: string): void {
  let live = document.getElementById('ytf-live');
  if (!live) {
    live = document.createElement('div');
    live.id = 'ytf-live';
    live.className = 'sr';
    live.setAttribute('aria-live', 'polite');
    document.body.append(live);
  }
  live.textContent = '';
  setTimeout(() => (live!.textContent = text), 30);
}

/** Focus an existing YouTube tab or open a new one. */
export async function openYouTube(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/*' });
    const t = tabs[0];
    if (t?.id !== undefined) {
      await chrome.tabs.update(t.id, { active: true });
      if (t.windowId !== undefined) await chrome.windows.update(t.windowId, { focused: true });
      return;
    }
  } catch {
    /* fall through */
  }
  await chrome.tabs.create({ url: 'https://www.youtube.com/' });
}
