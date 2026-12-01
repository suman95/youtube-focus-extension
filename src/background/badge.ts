/**
 * Toolbar badge + tooltip (FR-17, LLD §9.2). State is always conveyed by
 * text, never colour alone.
 */
import { MODE_BADGE, MODE_LABEL } from '../shared/constants';
import { effectiveState, isSessionComplete } from '../shared/state';
import { S, modeOn, pausedUntil } from '../shared/strings';
import type { Settings } from '../shared/types';
import { formatClock } from '../shared/util';

export interface BadgeView {
  text: string;
  color: string | null;
  title: string;
}

export function badgeFor(s: Settings, now: number): BadgeView {
  const st = effectiveState(s, now);
  if (st === 'off') return { text: '', color: null, title: `${S.appName}: ${S.filteringOff}` };
  if (st === 'paused') {
    return { text: 'II', color: '#5f6368', title: `${S.appName}: ${pausedUntil(formatClock(s.pauseUntil ?? now))}` };
  }
  if (isSessionComplete(s, now)) {
    return { text: 'END', color: '#188038', title: `${S.appName}: ${MODE_LABEL[s.activeMode]} session complete` };
  }
  return { text: MODE_BADGE[s.activeMode], color: '#cc0000', title: `${S.appName}: ${modeOn(s.activeMode)}` };
}

export async function updateBadge(s: Settings, now = Date.now()): Promise<void> {
  const b = badgeFor(s, now);
  await chrome.action.setBadgeText({ text: b.text });
  if (b.color) await chrome.action.setBadgeBackgroundColor({ color: b.color });
  if (b.color && chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setTitle({ title: b.title });
}
