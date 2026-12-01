/**
 * User-facing copy (PRD §9.4). Kept in one module so it can be externalised
 * for localisation (§8.5). Short, neutral, never shaming.
 */
import { CATEGORY_SHORT, MODE_LABEL } from './constants';
import type { Decision, ModeId, ShortsLevel, SurfaceId } from './types';

export const S = {
  appName: 'Studywise',
  welcomeHeadline: 'Keep useful YouTube. Hide the distractions.',
  degraded: "Some YouTube areas couldn't be filtered right now. We're on it. Shorts may be visible.",
  settingsReset: 'Your settings could not be read, so the defaults were restored. A backup was kept.',
  filteringOff: 'Filtering is off',
  showAnyway: 'Show anyway',
  alwaysShowChannel: 'Always show this channel',
  returnToYouTube: 'Return to YouTube',
  pauseFor15: 'Pause for 15 min',
  keepGoing: 'Keep going',
  switchMode: 'Switch mode',
  turnOff: 'Turn off',
  review: 'Review',
  loadMore: 'Load more',
  close: 'Close',
};

export function modeOn(mode: ModeId): string {
  return `${MODE_LABEL[mode]} mode is on`;
}

export function pausedUntil(clock: string): string {
  return `Paused until ${clock}`;
}

export function shortsSummary(level: ShortsLevel): string {
  return level === 'block' ? 'Shorts blocked' : level === 'hide' ? 'Shorts hidden' : 'Shorts shown';
}

export function chipText(count: number, mode: ModeId): string {
  return `${count} hidden in ${MODE_LABEL[mode]} mode`;
}

export function emptyHome(count: number, mode: ModeId): string {
  return `${MODE_LABEL[mode]} mode hid ${count} recommendations. Search for what you want to learn, or review hidden items.`;
}

export function shortsBlocked(mode: ModeId): string {
  return `Shorts are off in ${MODE_LABEL[mode]} mode.`;
}

export function sessionComplete(mode: ModeId): string {
  return `${MODE_LABEL[mode]} session complete.`;
}

export function reasonFor(d: Decision, mode: ModeId, surface: SurfaceId): string {
  switch (d.ruleId) {
    case 'R7_HIGH':
    case 'R8_MEDIUM':
      return d.matchedCategory ? `Matched "${CATEGORY_SHORT[d.matchedCategory]}"` : 'Matched a hidden category';
    case 'R9_UNKNOWN':
      return "Hidden because Strict filtering hides videos we couldn't classify";
    case 'R6_BLOCK':
      return 'Channel is on your Always hide list';
    case 'R3_SURFACE_HIDE_ALL':
      return `This area is hidden in ${MODE_LABEL[mode]} mode${surface === 'home' ? ' (Home feed)' : ''}`;
    default:
      return 'Hidden by your rules';
  }
}
