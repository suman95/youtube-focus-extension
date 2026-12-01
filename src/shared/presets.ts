import type { CategoryId, CategoryPolicy, ModeId, ModeSettings } from './types';
import { CATEGORY_IDS } from './types';

/**
 * Default category policy matrix (PRD §5.4). Every cell is editable per mode.
 * "unknown" is not stored: Unknown handling is driven by filtering strength.
 */
const SHOW_IN_STUDY: ReadonlySet<CategoryId> = new Set([
  'education',
  'science_tech',
  'programming',
  'business',
  'documentary',
]);

const SHOW_IN_RESEARCH: ReadonlySet<CategoryId> = new Set([
  ...SHOW_IN_STUDY,
  'news',
  'health',
]);

function matrix(show: ReadonlySet<CategoryId>): Record<CategoryId, CategoryPolicy> {
  const out = {} as Record<CategoryId, CategoryPolicy>;
  for (const c of CATEGORY_IDS) out[c] = show.has(c) ? 'show' : 'hide';
  return out;
}

export function presetDefaults(mode: ModeId): ModeSettings {
  switch (mode) {
    case 'study':
      return {
        preset: 'study',
        strength: 'balanced',
        shorts: 'block',
        shortsLocked: true,
        surfaces: { home: 'filter', watchSidebar: 'filter', search: 'off', endScreens: 'filter' },
        autoplay: 'off',
        categories: matrix(SHOW_IN_STUDY),
      };
    case 'research':
      return {
        preset: 'research',
        strength: 'balanced',
        shorts: 'hide',
        shortsLocked: false,
        surfaces: { home: 'filter', watchSidebar: 'filter', search: 'off', endScreens: 'filter' },
        autoplay: 'unchanged',
        categories: matrix(SHOW_IN_RESEARCH),
      };
  }
}
