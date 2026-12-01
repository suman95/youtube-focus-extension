/**
 * Shorts route guard (S-08, LLD §8.3).
 * Under Block (filtering on), /shorts/<id> and channel /shorts URLs show the
 * blocked page instead of the Shorts player. Under Hide/Show they open
 * normally (D-02). Resume-from-pause never yanks a Short the user is already
 * watching: blocking is deferred until the next navigation (E-04).
 */
import type { FilterState, ModeId, ShortsLevel } from '../shared/types';
import { isShortsRoute, type Route } from './route';
import { SHORTS_PAGE } from '../selectors/selector-map';

export type GuardCause = 'navigation' | 'settings' | 'resume';

export interface GuardView {
  show(mode: ModeId): void;
  hide(): void;
  isShown(): boolean;
}

export const ATTR_BLOCKED = 'data-ytf-blocked';
export const ATTR_ROUTE_PENDING = 'data-ytf-route-pending';

export function shouldBlock(route: Route, level: ShortsLevel, state: FilterState): boolean {
  return isShortsRoute(route) && state === 'on' && level === 'block';
}

export class RouteGuard {
  /** Path for which blocking was deferred (E-04). */
  private deferredPath: string | null = null;

  constructor(
    private readonly doc: Document,
    private readonly view: GuardView,
    private readonly onBlocked: () => void,
  ) {}

  get blocked(): boolean {
    return this.doc.documentElement.hasAttribute(ATTR_BLOCKED);
  }

  evaluate(route: Route, level: ShortsLevel, state: FilterState, mode: ModeId, cause: GuardCause): void {
    const html = this.doc.documentElement;
    html.removeAttribute(ATTR_ROUTE_PENDING);
    if (cause === 'navigation' && this.deferredPath !== route.path) this.deferredPath = null;

    if (!shouldBlock(route, level, state)) {
      this.unblock();
      return;
    }
    if (this.blocked) {
      this.view.show(mode); // refresh theme / copy
      return;
    }
    if (cause === 'resume' || this.deferredPath === route.path) {
      this.deferredPath = route.path;
      return;
    }
    html.setAttribute(ATTR_BLOCKED, '');
    pauseShortsMedia(this.doc);
    this.view.show(mode);
    this.onBlocked();
  }

  /** Called before an SPA navigation commits (Navigation API) to avoid any frame of the Short. */
  preBlock(route: Route, level: ShortsLevel, state: FilterState): void {
    if (shouldBlock(route, level, state) && this.deferredPath !== route.path) {
      this.doc.documentElement.setAttribute(ATTR_ROUTE_PENDING, '');
    }
  }

  unblock(): void {
    const html = this.doc.documentElement;
    if (html.hasAttribute(ATTR_BLOCKED)) html.removeAttribute(ATTR_BLOCKED);
    html.removeAttribute(ATTR_ROUTE_PENDING);
    if (this.view.isShown()) this.view.hide();
  }

  reset(): void {
    this.deferredPath = null;
    this.unblock();
  }
}

export function pauseShortsMedia(doc: Document): void {
  doc.querySelectorAll<HTMLVideoElement>(`${SHORTS_PAGE} video`).forEach((v) => {
    try {
      v.pause();
    } catch {
      /* ignore */
    }
  });
}
