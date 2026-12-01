/**
 * Versioned, declarative selector map (PRD §8.6, §10.1, §10.7; LLD §7).
 *
 * Everything that depends on YouTube's markup lives here, so layout changes
 * are fixed by editing data and refreshing fixtures, not logic.
 *
 * Verified against live www.youtube.com snapshots captured 2026-11-27
 * (signed out, Chrome 159) — see test/fixtures. Legacy renderer names are
 * kept as fallbacks because YouTube runs layout experiments per user.
 */
import type { SurfaceId } from '../shared/types';

export const SELECTOR_MAP_VERSION = '2026.11.30';

/** Ordered: first match wins when resolving a card's surface via closest(). */
export const SURFACE_SELECTORS: readonly [SurfaceId, string][] = [
  ['playlistPanel', 'ytd-playlist-panel-renderer'],
  ['endScreens', '.ytp-endscreen-content, .ytp-ce-element, .html5-endscreen'],
  ['watchSidebar', 'ytd-watch-next-secondary-results-renderer, ytd-watch-flexy #related'],
  ['search', 'ytd-search'],
  ['home', 'ytd-browse[page-subtype="home"]'],
  ['subscriptions', 'ytd-browse[page-subtype="subscriptions"]'],
  ['channel', 'ytd-browse[page-subtype="channels"]'],
];

/** Required anchors for degraded-mode detection (FR-21). */
export const ANCHORS: Partial<Record<SurfaceId, string>> = {
  home: 'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer',
  watchSidebar: 'ytd-watch-next-secondary-results-renderer',
  search: 'ytd-search ytd-section-list-renderer',
};

/** Card elements, innermost-first is irrelevant; containers are resolved below. */
export const CARD_SELECTORS = [
  'ytd-rich-item-renderer',
  'yt-lockup-view-model',
  'ytd-video-renderer',
  'ytd-compact-video-renderer',
  'ytd-grid-video-renderer',
  'ytd-compact-playlist-renderer',
  'ytd-compact-radio-renderer',
  'ytd-playlist-renderer',
  'ytd-radio-renderer',
  'ytd-compact-movie-renderer',
] as const;
export const CARD_SELECTOR = CARD_SELECTORS.join(',');

/**
 * Outer wrappers to collapse so grids leave no gaps. When a card sits inside
 * one of these, the wrapper is the unit that is hidden.
 */
export const CARD_CONTAINER_SELECTOR = 'ytd-rich-item-renderer';

/** Ad / promoted units — never filtered (rule 2). */
export const AD_SELECTORS = [
  'ytd-ad-slot-renderer',
  'ytd-in-feed-ad-layout-renderer',
  'ytd-promoted-sparkles-web-renderer',
  'ytd-promoted-sparkles-text-search-renderer',
  'ytd-promoted-video-renderer',
  'ytd-display-ad-renderer',
  'ytd-search-pyv-renderer',
  'ytd-companion-slot-renderer',
  'ytd-action-companion-ad-renderer',
  'ytd-banner-promo-renderer',
  'ytd-statement-banner-renderer',
  'ytd-player-legacy-desktop-watch-ads-renderer',
  'ytd-merch-shelf-renderer',
  'ytd-brand-video-singleton-renderer',
  'ytd-brand-video-shelf-renderer',
] as const;
export const AD_SELECTOR = AD_SELECTORS.join(',');

/** Shelves/sections collapsed entirely when every card inside is hidden (§7.1). */
export const COLLAPSIBLE_SHELVES = [
  'ytd-rich-shelf-renderer',
  'ytd-shelf-renderer',
  'ytd-rich-section-renderer',
  'ytd-horizontal-card-list-renderer',
  'ytd-vertical-list-renderer',
] as const;
export const COLLAPSIBLE_SHELF_SELECTOR = COLLAPSIBLE_SHELVES.join(',');

/** Chip insertion points: chip is inserted before the first match. */
export const CHIP_ANCHORS: Partial<Record<SurfaceId, string>> = {
  home: 'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer #contents',
  watchSidebar: 'ytd-watch-next-secondary-results-renderer #items',
  search: 'ytd-search ytd-section-list-renderer #contents',
};

/** YouTube's infinite-scroll trigger on Home (E-08 fetch cap). */
export const HOME_CONTINUATION =
  'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer ytd-continuation-item-renderer';

/** Mutations inside these subtrees are ignored (player churns constantly). */
export const IGNORE_MUTATIONS_IN = '#movie_player, ytd-player, .html5-video-player, ytf-chip, ytf-panel';

/* ------------------------------------------------------------------ */
/* Extraction (LLD §8.5)                                               */
/* ------------------------------------------------------------------ */

export const EXTRACT = {
  title: [
    'h3[title]',
    '.ytLockupMetadataViewModelTitle',
    'a#video-title[title]',
    '#video-title',
    'a#video-title-link',
    '.shortsLockupViewModelHostOutsideMetadataEndpoint[title]',
  ],
  watchLink: 'a[href*="/watch?v="], a[href^="/watch?"]',
  shortsLink: 'a[href^="/shorts/"], a[href*="youtube.com/shorts/"]',
  channelLink: 'a[href^="/@"], a[href^="/channel/UC"], a[href^="/c/"], a[href^="/user/"]',
  channelAvatarLabel: '[aria-label^="Go to channel "]',
  channelText: [
    'ytd-channel-name #text',
    'ytd-channel-name a',
    // First text of the first metadata row is the (lead) channel. On collab
    // cards the row reads "Will Tennyson · and Vita Sidorkina", and LastPart
    // would pick the guest instead.
    '.ytContentMetadataViewModelMetadataRow:first-child > .ytContentMetadataViewModelMetadataText:first-child',
    '.ytContentMetadataViewModelMetadataTextLastPart',
    '.ytContentMetadataViewModelMetadataText',
  ],
  durationBadge: [
    'badge-shape .ytBadgeShapeText',
    'ytd-thumbnail-overlay-time-status-renderer #text',
    '.badge-shape-wiz__text',
  ],
  collectionThumb: 'yt-collection-thumbnail-view-model',
  liveBadge: '[aria-label="LIVE"], [aria-label="Live"], ytd-badge-supported-renderer .badge-style-type-live-now-alpha, [overlay-style="LIVE"]',
  shortsOverlay: '[overlay-style="SHORTS"]',
} as const;

