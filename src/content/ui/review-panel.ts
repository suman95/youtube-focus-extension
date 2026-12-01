/**
 * Review panel (FR-08a, PRD §6.4): lists hidden cards with title, channel,
 * reason, "Show anyway" (session reveal) and "Always show this channel"
 * (allowlist). Modal dialog: focus moves in, is trapped, Esc closes,
 * focus returns to the chip.
 */
import { MODE_LABEL } from '../../shared/constants';
import { S, reasonFor } from '../../shared/strings';
import type { ModeId, SurfaceId } from '../../shared/types';
import type { HiddenEntry } from '../processor';
import { applyTheme, createHost, h, trapFocus, type Host } from './dom';

const CSS = `
.backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 2147483646; }
.dialog { position: fixed; z-index: 2147483647; top: 64px; right: 16px; width: min(480px, calc(100vw - 32px));
  max-height: calc(100vh - 96px); display: flex; flex-direction: column; background: var(--ytf-bg); color: var(--ytf-fg);
  border: 1px solid var(--ytf-border); border-radius: 12px; box-shadow: 0 8px 32px rgba(0,0,0,.35); font-size: 14px; line-height: 20px; }
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 16px; border-bottom: 1px solid var(--ytf-border); }
h2 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; }
.list { overflow: auto; padding: 0; margin: 0; list-style: none; }
.item { padding: 12px 16px; border-bottom: 1px solid var(--ytf-border); }
.title { font-weight: 600; margin: 0 0 2px; overflow-wrap: anywhere; }
.meta { color: var(--ytf-muted); margin: 0 0 8px; overflow-wrap: anywhere; }
.actions { display: flex; gap: 8px; flex-wrap: wrap; }
.note { color: var(--ytf-muted); font-size: 12px; margin: 6px 0 0; }
.empty { padding: 16px; color: var(--ytf-muted); }
`;

export interface PanelActions {
  reveal(e: HiddenEntry): void;
  allowChannel(e: HiddenEntry): void;
}

export class ReviewPanel {
  private hst: Host | null = null;
  private opener: HTMLElement | null = null;
  private surface: SurfaceId | null = null;
  private onKey = (e: KeyboardEvent) => {
    if (!this.hst) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.close();
    } else trapFocus(this.hst.root, e);
  };

  constructor(private readonly actions: PanelActions) {}

  get openSurface(): SurfaceId | null {
    return this.surface;
  }

  isOpen(): boolean {
    return this.hst !== null;
  }

  open(surface: SurfaceId, entries: HiddenEntry[], mode: ModeId, opener: HTMLElement | null): void {
    this.close(false);
    this.opener = opener;
    this.surface = surface;
    this.hst = createHost('ytf-panel', CSS);
    applyTheme(this.hst.host);
    this.render(entries, mode);
    document.documentElement.append(this.hst.host);
    this.hst.host.addEventListener('keydown', this.onKey, true);
    (this.hst.root.querySelector('button') as HTMLButtonElement | null)?.focus();
  }

  /** Re-render in place after reveals/allows (keeps the dialog open). */
  update(entries: HiddenEntry[], mode: ModeId): void {
    if (!this.hst) return;
    const focusedIdx = this.focusIndex();
    this.render(entries, mode);
    const buttons = [...this.hst.root.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
    (buttons[Math.min(focusedIdx, buttons.length - 1)] ?? buttons[0])?.focus();
  }

  close(restoreFocus = true): void {
    if (!this.hst) return;
    this.hst.host.removeEventListener('keydown', this.onKey, true);
    this.hst.host.remove();
    this.hst = null;
    this.surface = null;
    if (restoreFocus && this.opener?.isConnected) this.opener.focus();
    this.opener = null;
  }

  private focusIndex(): number {
    if (!this.hst) return 0;
    const buttons = [...this.hst.root.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
    const idx = buttons.indexOf(this.hst.root.activeElement as HTMLButtonElement);
    return idx < 0 ? 0 : idx;
  }

  private render(entries: HiddenEntry[], mode: ModeId): void {
    const root = this.hst!.root;
    root.querySelector('.backdrop')?.remove();
    root.querySelector('.dialog')?.remove();

    const backdrop = h('div', { class: 'backdrop' });
    backdrop.addEventListener('click', () => this.close());

    const titleId = 'ytf-review-title';
    const close = h('button', { type: 'button', 'aria-label': 'Close review panel' }, S.close);
    close.addEventListener('click', () => this.close());

    const heading = h('h2', { id: titleId }, `${entries.length} hidden in ${MODE_LABEL[mode]} mode`);
    const list = h('ul', { class: 'list' });

    if (entries.length === 0) {
      list.append(h('li', { class: 'empty' }, 'Nothing is hidden here right now.'));
    }
    for (const e of entries) {
      const show = h('button', { type: 'button', class: 'primary' }, S.showAnyway);
      show.disabled = !e.videoId;
      show.addEventListener('click', () => this.actions.reveal(e));
      const canAllow = !!e.channel;
      const allow = h('button', { type: 'button' }, S.alwaysShowChannel);
      allow.disabled = !canAllow;
      allow.addEventListener('click', () => this.actions.allowChannel(e));
      const reason = reasonFor(e.decision, mode, e.surface);
      list.append(
        h(
          'li',
          { class: 'item' },
          h('p', { class: 'title' }, e.title ?? 'Untitled video'),
          h('p', { class: 'meta' }, `${e.channelName ?? 'Unknown channel'} · ${reason}`),
          h('div', { class: 'actions' }, show, allow),
          !canAllow ? h('p', { class: 'note' }, "We couldn't identify this video's channel.") : null,
        ),
      );
    }

    const dialog = h(
      'div',
      { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
      h('header', {}, heading, close),
      list,
    );
    root.append(backdrop, dialog);
  }
}
