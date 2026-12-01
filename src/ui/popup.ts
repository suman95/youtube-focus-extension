/**
 * Popup (LLD §10.1). Status, mode selector, session length, pause/resume,
 * off/on, page summary, notices. Plain DOM, single storage read.
 */
import { CATEGORY_IDS, MODE_IDS, PAUSE_OPTIONS, type ModeId, type PauseMinutes, type Settings } from '../shared/types';
import { K, MODE_LABEL, SESSION_CHOICES } from '../shared/constants';
import { S, modeOn, pausedUntil, sessionComplete, shortsSummary } from '../shared/strings';
import type { PageStats } from '../shared/messages';
import { activateMode, effectiveState, isSessionComplete, keepGoing, otherMode, pause, resume, setPlanned, turnOff, turnOn } from '../shared/state';
import { formatClock, minutesLeft } from '../shared/util';
import { $, announce, h, loadSettings, mutate, onSettings } from './common';

let settings: Settings;
let page: PageStats | null = null;
let recentHealth = false;

async function init(): Promise<void> {
  settings = await loadSettings();
  render();
  onSettings((s) => {
    settings = s;
    render();
  });
  setInterval(render, 15000);
  void fetchPageStats();
  void chrome.storage.session
    .get(K.health)
    .then((g) => {
      const h = g[K.health] as Record<string, number> | undefined;
      recentHealth = !!h && Object.values(h).some((t) => Date.now() - t < 10 * 60000);
      render();
    })
    .catch(() => undefined);
  $('#settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
}

async function fetchPageStats(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return;
    page = (await chrome.tabs.sendMessage(tab.id, { type: 'getPageStats' })) as PageStats;
  } catch {
    page = null; // not a YouTube tab
  }
  render();
}

/** Re-rendering replaces nodes; keep keyboard focus on the equivalent control. */
function focusKey(): string | null {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return null;
  const sec = a.closest('[id]');
  return sec ? `${sec.id}|${a.tagName}|${a.textContent ?? ''}` : null;
}

function restoreFocus(key: string | null): void {
  if (!key || (document.activeElement && document.activeElement !== document.body)) return;
  const [id, tag, text] = key.split('|');
  const sec = document.getElementById(id!);
  if (!sec) return;
  const match = [...sec.querySelectorAll<HTMLElement>(tag!)].find((e) => (e.textContent ?? '') === text);
  (match ?? sec.querySelector<HTMLElement>('button, select, input'))?.focus();
}

function render(): void {
  const fk = focusKey();
  renderInner();
  restoreFocus(fk);
}

