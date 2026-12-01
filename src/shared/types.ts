/**
 * Core domain types. See docs/LLD.md §4.1.
 */

export type FilterState = 'on' | 'paused' | 'off';
export type ModeId = 'study' | 'research';
export type ShortsLevel = 'block' | 'hide' | 'show';
export type Strength = 'balanced' | 'strict';
export type SurfaceMode = 'off' | 'filter' | 'hideAll';
export type CategoryPolicy = 'show' | 'hide';

export const CATEGORY_IDS = [
  'education',
  'science_tech',
  'programming',
  'business',
  'documentary',
  'news',
  'health',
  'lifestyle',
  'music',
  'gaming',
  'comedy_reactions',
  'movies_tv',
  'celebrity',
  'sports',
  'kids',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const MODE_IDS: readonly ModeId[] = ['study', 'research'];

export type ConfigurableSurface = 'home' | 'watchSidebar' | 'search' | 'endScreens';

export interface ModeSettings {
  preset: ModeId;
  strength: Strength;
  shorts: ShortsLevel;
  /** Study preset locks Shorts to Block (FR-03). */
  shortsLocked: boolean;
  surfaces: Record<ConfigurableSurface, SurfaceMode>;
  /** Stored for forward compatibility; autoplay control is P1 (FR-12). */
  autoplay: 'off' | 'unchanged';
  categories: Record<CategoryId, CategoryPolicy>;
}

export interface Session {
  id: string;
  mode: ModeId;
  startedAt: number;
  plannedMin: number | null;
  endsAt: number | null;
  /** Set when endsAt passes; cleared by "Keep going". */
  completedAt: number | null;
  /** Accumulated pause time in ms (for the north-star metric, §13.1). */
  pausedMs: number;
}

export interface ChannelRef {
  /** Stable channel ID, e.g. "UCYO_jab_esuFRV4b17AJtAw". */
  id?: string;
  /** Lower-cased handle including "@". */
  handle?: string;
  /** Display name, UI only (E-15). */
  name: string;
  addedAt: number;
}

export type PauseMinutes = 5 | 15 | 30 | 60;
export const PAUSE_OPTIONS: readonly PauseMinutes[] = [5, 15, 30, 60];

export interface Prefs {
  startup: 'last' | 'off';
  pauseMin: PauseMinutes;
  /** Last chosen session length; null = no end. */
  sessionMin: number | null;
  musicInStudy: boolean;
}

export interface Settings {
  schemaVersion: 2;
  state: FilterState;
  activeMode: ModeId;
  pauseUntil: number | null;
  pausedAt: number | null;
  session: Session | null;
  modes: Record<ModeId, ModeSettings>;
  channels: { allow: ChannelRef[]; block: ChannelRef[] };
  /** channel key → category override (High confidence). */
  corrections: Record<string, CategoryId>;
  onboardingComplete: boolean;
  diagnostics: { optIn: boolean; installId: string | null };
  prefs: Prefs;
  notices: { settingsReset: boolean };
}

/* ---------- classification & rules ---------- */

export type Tier = 'high' | 'medium' | 'unknown';

export interface Label {
  category: CategoryId;
  tier: 'high' | 'medium';
}

export interface Classification {
  labels: Label[];
  tier: Tier;
}

export interface ChannelKey {
  id?: string;
  handle?: string;
  /** Normalised display name. */
  nameKey?: string;
}

export type CardKind = 'video' | 'short' | 'playlist' | 'mix' | 'live' | 'unknown';

export type SurfaceId =
  | 'home'
  | 'watchSidebar'
  | 'search'
  | 'subscriptions'
  | 'channel'
  | 'playlistPanel'
  | 'endScreens'
  | 'other';

export interface CardFacts {
  kind: CardKind;
  isAd: boolean;
  videoId: string | null;
  channel: ChannelKey | null;
  classification: Classification;
}

export type RuleId =
  | 'R1_INACTIVE'
  | 'R2_AD'
  | 'R2_NEVER_FILTERED'
  | 'R3_SHORTS'
  | 'R3_SURFACE_HIDE_ALL'
  | 'R3_SURFACE_OFF'
  | 'R4_REVEAL'
  | 'R5_ALLOW'
  | 'R6_BLOCK'
  | 'R7_HIGH'
  | 'R8_MEDIUM'
  | 'R9_UNKNOWN';

export interface Decision {
  action: 'show' | 'hide';
  ruleId: RuleId;
  matchedCategory?: CategoryId;
  tier?: Tier;
}
