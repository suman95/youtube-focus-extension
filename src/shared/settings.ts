/**
 * Settings defaults, validation and migration (LLD §4.3).
 * Pure functions here; storage I/O lives in storage.ts.
 */
import { SCHEMA_VERSION } from './constants';
import { presetDefaults } from './presets';
import type {
  CategoryId,
  ChannelRef,
  ModeId,
  ModeSettings,
  PauseMinutes,
  Session,
  Settings,
  SurfaceMode,
} from './types';
import { CATEGORY_IDS, MODE_IDS, PAUSE_OPTIONS } from './types';
import { isRecord, normaliseHandle } from './util';

export function defaultSettings(): Settings {
  return {
    schemaVersion: SCHEMA_VERSION,
    state: 'off',
    activeMode: 'study',
    pauseUntil: null,
    pausedAt: null,
    session: null,
    modes: { study: presetDefaults('study'), research: presetDefaults('research') },
    channels: { allow: [], block: [] },
    corrections: {},
    onboardingComplete: false,
    diagnostics: { optIn: false, installId: null },
    prefs: { startup: 'last', pauseMin: 15, sessionMin: null, musicInStudy: false },
    notices: { settingsReset: false },
  };
}

/* ------------------------------------------------------------------ */
/* Migration                                                           */
/* ------------------------------------------------------------------ */

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * v1 (PRD v1.0 model) → v2.
 * v1 shape: { version:1, enabled:boolean, mode:string,
 *   modes:{ [id]: { categories:{[c]: 'allow'|'hide'|'unfiltered'}, surfaces:{[s]: boolean}, shortsDisabled?: boolean } },
 *   allowlist?: string[] }
 */
const v1ToV2: Migration = (raw) => {
  const out: Record<string, unknown> = {
    ...defaultSettings(),
    onboardingComplete: raw['onboardingComplete'] === true || raw['onboarded'] === true,
  };
  const enabled = raw['enabled'] !== false;
  const mode = raw['mode'] === 'research' ? 'research' : 'study';
  out['activeMode'] = mode;
  out['state'] = enabled ? 'on' : 'off';

  const modes: Record<string, ModeSettings> = {
    study: presetDefaults('study'),
    research: presetDefaults('research'),
  };
  const rawModes = isRecord(raw['modes']) ? raw['modes'] : {};
  for (const id of MODE_IDS) {
    const rm = rawModes[id];
    if (!isRecord(rm)) continue;
    const m = modes[id]!;
    if (isRecord(rm['categories'])) {
      for (const [k, v] of Object.entries(rm['categories'])) {
        // "shorts" was a category in v1; it is now the Shorts level.
        if (k === 'shorts') {
          if (!m.shortsLocked) m.shorts = v === 'hide' ? 'hide' : 'show';
          continue;
        }
        const cat = (k === 'comedy' || k === 'pranks' || k === 'reactions' ? 'comedy_reactions' : k) as CategoryId;
        if (!(CATEGORY_IDS as readonly string[]).includes(cat)) continue;
        // v1 "allow" and "unfiltered" both mean show (D-09).
        m.categories[cat] = v === 'hide' ? 'hide' : 'show';
      }
    }
    if (isRecord(rm['surfaces'])) {
      const map: Record<string, keyof ModeSettings['surfaces']> = {
        home: 'home',
        sidebar: 'watchSidebar',
        watchSidebar: 'watchSidebar',
        search: 'search',
        endScreens: 'endScreens',
      };
      for (const [k, v] of Object.entries(rm['surfaces'])) {
        const s = map[k];
        if (s && typeof v === 'boolean') m.surfaces[s] = v ? 'filter' : 'off';
      }
    }
  }
  out['modes'] = modes;

  if (Array.isArray(raw['allowlist'])) {
    const allow: ChannelRef[] = [];
    for (const entry of raw['allowlist']) {
      if (typeof entry !== 'string' || !entry.trim()) continue;
      const e = entry.trim();
      if (/^UC[\w-]{20,24}$/.test(e)) allow.push({ id: e, name: e, addedAt: Date.now() });
      else if (e.startsWith('@')) allow.push({ handle: normaliseHandle(e), name: e, addedAt: Date.now() });
      else allow.push({ name: e, addedAt: Date.now() });
    }
    out['channels'] = { allow, block: [] };
  }
  out['schemaVersion'] = 2;
  return out;
};

const MIGRATIONS: Record<number, Migration> = {
  1: v1ToV2,
};

