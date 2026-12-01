/**
 * Session-complete toast (FR-14, PRD §6.3). Non-blocking, aria-live polite,
 * never takes focus.
 */
import { S, sessionComplete } from '../../shared/strings';
import type { ModeId } from '../../shared/types';
import { applyTheme, createHost, h, type Host } from './dom';

const CSS = `
.toast { position: fixed; left: 24px; bottom: 24px; z-index: 2147483644; max-width: min(440px, calc(100vw - 48px));
  background: var(--ytf-bg); color: var(--ytf-fg); border: 1px solid var(--ytf-border); border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0,0,0,.3); padding: 14px 16px; font-size: 14px; line-height: 20px; }
p { margin: 0 0 10px; font-weight: 600; }
.row { display: flex; gap: 8px; flex-wrap: wrap; }
`;

export type ToastAction = 'keepGoing' | 'switchMode' | 'turnOff';

export class SessionToast {
  private hst: Host | null = null;
  private live: HTMLDivElement | null = null;
  private shownFor: string | null = null;

  constructor(private readonly onAction: (a: ToastAction) => void) {}

  show(sessionId: string, mode: ModeId): void {
    if (this.shownFor === sessionId && this.hst?.host.isConnected) return;
    this.hide();
    this.shownFor = sessionId;
    this.hst = createHost('ytf-toast', CSS);
    applyTheme(this.hst.host);
    const mk = (label: string, a: ToastAction, primary = false) => {
      const b = h('button', { type: 'button', class: primary ? 'primary' : undefined }, label);
      b.addEventListener('click', () => this.onAction(a));
      return b;
    };
    this.live = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    this.hst.root.append(this.live);
    (document.body ?? document.documentElement).append(this.hst.host);
    // Populate after insertion so screen readers announce it.
    const live = this.live;
    setTimeout(() => {
      live.append(
        h('p', {}, sessionComplete(mode)),
        h('div', { class: 'row' }, mk(S.keepGoing, 'keepGoing', true), mk(S.switchMode, 'switchMode'), mk(S.turnOff, 'turnOff')),
      );
    }, 50);
  }

  hide(): void {
    this.hst?.host.remove();
    this.hst = null;
    this.live = null;
    this.shownFor = null;
  }
}
