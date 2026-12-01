/**
 * Card discovery, surface resolution and metadata extraction (LLD §8.5).
 * Defensive: every field is optional; missing metadata → Unknown (E-05).
 * Reads only visible card metadata — never descriptions, comments, etc.
 */
import {
  AD_SELECTOR,
  CARD_CONTAINER_SELECTOR,
  CARD_SELECTOR,
  EXTRACT,
  SHORTS_CARD_TAGS,
  SURFACE_SELECTORS,
} from '../selectors/selector-map';
import type { CardKind, ChannelKey, SurfaceId } from '../shared/types';
import { normaliseHandle, normaliseName } from '../shared/util';

export interface SurfaceHit {
  surface: SurfaceId;
  root: Element;
}

export interface Extracted {
  kind: CardKind;
  isAd: boolean;
  videoId: string | null;
  title: string | null;
  channelName: string | null;
  channel: ChannelKey | null;
  /** Content key used to detect node recycling. */
  key: string;
}

/** Map any element matched by CARD_SELECTOR to the unit we collapse. */
export function cardContainer(el: Element): Element {
  return el.closest(CARD_CONTAINER_SELECTOR) ?? el;
}

/** Find all card containers in a subtree (including the node itself). */
export function findCards(root: Document | Element, out: Set<Element>): void {
  if ('matches' in root && root.matches(CARD_SELECTOR)) out.add(cardContainer(root));
  for (const el of root.querySelectorAll(CARD_SELECTOR)) out.add(cardContainer(el));
}

export function resolveSurface(el: Element): SurfaceHit | null {
  for (const [surface, sel] of SURFACE_SELECTORS) {
    const root = el.closest(sel);
    if (root) return { surface, root };
  }
  return null;
}

function text(el: Element | null | undefined): string | null {
  const t = el?.textContent?.replace(/\s+/g, ' ').trim();
  return t ? t : null;
}

function firstText(card: Element, selectors: readonly string[]): string | null {
  for (const sel of selectors) {
    const el = card.querySelector(sel);
    if (!el) continue;
    const attr = el.getAttribute('title');
    const t = attr?.trim() || text(el);
    if (t) return t;
  }
  return null;
}

function videoIdFrom(card: Element): string | null {
  const a = card.querySelector<HTMLAnchorElement>(EXTRACT.watchLink);
  const href = a?.getAttribute('href');
  if (href) {
    try {
      const v = new URL(href, 'https://www.youtube.com').searchParams.get('v');
      if (v) return v;
    } catch {
      /* ignore */
    }
  }
  const s = card.querySelector(EXTRACT.shortsLink)?.getAttribute('href');
  const m = s?.match(/\/shorts\/([\w-]+)/);
  if (m) return m[1]!;
  const cls = card.querySelector('[class*="content-id-"]')?.getAttribute('class') ?? '';
  const c = cls.match(/content-id-([\w-]+)/);
  return c ? c[1]! : null;
}

function channelFrom(card: Element): { key: ChannelKey | null; name: string | null } {
  let name: string | null = null;
  const key: ChannelKey = {};
  const link = card.querySelector<HTMLAnchorElement>(EXTRACT.channelLink);
  const href = link?.getAttribute('href') ?? '';
  const handle = href.match(/^\/(@[^/?#]+)/);
  const id = href.match(/^\/channel\/(UC[\w-]+)/);
  if (handle) {
    try {
      key.handle = normaliseHandle(decodeURIComponent(handle[1]!));
    } catch {
      key.handle = normaliseHandle(handle[1]!);
    }
  }
  if (id) key.id = id[1]!;
  if (link) name = text(link);
  if (!name) {
    const label = card.querySelector(EXTRACT.channelAvatarLabel)?.getAttribute('aria-label');
    if (label) name = label.replace(/^Go to channel\s+/, '').trim() || null;
  }
  if (!name) name = firstText(card, EXTRACT.channelText);
  if (name) key.nameKey = normaliseName(name) || undefined;
  if (!key.id && !key.handle && !key.nameKey) return { key: null, name };
  return { key, name };
}

function kindOf(card: Element, videoId: string | null): CardKind {
  const tag = card.tagName.toLowerCase();
  if ((SHORTS_CARD_TAGS as readonly string[]).includes(tag)) return 'short';
  if (card.querySelector(SHORTS_CARD_TAGS.join(',')) || card.querySelector(EXTRACT.shortsLink) || card.querySelector(EXTRACT.shortsOverlay)) {
    return 'short';
  }
  if (tag.includes('playlist')) return 'playlist';
  if (tag.includes('radio')) return 'mix';
  if (card.querySelector(EXTRACT.collectionThumb)) {
    const href = card.querySelector('a[href*="list="]')?.getAttribute('href') ?? '';
    return /start_radio=1/.test(href) ? 'mix' : 'playlist';
  }
  if (card.querySelector(EXTRACT.liveBadge)) return 'live';
  return videoId ? 'video' : 'unknown';
}

export function isAdCard(card: Element): boolean {
  return card.matches(AD_SELECTOR) || !!card.closest(AD_SELECTOR) || !!card.querySelector(AD_SELECTOR);
}

export function extract(card: Element): Extracted {
  const isAd = isAdCard(card);
  const videoId = videoIdFrom(card);
  const title = firstText(card, EXTRACT.title);
  const { key, name } = channelFrom(card);
  const kind = kindOf(card, videoId);
  return {
    kind,
    isAd,
    videoId,
    title,
    channelName: name,
    channel: key,
    key: `${videoId ?? ''}|${title ?? ''}|${name ?? ''}`,
  };
}
