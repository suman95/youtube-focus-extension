/**
 * Content-script entry (LLD §8.1). Runs at document_start.
 * Synchronous early stage: orphan guard → stylesheet → gate attributes →
 * media guard. Then the async main stage (controller).
 */
import { Controller, STYLE_ID, ATTR_INERT } from './controller';
import { buildStylesheet } from './shorts-css';
import { parseRoute, isShortsRoute } from './route';
import { ATTR_BLOCKED, ATTR_ROUTE_PENDING } from './route-guard';
import { SHORTS_PAGE } from '../selectors/selector-map';
import { randomId } from '../shared/util';

(function main() {
  // 1 — orphan guard (E-13): no extension context → do nothing at all.
  let runtimeId: string | undefined;
  try {
    runtimeId = chrome.runtime?.id;
  } catch {
    runtimeId = undefined;
  }
  if (!runtimeId) return;
  if (window.top !== window) return; // all_frames is false; belt and braces

  const w = window as unknown as { __ytfInstance?: string };
  const token = randomId();
  w.__ytfInstance = token; // a previous (orphaned) instance sees this and goes inert

  const html = document.documentElement;
  html.removeAttribute(ATTR_INERT);

  // 2 — stylesheet, synchronously, before first paint (0 frames of Shorts).
  document.getElementById(STYLE_ID)?.remove();
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = buildStylesheet();
  (document.head ?? html).append(style);

  // 3/4 — Shorts route pending until settings resolve.
  if (isShortsRoute(parseRoute(location.href))) html.setAttribute(ATTR_ROUTE_PENDING, '');

  // 5 — media guard: while blocked, Shorts videos cannot play. Ordinary playback untouched.
  document.addEventListener(
    'play',
    (e) => {
      const t = e.target;
      if (
        t instanceof HTMLMediaElement &&
        (html.hasAttribute(ATTR_BLOCKED) || html.hasAttribute(ATTR_ROUTE_PENDING)) &&
        !html.hasAttribute(ATTR_INERT) &&
        t.closest(SHORTS_PAGE)
      ) {
        t.pause();
      }
    },
    true,
  );

  const controller = new Controller(document, { token });
  controller.start().catch(() => controller.goInert());
})();
