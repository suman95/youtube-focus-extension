/**
 * Route model (LLD §8.2). Pure: URL → Route.
 */
import type { SurfaceId } from '../shared/types';

export type RouteKind =
  | 'home'
  | 'watch'
  | 'search'
  | 'shorts'
  | 'channelShorts'
  | 'channel'
  | 'subscriptions'
  | 'playlist'
  | 'other';

export interface Route {
  kind: RouteKind;
  path: string;
  shortsId?: string;
}

const CHANNEL_PREFIX = /^\/(@[^/]+|channel\/UC[\w-]+|c\/[^/]+|user\/[^/]+)(\/.*)?$/;

export function parseRoute(href: string): Route {
  let url: URL;
  try {
    url = new URL(href, 'https://www.youtube.com');
  } catch {
    return { kind: 'other', path: '' };
  }
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { kind: 'home', path };
  if (path === '/watch') return { kind: 'watch', path };
  if (path === '/results') return { kind: 'search', path };
  if (path === '/playlist') return { kind: 'playlist', path };
  if (path === '/feed/subscriptions') return { kind: 'subscriptions', path };
  const shorts = path.match(/^\/shorts(?:\/([\w-]+))?$/);
  if (shorts) return shorts[1] ? { kind: 'shorts', path, shortsId: shorts[1] } : { kind: 'shorts', path };
  const ch = path.match(CHANNEL_PREFIX);
  if (ch) {
    const rest = ch[2] ?? '';
    if (/^\/shorts(\/|$)/.test(rest)) return { kind: 'channelShorts', path };
    return { kind: 'channel', path };
  }
  return { kind: 'other', path };
}

export function isShortsRoute(r: Route): boolean {
  return r.kind === 'shorts' || r.kind === 'channelShorts';
}

/** The filterable surface a route primarily shows (for page stats / health). */
export function primarySurface(r: Route): SurfaceId | null {
  switch (r.kind) {
    case 'home':
      return 'home';
    case 'watch':
      return 'watchSidebar';
    case 'search':
      return 'search';
    default:
      return null;
  }
}
