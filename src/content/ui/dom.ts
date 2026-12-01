/**
 * Helpers for injected UI. All page-derived text goes through textContent;
 * innerHTML is never used (PRD §11.3). Every host uses a closed shadow root
 * so YouTube's CSS can't leak in and page scripts can't reach inside.
 */

type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

export interface Host {
  host: HTMLElement;
  root: ShadowRoot;
}

export function createHost(tagName: string, css: string): Host {
  const host = document.createElement(tagName);
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = BASE_CSS + css;
  root.append(style);
  return { host, root };
}

/** Theme tokens (YouTube-red brand): follows YouTube's html[dark] and prefers-color-scheme. Contrast ≥4.5:1. */
const BASE_CSS = `
:host { all: initial; font-family: "Roboto", "Arial", system-ui, sans-serif; color-scheme: light dark;
  --ytf-bg: #ffffff; --ytf-fg: #0f0f0f; --ytf-muted: #606060; --ytf-border: #d3d3d3; --ytf-accent: #cc0000;
  --ytf-accent-fg: #ffffff; --ytf-surface: #f2f2f2; --ytf-focus: #cc0000; }
:host([data-dark]) { --ytf-bg: #212121; --ytf-fg: #f1f1f1; --ytf-muted: #aaaaaa; --ytf-border: #3f3f3f;
  --ytf-accent: #ff6b62; --ytf-accent-fg: #0f0f0f; --ytf-surface: #303030; --ytf-focus: #ff6b62; }
*, *::before, *::after { box-sizing: border-box; }
button { font: inherit; font-size: 14px; line-height: 20px; cursor: pointer; border-radius: 18px; padding: 6px 14px;
  border: 1px solid var(--ytf-border); background: var(--ytf-surface); color: var(--ytf-fg); }
button.primary { background: var(--ytf-accent); color: var(--ytf-accent-fg); border-color: var(--ytf-accent); }
button:disabled { opacity: .6; cursor: not-allowed; }
button:focus-visible, a:focus-visible, [tabindex]:focus-visible { outline: 3px solid var(--ytf-focus); outline-offset: 2px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;

export function isDarkPage(): boolean {
  return (
    document.documentElement.hasAttribute('dark') ||
    (!document.documentElement.hasAttribute('dark') &&
      document.querySelector('ytd-app') === null &&
      matchMedia?.('(prefers-color-scheme: dark)').matches)
  );
}

export function applyTheme(host: HTMLElement): void {
  if (isDarkPage()) host.setAttribute('data-dark', '');
  else host.removeAttribute('data-dark');
}

/** Keep Tab focus inside a container (modal dialog). */
export function trapFocus(container: HTMLElement | ShadowRoot, e: KeyboardEvent): void {
  if (e.key !== 'Tab') return;
  const items = [...container.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')];
  if (items.length === 0) return;
  const first = items[0]!;
  const last = items[items.length - 1]!;
  const active = (container instanceof ShadowRoot ? container.activeElement : document.activeElement) as HTMLElement | null;
  if (e.shiftKey && active === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}
