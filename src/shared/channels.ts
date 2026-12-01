/**
 * Channel identity and list matching (LLD §6.4, E-15, D-06).
 */
import type { ChannelKey, ChannelRef, Settings } from './types';
import { normaliseHandle, normaliseName } from './util';

export interface ChannelMatcher {
  has(key: ChannelKey | null): boolean;
}

export function makeMatcher(refs: readonly ChannelRef[]): ChannelMatcher {
  const ids = new Set<string>();
  const handles = new Set<string>();
  const names = new Set<string>();
  for (const r of refs) {
    if (r.id) ids.add(r.id);
    if (r.handle) handles.add(normaliseHandle(r.handle));
    // Name-only entries match by normalised display name (last resort).
    if (!r.id && !r.handle && r.name) names.add(normaliseName(r.name));
  }
  return {
    has(key) {
      if (!key) return false;
      if (key.id && ids.has(key.id)) return true;
      if (key.handle && handles.has(key.handle)) return true;
      if (key.nameKey && names.has(key.nameKey)) return true;
      return false;
    },
  };
}

/** Two refs denote the same channel. */
export function sameChannel(a: ChannelRef, b: ChannelRef): boolean {
  if (a.id && b.id) return a.id === b.id;
  if (a.handle && b.handle) return normaliseHandle(a.handle) === normaliseHandle(b.handle);
  if (!a.id && !a.handle && !b.id && !b.handle) return normaliseName(a.name) === normaliseName(b.name);
  return false;
}

/** Stable key for corrections / dedupe. */
export function channelKeyString(k: ChannelKey | ChannelRef): string | null {
  if (k.id) return k.id;
  if (k.handle) return normaliseHandle(k.handle);
  const nk = 'nameKey' in k && k.nameKey ? k.nameKey : 'name' in k && k.name ? normaliseName(k.name) : '';
  return nk ? `name:${nk}` : null;
}

export type ListName = 'allow' | 'block';

/**
 * Add a channel to one list and remove it from the other (D-06: mutually
 * exclusive). Returns the updated settings and whether it moved lists.
 */
export function addToList(
  s: Settings,
  list: ListName,
  ref: ChannelRef,
): { settings: Settings; movedFrom: ListName | null } {
  const other: ListName = list === 'allow' ? 'block' : 'allow';
  const n: Settings = { ...s, channels: { allow: [...s.channels.allow], block: [...s.channels.block] } };
  const before = n.channels[other].length;
  n.channels[other] = n.channels[other].filter((r) => !sameChannel(r, ref));
  const movedFrom = n.channels[other].length !== before ? other : null;
  const existingIdx = n.channels[list].findIndex((r) => sameChannel(r, ref));
  if (existingIdx >= 0) {
    const existing = n.channels[list][existingIdx]!;
    // Enrich an existing entry with stronger identity if we learned it.
    n.channels[list][existingIdx] = {
      ...existing,
      id: existing.id ?? ref.id,
      handle: existing.handle ?? ref.handle,
    };
  } else {
    n.channels[list].push(ref);
  }
  return { settings: n, movedFrom };
}

export function removeFromList(s: Settings, list: ListName, ref: ChannelRef): Settings {
  return {
    ...s,
    channels: { ...s.channels, [list]: s.channels[list].filter((r) => !sameChannel(r, ref)) },
  };
}

/**
 * Parse user input from Options: "@handle", "https://www.youtube.com/@handle",
 * "https://www.youtube.com/channel/UC…", "UC…".
 */
export function parseChannelInput(input: string, now: number): ChannelRef | null {
  const t = input.trim();
  if (!t) return null;
  const idMatch = t.match(/(?:^|\/channel\/)(UC[\w-]{20,24})(?:[/?#]|$)/);
  if (idMatch) return { id: idMatch[1]!, name: idMatch[1]!, addedAt: now };
  const handleMatch = t.match(/(?:^|youtube\.com\/)(@[\w.\-·]{3,100})(?:[/?#]|$)/i);
  if (handleMatch) {
    const h = normaliseHandle(decodeURIComponent(handleMatch[1]!));
    return { handle: h, name: handleMatch[1]!, addedAt: now };
  }
  return null;
}
