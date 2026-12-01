/**
 * Rules engine — PRD §7.2, the single source of truth for rule precedence.
 * Pure: no DOM, no chrome APIs. (card, surface, context) → Decision.
 */
import type { ChannelMatcher } from '../shared/channels';
import type {
  CardFacts,
  CategoryId,
  Decision,
  FilterState,
  ModeSettings,
  SurfaceId,
  SurfaceMode,
} from '../shared/types';

export interface EvalContext {
  /** Effective state (expired pause already resolved to 'on'). */
  state: FilterState;
  mode: ModeSettings;
  reveals: ReadonlySet<string>;
  allow: ChannelMatcher;
  block: ChannelMatcher;
}

/** Surfaces that are never filtered (rule 2). */
const NEVER_FILTERED: ReadonlySet<SurfaceId> = new Set(['playlistPanel']);

/** Surfaces where only Shorts are touched in MVP (§6.5). */
export function surfaceMode(surface: SurfaceId, mode: ModeSettings): SurfaceMode {
  switch (surface) {
    case 'home':
      return mode.surfaces.home;
    case 'watchSidebar':
      return mode.surfaces.watchSidebar;
    case 'search':
      return mode.surfaces.search;
    case 'endScreens':
      return mode.surfaces.endScreens;
    default:
      return 'off';
  }
}

export function decide(card: CardFacts, surface: SurfaceId, ctx: EvalContext): Decision {
  // 1 — filtering off or paused
  if (ctx.state !== 'on') return { action: 'show', ruleId: 'R1_INACTIVE' };

  // 2 — ads and never-filtered surfaces
  if (card.isAd) return { action: 'show', ruleId: 'R2_AD' };
  if (NEVER_FILTERED.has(surface)) return { action: 'show', ruleId: 'R2_NEVER_FILTERED' };

  // 3 — surface / format rules; not overridable by 4–6
  if (card.kind === 'short' && (ctx.mode.shorts === 'block' || ctx.mode.shorts === 'hide')) {
    return { action: 'hide', ruleId: 'R3_SHORTS' };
  }
  const sm = surfaceMode(surface, ctx.mode);
  if (sm === 'hideAll') return { action: 'hide', ruleId: 'R3_SURFACE_HIDE_ALL' };
  if (sm === 'off') return { action: 'show', ruleId: 'R3_SURFACE_OFF' };

  // 4 — session reveal
  if (card.videoId && ctx.reveals.has(card.videoId)) return { action: 'show', ruleId: 'R4_REVEAL' };

  // 5 / 6 — channel lists (mutually exclusive, D-06)
  if (ctx.allow.has(card.channel)) return { action: 'show', ruleId: 'R5_ALLOW' };
  if (ctx.block.has(card.channel)) return { action: 'hide', ruleId: 'R6_BLOCK' };

  const { labels } = card.classification;
  const policy = ctx.mode.categories;

  // 7 — High confidence: show wins (§8.4)
  const high = labels.filter((l) => l.tier === 'high');
  if (high.length > 0) {
    return applyPolicy(high.map((l) => l.category), policy, 'R7_HIGH', 'high');
  }

  // 8 — Medium confidence
  const medium = labels.filter((l) => l.tier === 'medium');
  if (medium.length > 0) {
    if (ctx.mode.strength === 'balanced') {
      return { action: 'show', ruleId: 'R8_MEDIUM', tier: 'medium', matchedCategory: medium[0]!.category };
    }
    return applyPolicy(medium.map((l) => l.category), policy, 'R8_MEDIUM', 'medium');
  }

  // 9 — Unknown
  return {
    action: ctx.mode.strength === 'strict' ? 'hide' : 'show',
    ruleId: 'R9_UNKNOWN',
    tier: 'unknown',
  };
}

function applyPolicy(
  cats: CategoryId[],
  policy: ModeSettings['categories'],
  ruleId: 'R7_HIGH' | 'R8_MEDIUM',
  tier: 'high' | 'medium',
): Decision {
  const shown = cats.find((c) => policy[c] === 'show');
  if (shown) return { action: 'show', ruleId, tier, matchedCategory: shown };
  return { action: 'hide', ruleId, tier, matchedCategory: cats[0]! };
}