export function migrate(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;
  let cur: Record<string, unknown> = raw;
  let version = typeof cur['schemaVersion'] === 'number' ? cur['schemaVersion'] : typeof cur['version'] === 'number' ? cur['version'] : 1;
  let guard = 0;
  while (version < SCHEMA_VERSION && guard++ < 20) {
    const step = MIGRATIONS[version as number];
    if (!step) return raw;
    cur = step(cur);
    version = cur['schemaVersion'] as number;
  }
  return cur;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export class SettingsError extends Error {}

function oneOf<T extends string | number | null>(v: unknown, allowed: readonly T[], path: string): T {
  if ((allowed as readonly unknown[]).includes(v)) return v as T;
  throw new SettingsError(`${path}: invalid value ${JSON.stringify(v)}`);
}

function num(v: unknown, path: string, nullable = false): number | null {
  if (nullable && v === null) return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  throw new SettingsError(`${path}: expected number`);
}

function bool(v: unknown, path: string): boolean {
  if (typeof v === 'boolean') return v;
  throw new SettingsError(`${path}: expected boolean`);
}

function str(v: unknown, path: string, max = 200): string {
  if (typeof v === 'string' && v.length <= max) return v;
  throw new SettingsError(`${path}: expected string`);
}

const SURFACE_MODES: readonly SurfaceMode[] = ['off', 'filter', 'hideAll'];

function validateMode(v: unknown, id: ModeId): ModeSettings {
  const p = `modes.${id}`;
  if (!isRecord(v)) throw new SettingsError(`${p}: expected object`);
  const defaults = presetDefaults(id);
  const surfacesRaw = isRecord(v['surfaces']) ? v['surfaces'] : {};
  const surfaces = { ...defaults.surfaces };
  for (const s of Object.keys(surfaces) as (keyof typeof surfaces)[]) {
    if (s in surfacesRaw) surfaces[s] = oneOf(surfacesRaw[s], SURFACE_MODES, `${p}.surfaces.${s}`);
  }
  const catsRaw = isRecord(v['categories']) ? v['categories'] : {};
  const categories = { ...defaults.categories };
  for (const c of CATEGORY_IDS) {
    if (c in catsRaw) categories[c] = oneOf(catsRaw[c], ['show', 'hide'] as const, `${p}.categories.${c}`);
  }
  const shortsLocked = defaults.shortsLocked;
  const shorts = shortsLocked ? 'block' : oneOf(v['shorts'], ['block', 'hide', 'show'] as const, `${p}.shorts`);
  return {
    preset: id,
    strength: oneOf(v['strength'] ?? 'balanced', ['balanced', 'strict'] as const, `${p}.strength`),
    shorts,
    shortsLocked,
    surfaces,
    autoplay: oneOf(v['autoplay'] ?? defaults.autoplay, ['off', 'unchanged'] as const, `${p}.autoplay`),
    categories,
  };
}

function validateChannel(v: unknown, path: string): ChannelRef {
  if (!isRecord(v)) throw new SettingsError(`${path}: expected object`);
  const ref: ChannelRef = { name: str(v['name'], `${path}.name`), addedAt: num(v['addedAt'], `${path}.addedAt`) as number };
  if (v['id'] !== undefined) {
    const id = str(v['id'], `${path}.id`, 40);
    if (!/^UC[\w-]{10,40}$/.test(id)) throw new SettingsError(`${path}.id: invalid channel id`);
    ref.id = id;
  }
  if (v['handle'] !== undefined) ref.handle = normaliseHandle(str(v['handle'], `${path}.handle`, 120));
  return ref;
}

function validateSession(v: unknown): Session | null {
  if (v === null || v === undefined) return null;
  if (!isRecord(v)) throw new SettingsError('session: expected object');
  return {
    id: str(v['id'], 'session.id', 64),
    mode: oneOf(v['mode'], MODE_IDS, 'session.mode'),
    startedAt: num(v['startedAt'], 'session.startedAt') as number,
    plannedMin: num(v['plannedMin'] ?? null, 'session.plannedMin', true),
    endsAt: num(v['endsAt'] ?? null, 'session.endsAt', true),
    completedAt: num(v['completedAt'] ?? null, 'session.completedAt', true),
    pausedMs: (num(v['pausedMs'] ?? 0, 'session.pausedMs') as number) || 0,
  };
}

/** Throws SettingsError when the object cannot be trusted. Drops unknown keys. */
export function validate(raw: unknown): Settings {
  if (!isRecord(raw)) throw new SettingsError('settings: expected object');
  if (raw['schemaVersion'] !== SCHEMA_VERSION) throw new SettingsError('schemaVersion mismatch');
  const d = defaultSettings();
  const modesRaw = isRecord(raw['modes']) ? raw['modes'] : {};
  const modes = {} as Record<ModeId, ModeSettings>;
  for (const id of MODE_IDS) modes[id] = id in modesRaw ? validateMode(modesRaw[id], id) : presetDefaults(id);

  const channelsRaw = isRecord(raw['channels']) ? raw['channels'] : {};
  const allowRaw = Array.isArray(channelsRaw['allow']) ? channelsRaw['allow'] : [];
  const blockRaw = Array.isArray(channelsRaw['block']) ? channelsRaw['block'] : [];
  if (allowRaw.length + blockRaw.length > 5000) throw new SettingsError('channels: too many entries');

  const corrections: Record<string, CategoryId> = {};
  if (isRecord(raw['corrections'])) {
    for (const [k, v] of Object.entries(raw['corrections'])) {
      if (k.length <= 200) corrections[k] = oneOf(v, CATEGORY_IDS, `corrections.${k}`);
    }
  }

  const prefsRaw = isRecord(raw['prefs']) ? raw['prefs'] : {};
  const diagRaw = isRecord(raw['diagnostics']) ? raw['diagnostics'] : {};
  const noticesRaw = isRecord(raw['notices']) ? raw['notices'] : {};

  const state = oneOf(raw['state'], ['on', 'paused', 'off'] as const, 'state');
  const pauseUntil = num(raw['pauseUntil'] ?? null, 'pauseUntil', true);

  return {
    schemaVersion: SCHEMA_VERSION,
    state: state === 'paused' && pauseUntil === null ? 'on' : state,
    activeMode: oneOf(raw['activeMode'], MODE_IDS, 'activeMode'),
    pauseUntil: state === 'paused' ? pauseUntil : null,
    pausedAt: state === 'paused' ? num(raw['pausedAt'] ?? null, 'pausedAt', true) : null,
    session: validateSession(raw['session']),
    modes,
    channels: {
      allow: allowRaw.map((c, i) => validateChannel(c, `channels.allow[${i}]`)),
      block: blockRaw.map((c, i) => validateChannel(c, `channels.block[${i}]`)),
    },
    corrections,
    onboardingComplete: bool(raw['onboardingComplete'] ?? false, 'onboardingComplete'),
    diagnostics: {
      optIn: bool(diagRaw['optIn'] ?? false, 'diagnostics.optIn'),
      installId: diagRaw['installId'] == null ? null : str(diagRaw['installId'], 'diagnostics.installId', 64),
    },
    prefs: {
      startup: oneOf(prefsRaw['startup'] ?? d.prefs.startup, ['last', 'off'] as const, 'prefs.startup'),
      pauseMin: oneOf(prefsRaw['pauseMin'] ?? d.prefs.pauseMin, PAUSE_OPTIONS, 'prefs.pauseMin') as PauseMinutes,
      sessionMin: sessionMinOrNull(prefsRaw['sessionMin']),
      musicInStudy: bool(prefsRaw['musicInStudy'] ?? false, 'prefs.musicInStudy'),
    },
    notices: { settingsReset: bool(noticesRaw['settingsReset'] ?? false, 'notices.settingsReset') },
  };
}

function sessionMinOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = num(v, 'prefs.sessionMin') as number;
  if (n < 1 || n > 600) throw new SettingsError('prefs.sessionMin: out of range');
  return Math.round(n);
}

export interface LoadResult {
  settings: Settings;
  /** True when stored value was missing. */
  fresh: boolean;
  /** True when stored value was corrupt and replaced by defaults (E-14). */
  reset: boolean;
  /** True when migration or validation changed the stored representation. */
  changed: boolean;
}

/** Pure loader: raw stored value → trusted Settings. */
export function resolveSettings(raw: unknown): LoadResult {
  if (raw === undefined || raw === null) {
    return { settings: defaultSettings(), fresh: true, reset: false, changed: true };
  }
  try {
    const migrated = migrate(raw);
    const settings = validate(migrated);
    return { settings, fresh: false, reset: false, changed: JSON.stringify(settings) !== JSON.stringify(raw) };
  } catch {
    const settings = defaultSettings();
    settings.notices.settingsReset = true;
    return { settings, fresh: false, reset: true, changed: true };
  }
}
