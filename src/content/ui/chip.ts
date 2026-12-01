/**
 * "N hidden in Study mode · Review" chip, one per filtered surface
 * (FR-08a, PRD §6.4). Also renders the Home empty state (E-08).
 * Keyboard-focusable, never steals focus.
 */
import { S, chipText, emptyHome } from '../../shared/strings';
import type { ModeId } from '../../shared/types';
import { applyTheme, createHost, h, type Host } from './dom';

const CSS = `
.wrap { display: flex; align-items: center; gap: 8px; margin: 8px 0 12px; flex-wrap: wrap; }
.chip { display: inline-flex; align-items: center; gap: 6px; }
.icon { width: 16px; height: 16px; flex: none; }
.empty { background: var(--ytf-bg); color: var(--ytf-fg); border: 1px solid var(--ytf-border); border-radius: 12px;
  padding: 16px; font-size: 14px; line-height: 20px; max-width: 640px; }
.empty p { margin: 0 0 12px; }
.row { display: flex; gap: 8px; flex-wrap: wrap; }
`;

export interface ChipState {
  count: number;
  mode: ModeId;
  empty: boolean;
  capped: boolean;
}

export class Chip {
  private h: Host;
  private wrap: HTMLDivElement;
  private last = '';

  constructor(
    private readonly onReview: (opener: HTMLElement) => void,
    private readonly onLoadMore: () => void,
  ) {
    this.h = createHost('ytf-chip', CSS);
    this.h.host.style.display = 'block';
    this.wrap = h('div', { class: 'wrap' });
    this.h.root.append(this.wrap);
  }

  get host(): HTMLElement {
    return this.h.host;
  }

  /** Insert before the anchor if not already attached there. */
  mount(anchor: Element): void {
    if (this.h.host.nextElementSibling !== anchor || !this.h.host.isConnected) {
      anchor.parentElement?.insertBefore(this.h.host, anchor);
    }
  }

  unmount(): void {
    this.h.host.remove();
  }

  render(st: ChipState): void {
    applyTheme(this.h.host);
    const sig = JSON.stringify(st);
    if (sig === this.last) return;
    this.last = sig;
    this.wrap.replaceChildren();
    if (st.count <= 0) {
      this.h.host.hidden = true;
      return;
    }
    this.h.host.hidden = false;
    if (st.empty) {
      const review = h('button', { type: 'button', class: 'primary' }, S.review);
      review.addEventListener('click', () => this.onReview(review));
      const box = h('div', { class: 'empty', role: 'status' }, h('p', {}, emptyHome(st.count, st.mode)));
      const row = h('div', { class: 'row' }, review);
      if (st.capped) {
        const more = h('button', { type: 'button' }, S.loadMore);
        more.addEventListener('click', () => this.onLoadMore());
        row.append(more);
      }
      box.append(row);
      this.wrap.append(box);
      return;
    }
    const btn = h(
      'button',
      { type: 'button', class: 'chip', 'aria-haspopup': 'dialog' },
      eyeOffIcon(),
      `${chipText(st.count, st.mode)} · ${S.review}`,
    );
    btn.addEventListener('click', () => this.onReview(btn));
    this.wrap.append(btn);
  }
}

function eyeOffIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('fill', 'currentColor');
  p.setAttribute(
    'd',
    'M12 6c3.8 0 7.2 2.1 8.8 5.5-.6 1.2-1.4 2.3-2.4 3.2l1.4 1.4c1.4-1.3 2.5-2.9 3.2-4.6C21.3 7.1 17 4 12 4c-1.3 0-2.5.2-3.7.6l1.7 1.7c.7-.2 1.3-.3 2-.3zM2.1 3.5 3.5 2.1l18.4 18.4-1.4 1.4-3-3c-1.7.7-3.6 1.1-5.5 1.1-5 0-9.3-3.1-11-7.5.8-2 2.1-3.7 3.7-5L2.1 3.5zm4.3 4.3C5.2 8.8 4.2 10 3.2 11.5 4.8 14.9 8.2 17 12 17c1.3 0 2.5-.2 3.6-.7l-1.7-1.7c-.6.3-1.2.4-1.9.4-2.5 0-4.5-2-4.5-4.5 0-.7.2-1.3.4-1.9L6.4 7.8z',
  );
  svg.append(p);
  return svg;
}