/** Elements that are Shorts by tag/type alone. */
export const SHORTS_CARD_TAGS = [
  'ytm-shorts-lockup-view-model',
  'ytm-shorts-lockup-view-model-v2',
  'ytd-reel-item-renderer',
  'ytd-reel-video-renderer',
] as const;

/* ------------------------------------------------------------------ */
/* Shorts entry points — Appendix A                                    */
/* ------------------------------------------------------------------ */

const SHORTS_LOCKUP = 'ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-reel-item-renderer';

/**
 * Pure-CSS entry-point selectors per checklist row. Injected at
 * document_start so nothing flashes (0 frames). `:has()` is supported in
 * Chrome ≥105.
 */
export const SHORTS_ENTRY_POINTS: Record<string, readonly string[]> = {
  // S-01 Left navigation "Shorts" item (expanded guide)
  'S-01': [
    'ytd-guide-entry-renderer:has(> a#endpoint[title="Shorts"])',
    'ytd-guide-entry-renderer:has(a[href^="/shorts"])',
  ],
  // S-02 Mini-guide "Shorts" item (collapsed navigation)
  'S-02': [
    'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
    'ytd-mini-guide-entry-renderer:has(a[title="Shorts"])',
    'ytd-mini-guide-entry-renderer:has(a[href^="/shorts"])',
  ],
  // S-03 Home feed Shorts shelf
  'S-03': [
    'ytd-rich-shelf-renderer[is-shorts]',
    'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
    `ytd-rich-section-renderer:has(${SHORTS_LOCKUP})`,
    `ytd-browse[page-subtype="home"] grid-shelf-view-model:has(${SHORTS_LOCKUP})`,
    'ytd-rich-item-renderer:has(a[href^="/shorts/"])',
  ],
  // S-04 Search results: Shorts shelf and individual Shorts results
  'S-04': [
    `grid-shelf-view-model:has(${SHORTS_LOCKUP})`,
    'ytd-reel-shelf-renderer',
    'ytd-video-renderer:has(a#thumbnail[href^="/shorts/"])',
    'yt-lockup-view-model:has(a[href^="/shorts/"])',
  ],
  // S-05 Watch-page sidebar Shorts shelf and Shorts cards
  'S-05': [
    'ytd-watch-next-secondary-results-renderer ytd-reel-shelf-renderer',
    `ytd-watch-next-secondary-results-renderer grid-shelf-view-model:has(${SHORTS_LOCKUP})`,
    'ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer:has(a[href^="/shorts/"])',
    'ytd-watch-next-secondary-results-renderer yt-lockup-view-model:has(a[href^="/shorts/"])',
  ],
  // S-06 Subscriptions feed Shorts shelf
  'S-06': [
    'ytd-browse[page-subtype="subscriptions"] ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
    `ytd-browse[page-subtype="subscriptions"] ytd-rich-section-renderer:has(${SHORTS_LOCKUP})`,
    'ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer:has(a[href^="/shorts/"])',
    'ytd-browse[page-subtype="subscriptions"] ytd-grid-video-renderer:has(a[href^="/shorts/"])',
  ],
  // S-07 Channel page "Shorts" tab and Shorts shelf on channel Home
  'S-07': [
    'yt-tab-shape[tab-title="Shorts"]',
    'tp-yt-paper-tab:has(a[href$="/shorts"])',
    'ytd-browse[page-subtype="channels"] ytd-reel-shelf-renderer',
    `ytd-browse[page-subtype="channels"] ytd-shelf-renderer:has(${SHORTS_LOCKUP})`, `ytd-browse[page-subtype="channels"] grid-shelf-view-model:has(${SHORTS_LOCKUP})`,
    `ytd-browse[page-subtype="channels"] ytd-item-section-renderer:has(> #contents > ytd-reel-shelf-renderer)`,
  ],
  // S-10 (P1) Hashtag / topic pages Shorts grids — generic lockups
  'S-10': [`ytd-browse[page-subtype="hashtag-landing-page"] ytd-rich-item-renderer:has(${SHORTS_LOCKUP})`],
  // S-11/S-12 (P1) Generic Shorts lockups anywhere else
  generic: [SHORTS_LOCKUP, `ytd-rich-item-renderer:has(${SHORTS_LOCKUP})`, `grid-shelf-view-model:has(${SHORTS_LOCKUP})`],
};

/** Shorts route page container (S-08). */
export const SHORTS_PAGE = 'ytd-shorts';

/** Search filter chip labelled "Shorts" (S-04) — matched by text in JS. */
export const SEARCH_FILTER_CHIPS = 'yt-chip-cloud-chip-renderer, chip-view-model, yt-chip-view-model, chip-shape';
