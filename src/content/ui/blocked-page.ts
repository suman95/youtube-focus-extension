/**
 * Shorts blocked-state page (S-08, PRD §6.3): "Shorts are off in Study mode."
 * Actions: Return to YouTube Home · Pause for 15 min.
 */
import { S, shortsBlocked } from '../../shared/strings';
import type { ModeId } from '../../shared/types';
import { applyTheme, createHost, h, type Host } from './dom';

const CSS = `
.page { position: fixed; inset: 0; z-index: 2147483645; display: flex; align-items: center; justify-content: center;
  background: var(--ytf-bg); color: var(--ytf-fg); padding: 24px; }
.card { max-width: 480px; text-align: center; }
.mark { width: 56px; height: 56px; margin: 0 auto 16px; }
h1 { font-size: 24px; line-height: 32px; margin: 0 0 8px; font-weight: 600; outline: none; }
p { margin: 0 0 24px; color: var(--ytf-muted); font-size: 14px; line-height: 20px; }
.row { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
`;

export class BlockedPage {
  private hst: Host | null = null;

  constructor(
    private readonly onReturn: () => void,
    private readonly onPause: () => void,
  ) {}

  isShown(): boolean {
    return this.hst !== null;
  }

  show(mode: ModeId): void {
    if (this.hst) {
      applyTheme(this.hst.host);
      return;
    }
    this.hst = createHost('ytf-blocked', CSS);
    applyTheme(this.hst.host);
    const ret = h('button', { type: 'button', class: 'primary' }, S.returnToYouTube);
    ret.addEventListener('click', () => this.onReturn());
    const pause = h('button', { type: 'button' }, S.pauseFor15);
    pause.addEventListener('click', () => this.onPause());
    const heading = h('h1', { tabindex: '-1' }, shortsBlocked(mode));
    this.hst.root.append(
      h(
        'div',
        { class: 'page', role: 'main', 'aria-labelledby': 'ytf-blocked-h' },
        h(
          'div',
          { class: 'card' },
          markIcon(),
          Object.assign(heading, { id: 'ytf-blocked-h' }),
          h('p', {}, 'You can pause filtering if you need this Short, or go back to YouTube.'),
          h('div', { class: 'row' }, ret, pause),
        ),
      ),
    );
    (document.body ?? document.documentElement).append(this.hst.host);
    queueMicrotask(() => heading.focus());
  }

  hide(): void {
    this.hst?.host.remove();
    this.hst = null;
  }
}

function markIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('class', 'mark');
  svg.setAttribute('aria-hidden', 'true');
  const c = document.createElementNS(ns, 'circle');
  c.setAttribute('cx', '24');
  c.setAttribute('cy', '24');
  c.setAttribute('r', '20');
  c.setAttribute('fill', 'none');
  c.setAttribute('stroke', 'currentColor');
  c.setAttribute('stroke-width', '4');
  const l = document.createElementNS(ns, 'path');
  l.setAttribute('d', 'M10 38 38 10');
  l.setAttribute('stroke', 'currentColor');
  l.setAttribute('stroke-width', '4');
  svg.append(c, l);
  return svg;
}
