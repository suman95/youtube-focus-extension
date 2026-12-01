/**
 * Deterministic classifier adapter (PRD §8.1–8.5, LLD §6).
 * (signals, corrections) → { labels[], tier }. Pure, no DOM.
 */
import { channelKeyString } from '../shared/channels';
import type { CardKind, CategoryId, ChannelKey, Classification, Label } from '../shared/types';
import { CATEGORY_IDS } from '../shared/types';
import { normaliseHandle, normaliseName } from '../shared/util';
import { CHANNEL_PATTERNS, KEYWORDS } from './keywords';
import { SEED } from './seed-map';

export interface CardSignals {
  title: string | null;
  channelName: string | null;
  channel: ChannelKey | null;
  kind: CardKind;
}

/* ---------- compiled tables (once per load) ---------- */

const seedByHandle = new Map<string, CategoryId>();
const seedByName = new Map<string, CategoryId>();
for (const cat of CATEGORY_IDS) {
  for (const entry of SEED[cat]) {
    const [name, handle] = entry.split('|');
    if (handle) seedByHandle.set(normaliseHandle(handle), cat);
    if (name) {
      const nk = normaliseName(name);
      if (nk && !seedByName.has(nk)) seedByName.set(nk, cat);
    }
  }
}

function escapeTerm(t: string): string {
  // Terms may already contain regex escapes (e.g. "c\\+\\+"); escape everything else.
  return t
    .split(/(\\.)/)
    .map((part) => (part.startsWith('\\') ? part : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('')
    .replace(/\s+/g, '\\s+');
}

const KEYWORD_RES: { category: CategoryId; re: RegExp }[] = CATEGORY_IDS.map((category) => {
  const alts = KEYWORDS[category].map(escapeTerm).join('|');
  // Custom boundaries: start/end or a non-letter/digit (handles "c++", "c#", "ft.").
  return { category, re: new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${alts})(?=$|[^\\p{L}\\p{N}])`, 'iu') };
});

/** Exposed for tests / diagnostics. */
export function seedLookup(key: ChannelKey | null, channelName: string | null): CategoryId | null {
  if (key?.handle) {
    const hit = seedByHandle.get(key.handle);
    if (hit) return hit;
  }
  const nk = key?.nameKey ?? (channelName ? normaliseName(channelName) : '');
  if (nk) {
    const hit = seedByName.get(nk);
    if (hit) return hit;
  }
  return null;
}

function keywordHits(text: string | null): Set<CategoryId> {
  const out = new Set<CategoryId>();
  if (!text) return out;
  for (const { category, re } of KEYWORD_RES) if (re.test(text)) out.add(category);
  return out;
}

/** True when text is predominantly non-Latin script (keyword rules are English-only, §8.5). */
export function isMostlyNonLatin(text: string): boolean {
  const letters = text.match(/\p{L}/gu);
  if (!letters || letters.length === 0) return false;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  return latin / letters.length < 0.5;
}

const UNKNOWN: Classification = Object.freeze({ labels: [], tier: 'unknown' }) as Classification;

export function classify(sig: CardSignals, corrections: Readonly<Record<string, CategoryId>>): Classification {
  // 1. Local user correction — High, single label.
  if (sig.channel) {
    const ck = channelKeyString(sig.channel);
    const corr = ck ? corrections[ck] : undefined;
    if (corr) return { labels: [{ category: corr, tier: 'high' }], tier: 'high' };
  }

  const high = new Set<CategoryId>();

  // 2. Seed map — High.
  const seeded = seedLookup(sig.channel, sig.channelName);
  if (seeded) high.add(seeded);

  // 3. Channel-name patterns — High.
  if (sig.channelName) {
    for (const p of CHANNEL_PATTERNS) if (p.re.test(sig.channelName)) high.add(p.category);
  }

  // 4. Keyword hits.
  const title = sig.title?.trim() || null;
  const titleHits = keywordHits(title);
  const channelHits = keywordHits(sig.channelName);

  // Two independent strong hits (title + channel name) → High.
  for (const c of titleHits) if (channelHits.has(c)) high.add(c);

  if (high.size > 0) {
    // Seeded channels are authoritative for the channel, but a title can
    // still add a second High label only via the two-hit rule above.
    return { labels: [...high].map((category): Label => ({ category, tier: 'high' })), tier: 'high' };
  }

  if (!title && !sig.channelName) return UNKNOWN;
  if (title && isMostlyNonLatin(title) && channelHits.size === 0) return UNKNOWN;

  // Single strong hit in title only (or channel name only) → Medium.
  const medium = new Set<CategoryId>([...titleHits, ...channelHits]);
  if (medium.size > 0) {
    return { labels: [...medium].map((category): Label => ({ category, tier: 'medium' })), tier: 'medium' };
  }
  return UNKNOWN;
}
