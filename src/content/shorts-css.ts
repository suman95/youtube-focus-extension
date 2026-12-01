/**
 * Generates the document_start stylesheet from the selector map (LLD §8.1).
 *
 * Gates on <html> attributes:
 *   data-ytf-shorts="block|hide|show"  — absent until settings load (default hidden → 0 frames)
 *   data-ytf-route-pending / data-ytf-blocked — hide the Shorts player
 *   data-ytf-inert                     — orphaned/disabled: everything off
 *   data-ytf-stop-continuation         — E-08 fetch-loop cap
 * Per-element:
 *   data-ytf-hidden / data-ytf-empty    — reversible card / shelf collapse
 *   data-ytf-shorts-chip               — Shorts filter chip / tab matched by text in JS
 */
import { HOME_CONTINUATION, SHORTS_ENTRY_POINTS, SHORTS_PAGE } from '../selectors/selector-map';

/** Split a selector list on top-level commas (not inside parentheses / brackets / quotes). */
export function splitSelectorList(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (const ch of list) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** All Shorts entry-point selectors, flattened to single complex selectors. */
export function shortsEntrySelectors(): string[] {
  const all: string[] = [];
  for (const group of Object.values(SHORTS_ENTRY_POINTS)) {
    for (const s of group) all.push(...splitSelectorList(s));
  }
  return [...new Set(all)];
}

const SHORTS_GATE = 'html:not([data-ytf-shorts="show"]):not([data-ytf-inert])';
const ACTIVE = 'html:not([data-ytf-inert])';

export function buildStylesheet(): string {
  const entry = shortsEntrySelectors()
    .map((s) => `${SHORTS_GATE} ${s}`)
    .join(',\n');
  return [
    `${entry},\n${SHORTS_GATE} [data-ytf-shorts-chip] { display: none !important; }`,
    `html[data-ytf-route-pending]:not([data-ytf-inert]) ${SHORTS_PAGE}, html[data-ytf-blocked]:not([data-ytf-inert]) ${SHORTS_PAGE} { visibility: hidden !important; }`,
    `html[data-ytf-blocked]:not([data-ytf-inert]) body { overflow: hidden !important; }`,
    `${ACTIVE} [data-ytf-hidden], ${ACTIVE} [data-ytf-empty] { display: none !important; }`,
    `html[data-ytf-stop-continuation]:not([data-ytf-inert]) ${HOME_CONTINUATION} { display: none !important; }`,
  ].join('\n');
}