function renderInner(): void {
  const now = Date.now();
  const st = effectiveState(settings, now);
  const mode = settings.activeMode;

  // Status header (text, never colour alone)
  const status = $('#status');
  status.dataset.state = st;
  $('#status-text').textContent =
    st === 'on' ? modeOn(mode) : st === 'paused' ? pausedUntil(formatClock(settings.pauseUntil ?? now)) : S.filteringOff;

  // Mode radiogroup
  const group = $('#modes');
  group.replaceChildren();
  for (const m of MODE_IDS) {
    const checked = st !== 'off' && m === mode;
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(checked), class: 'mode', 'data-mode': m },
      h('span', { class: 'mode-name' }, MODE_LABEL[m]),
      h('span', { class: 'mode-desc' }, m === 'study' ? 'Shorts blocked · learning only' : 'Shorts hidden · learning + news'),
    );
    b.tabIndex = checked || (st === 'off' && m === 'study') ? 0 : -1;
    b.addEventListener('click', () => void selectMode(m));
    b.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
        e.preventDefault();
        const next = otherMode(m);
        void selectMode(next).then(() => (group.querySelector(`[data-mode="${next}"]`) as HTMLElement | null)?.focus());
      }
    });
    group.append(b);
  }

  // Session
  const sess = $('#session');
  sess.replaceChildren();
  if (st !== 'off') {
    if (isSessionComplete(settings, now)) {
      const kg = h('button', { type: 'button', class: 'primary' }, S.keepGoing);
      kg.addEventListener('click', () => void mutate((s) => keepGoing(s, Date.now())));
      const sw = h('button', { type: 'button' }, S.switchMode);
      sw.addEventListener('click', () => void selectMode(otherMode(mode)));
      const off = h('button', { type: 'button' }, S.turnOff);
      off.addEventListener('click', () => void mutate((s) => turnOff(s, Date.now())));
      sess.append(h('p', { class: 'complete', role: 'status' }, sessionComplete(mode)), h('div', { class: 'row' }, kg, sw, off));
    } else {
      const planned = settings.session?.plannedMin ?? null;
      const row = h('div', { class: 'chips', role: 'group', 'aria-label': 'Session length' });
      const choices: (number | null)[] = [...SESSION_CHOICES, null];
      for (const c of choices) {
        const label = c === null ? 'No end' : `${c} min`;
        const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(planned === c) }, label);
        b.addEventListener('click', () => void mutate((s) => setPlanned(s, c, Date.now())));
        row.append(b);
      }
      const custom = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(planned !== null && !SESSION_CHOICES.includes(planned as 25)) }, 'Custom…');
      custom.addEventListener('click', () => showCustom(row));
      row.append(custom);
      const left = settings.session?.endsAt ? `${minutesLeft(settings.session.endsAt, now)} min left` : 'Open-ended session';
      sess.append(h('p', { class: 'label' }, 'Session'), row, h('p', { class: 'muted' }, left));
    }
  }

  // Quick actions
  const qa = $('#actions');
  qa.replaceChildren();
  if (st === 'on') {
    const sel = h('select', { id: 'pause-len', 'aria-label': 'Pause length' });
    for (const p of PAUSE_OPTIONS) {
      const o = h('option', { value: String(p) }, `${p} min`);
      if (p === settings.prefs.pauseMin) o.selected = true;
      sel.append(o);
    }
    const pb = h('button', { type: 'button' }, 'Pause');
    pb.addEventListener('click', () => {
      const m = Number(sel.value) as PauseMinutes;
      void mutate((s) => pause(s, m, Date.now())).then(() => {
        chrome.runtime.sendMessage({ type: 'event', name: 'pause', props: { length: m } }).catch(() => undefined);
        announce(`Paused for ${m} minutes`);
      });
    });
    qa.append(h('div', { class: 'row' }, pb, sel));
  } else if (st === 'paused') {
    const rb = h('button', { type: 'button', class: 'primary' }, 'Resume now');
    rb.addEventListener('click', () => void mutate((s) => resume(s, Date.now())));
    qa.append(rb);
  }
  const toggle = h('button', { type: 'button', id: 'toggle' }, st === 'off' ? 'Turn on' : S.turnOff);
  toggle.addEventListener('click', () => void mutate((s) => (st === 'off' ? turnOn(s, Date.now()) : turnOff(s, Date.now()))));
  qa.append(toggle);

  // Summary
  const ms = settings.modes[mode];
  const hiddenCats = CATEGORY_IDS.filter((c) => ms.categories[c] === 'hide').length;
  const parts = st === 'off' ? [] : [shortsSummary(ms.shorts), `${hiddenCats} categories hidden`];
  if (st === 'on' && page && page.totalHidden > 0) parts.push(`${page.totalHidden} cards hidden on this page`);
  $('#summary').textContent = parts.join(' · ');

  // Notices
  const notices = $('#notices');
  notices.replaceChildren();
  if ((page && page.degraded.length > 0) || recentHealth) notices.append(h('p', { class: 'notice', role: 'status' }, S.degraded));
  if (settings.notices.settingsReset) {
    const dismiss = h('button', { type: 'button', class: 'link' }, 'Dismiss');
    dismiss.addEventListener('click', () => void mutate((s) => ({ ...s, notices: { ...s.notices, settingsReset: false } })));
    notices.append(h('p', { class: 'notice', role: 'status' }, S.settingsReset, ' ', dismiss));
  }
}

function showCustom(row: HTMLElement): void {
  if (row.querySelector('input')) return;
  const input = h('input', { type: 'number', min: '1', max: '600', step: '1', 'aria-label': 'Custom session minutes', class: 'custom' });
  const ok = h('button', { type: 'button' }, 'Set');
  const apply = () => {
    const v = Math.round(Number(input.value));
    if (v >= 1 && v <= 600) void mutate((s) => setPlanned(s, v, Date.now()));
  };
  ok.addEventListener('click', apply);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && apply());
  row.append(input, ok);
  input.focus();
}

async function selectMode(m: ModeId): Promise<void> {
  await mutate((s) => activateMode(s, m, Date.now()));
  announce(modeOn(m));
}

void init();
