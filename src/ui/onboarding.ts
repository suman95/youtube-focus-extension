/**
 * Onboarding (FR-16, LLD §10.3): Welcome → Mode → Music (Study only) → Review → Ready.
 * Fast path: "Turn on Study now" on Welcome (install → 1 click).
 *
 * Everything is built with h()/createElementNS; no innerHTML (PRD §11.3).
 * Illustrations are pure CSS/SVG so the page works offline and needs no
 * remote assets.
 */
import { CATEGORY_SHORT, MODE_LABEL } from '../shared/constants';
import { presetDefaults } from '../shared/presets';
import { activateMode } from '../shared/state';
import { S } from '../shared/strings';
import { CATEGORY_IDS, MODE_IDS, type CategoryId, type ModeId, type Settings } from '../shared/types';
import { $, h, loadSettings, mutate, openYouTube } from './common';

type Step = 'welcome' | 'mode' | 'music' | 'preview' | 'done';
const STEP_LABEL: Record<Step, string> = { welcome: 'Welcome', mode: 'Mode', music: 'Music', preview: 'Review', done: 'Ready' };

let step: Step = 'welcome';
let mode: ModeId = 'study';
let music = false;
let busy = false;
let error = '';
let settings: Settings | null = null;

const brand = (): string => chrome.i18n.getMessage('brandName') || 'Studywise';
const steps = (): Step[] => (mode === 'study' ? ['welcome', 'mode', 'music', 'preview', 'done'] : ['welcome', 'mode', 'preview', 'done']);

/* ------------------------------------------------------------------ */
/* Icons (24×24 stroke icons, decorative)                              */
/* ------------------------------------------------------------------ */

const NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  block: ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M5.6 5.6l12.8 12.8'],
  eyeOff: [
    'M3 3l18 18',
    'M10.6 5.1A10.4 10.4 0 0 1 12 5c5 0 9 4.5 10 7a12.6 12.6 0 0 1-3.1 4.2',
    'M6.6 6.6C4.3 8 2.7 10.1 2 12c1 2.5 5 7 10 7a10.3 10.3 0 0 0 5.4-1.6',
    'M9.9 9.9a3 3 0 0 0 4.2 4.2',
  ],
  lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z'],
  book: ['M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z', 'M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z'],
  search: ['M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14z', 'M20 20l-4.2-4.2'],
  music: ['M9 18V5l12-2v13', 'M6 15a3 3 0 1 0 0 6a3 3 0 0 0 0-6z', 'M18 13a3 3 0 1 0 0 6a3 3 0 0 0 0-6z'],
  musicOff: ['M9 9v9', 'M9 5l12-2v11', 'M6 15a3 3 0 1 0 0 6a3 3 0 0 0 0-6z', 'M3 3l18 18'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  play: ['M8 5.5v13l11-6.5z'],
  pin: ['M12 16v6', 'M9 3h6l-1 6 3 3v3H7v-3l3-3z'],
  pause: ['M9 5v14', 'M15 5v14'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  settings: [
    'M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
    'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  ],
} as const;
type IconName = keyof typeof ICONS;

function icon(name: IconName, cls = 'ico'): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  for (const d of ICONS[name]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}

/** Product mark: matches the toolbar icon (focus ring on a red tile). */
function logo(size = 32): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 32 32');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('class', 'logo');
  s.setAttribute('aria-hidden', 'true');
  const tile = document.createElementNS(NS, 'rect');
  for (const [k, v] of Object.entries({ x: '0', y: '0', width: '32', height: '32', rx: '8', class: 'logo-tile' })) tile.setAttribute(k, v);
  const ring = document.createElementNS(NS, 'circle');
  for (const [k, v] of Object.entries({ cx: '16', cy: '16', r: '9', fill: 'none', stroke: '#fff', 'stroke-width': '3' })) ring.setAttribute(k, v);
  const dot = document.createElementNS(NS, 'circle');
  for (const [k, v] of Object.entries({ cx: '16', cy: '16', r: '3.5', fill: '#fff' })) dot.setAttribute(k, v);
  s.append(tile, ring, dot);
  return s;
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function button(label: string, cls: string, onClick: () => void, opts: { lead?: IconName; trail?: IconName } = {}): HTMLButtonElement {
  const b = h('button', { type: 'button', class: `btn ${cls}` }, opts.lead ? icon(opts.lead) : null, h('span', {}, label), opts.trail ? icon(opts.trail) : null);
  b.addEventListener('click', onClick);
  if (busy) b.disabled = true;
  return b;
}

function backButton(to: Step): HTMLButtonElement {
  return button('Back', 'ghost', () => go(to), { lead: 'arrowLeft' });
}

function eyebrow(text: string): HTMLElement {
  return h('p', { class: 'eyebrow' }, text);
}

function heading(text: string, cls = ''): HTMLHeadingElement {
  return h('h1', { tabindex: '-1', class: cls }, text);
}

function categoryChips(ids: CategoryId[], kind: 'keep' | 'hide'): HTMLElement {
  return h(
    'ul',
    { class: `chips ${kind}`, role: 'list' },
    ...ids.map((c) => h('li', { class: 'cat' }, icon(kind === 'keep' ? 'check' : 'eyeOff', 'ico sm'), CATEGORY_SHORT[c])),
  );
}

function categoriesFor(m: ModeId): { keep: CategoryId[]; hide: CategoryId[] } {
  const cats = { ...(settings?.modes[m].categories ?? presetDefaults(m).categories) };
  if (m === 'study') cats.music = music ? 'show' : 'hide';
  return { keep: CATEGORY_IDS.filter((c) => cats[c] === 'show'), hide: CATEGORY_IDS.filter((c) => cats[c] === 'hide') };
}

/* ------------------------------------------------------------------ */
/* Illustrations (decorative)                                          */
/* ------------------------------------------------------------------ */

function heroMock(): HTMLElement {
  const tile = (label: string, hue: string, off = false) =>
    h(
      'div',
      { class: `tile${off ? ' off' : ''}` },
      h('div', { class: `thumb ${hue}` }, off ? icon('eyeOff', 'ico') : icon('play', 'ico play'), h('span', { class: 'thumb-label' }, label)),
      h('div', { class: 'line' }),
      h('div', { class: 'line short' }),
    );
  const short = () => h('div', { class: 'short-tile' });
  return h(
    'div',
    { class: 'mock', role: 'img', 'aria-label': 'Illustration: a YouTube page where gaming and gossip recommendations are hidden, learning videos stay, and Shorts are blocked.' },
    h('div', { class: 'mock-top' }, h('span', { class: 'dot' }), h('span', { class: 'dot' }), h('span', { class: 'dot' }), h('div', { class: 'mock-url' })),
    h('div', { class: 'mock-body' },
      h('div', { class: 'mock-chip' }, icon('eyeOff', 'ico sm'), '2 hidden in Study mode · Review'),
      h('div', { class: 'mock-grid' },
        tile('Calculus', 'h1'),
        tile('Gaming', 'grey', true),
        tile('Physics', 'h2'),
        tile('Python', 'h3'),
        tile('History', 'h4'),
        tile('Gossip', 'grey', true),
      ),
      h('div', { class: 'mock-shorts' },
        h('div', { class: 'shorts-row' }, short(), short(), short(), short()),
        h('div', { class: 'shorts-stamp' }, icon('block', 'ico sm'), 'Shorts blocked'),
      ),
    ),
  );
}

function toolbarMock(): HTMLElement {
  return h(
    'div',
    { class: 'mini-mock toolbar', 'aria-hidden': 'true' },
    h('div', { class: 'tb-url' }),
    h('span', { class: 'tb-ext' }, logo(18), h('span', { class: 'tb-badge' }, mode === 'study' ? 'ST' : 'RS')),
  );
}

function chipMock(): HTMLElement {
  return h('div', { class: 'mini-mock', 'aria-hidden': 'true' }, h('div', { class: 'mock-chip' }, icon('eyeOff', 'ico sm'), `12 hidden · Review`));
}

function pauseMock(): HTMLElement {
  return h(
    'div',
    { class: 'mini-mock', 'aria-hidden': 'true' },
    h('div', { class: 'pill-row' }, h('span', { class: 'pill' }, '5'), h('span', { class: 'pill on' }, '15'), h('span', { class: 'pill' }, '30'), h('span', { class: 'pill' }, '60')),
  );
}

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */

async function init(): Promise<void> {
  try {
    settings = await loadSettings();
  } catch {
    settings = null; // still render; finish() will surface any storage error
  }
  render();
}

function go(s: Step): void {
  step = s;
  error = '';
  render();
  window.scrollTo({ top: 0 });
  $<HTMLElement>('#main h1').focus({ preventScroll: true });
}

async function finish(): Promise<void> {
  if (busy) return;
  busy = true;
  error = '';
  render();
  try {
    settings = await mutate((s) => {
      const n = structuredClone(s);
      if (mode === 'study') {
        n.modes.study.categories.music = music ? 'show' : 'hide';
        n.prefs.musicInStudy = music;
      }
      n.onboardingComplete = true;
      return activateMode(n, mode, Date.now());
    });
    busy = false;
    go('done');
  } catch {
    busy = false;
    error = "Couldn't save your settings. Please try again.";
    render();
  }
}

async function skip(): Promise<void> {
  try {
    await mutate((s) => ({ ...s, onboardingComplete: true }));
  } finally {
    window.close();
  }
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */

function renderHeader(): void {
  const top = $('#top');
  const list = steps();
  const idx = list.indexOf(step);
  const stepper = h(
    'ol',
    { class: 'stepper', 'aria-label': `Setup progress: step ${idx + 1} of ${list.length}` },
    ...list.map((s, i) => {
      const state = i < idx || step === 'done' ? 'done' : i === idx ? 'current' : 'todo';
      return h(
        'li',
        { class: `st ${state}`, 'aria-current': state === 'current' ? 'step' : undefined },
        h('span', { class: 'st-dot' }, state === 'done' ? icon('check', 'ico xs') : String(i + 1)),
        h('span', { class: 'st-label' }, STEP_LABEL[s]),
        state === 'done' ? h('span', { class: 'sr' }, ' (completed)') : null,
      );
    }),
  );
  top.replaceChildren(h('div', { class: 'brand' }, logo(32), h('span', { class: 'brand-name' }, brand())), stepper);
}

function renderFooter(): void {
  const foot = $('#foot');
  const privacy = h('p', { class: 'privacy' }, icon('lock', 'ico sm'), 'Runs entirely on your device. No account, nothing is sent anywhere.');
  const skipBtn = step === 'done' ? null : button('Skip setup', 'link', () => void skip());
  foot.replaceChildren(privacy, skipBtn ?? '');
}

function render(): void {
  renderHeader();
  renderFooter();
  const main = $('#main');
  const card = h('section', { class: `card step-${step}` });
  main.replaceChildren(card);
  const err = error ? h('p', { class: 'error', role: 'alert' }, error) : null;

  if (step === 'welcome') {
    const fast = button(busy ? 'Turning on…' : 'Turn on Study now', 'primary lg', () => {
      mode = 'study';
      void finish();
    }, { lead: 'book' });
    const choose = button('Choose a mode', 'secondary lg', () => go('mode'), { trail: 'arrowRight' });
    const feature = (ic: IconName, title: string, text: string) =>
      h('li', { class: 'feature' }, h('span', { class: 'feature-ico' }, icon(ic)), h('div', {}, h('strong', {}, title), h('span', {}, text)));
    card.append(
      h('div', { class: 'hero' },
        h('div', { class: 'hero-copy' },
          eyebrow(`Welcome to ${brand()}`),
          heading(S.welcomeHeadline, 'display'),
          h('p', { class: 'lead' }, 'Pick a mode and YouTube stays useful: Shorts and off-topic recommendations step aside while you study or research.'),
          h('ul', { class: 'features', role: 'list' },
            feature('block', 'Shorts off', 'Blocked in Study, hidden in Research.'),
            feature('eyeOff', 'Fewer distractions', 'Gaming, gossip and more are hidden from Home and the sidebar.'),
            feature('play', 'Your videos still play', 'Anything you open plays normally. Search stays untouched.'),
          ),
          h('div', { class: 'actions' }, fast, choose),
          h('p', { class: 'hint' }, 'Study mode is the quickest start. You can change anything later.'),
          err,
        ),
        h('div', { class: 'hero-art' }, heroMock()),
      ),
    );
    return;
  }

  if (step === 'mode') {
    const group = h('div', { role: 'radiogroup', 'aria-labelledby': 'mode-h', class: 'mode-cards' });
    const DETAILS: Record<ModeId, { ic: IconName; tag: string; tagline: string; points: string[] }> = {
      study: {
        ic: 'book',
        tag: 'Strictest',
        tagline: 'For deep work, courses and revision.',
        points: ['Shorts blocked and locked', 'Keeps education, science, programming, business and documentaries', 'Hides everything else from Home and the sidebar'],
      },
      research: {
        ic: 'search',
        tag: 'Flexible',
        tagline: 'For exploring a topic more broadly.',
        points: ['Shorts hidden, but links still open', 'Also keeps news and health', 'Hides entertainment from Home and the sidebar'],
      },
    };
    const select = (m: ModeId) => {
      mode = m;
      render();
      (document.querySelector('[role="radio"][aria-checked="true"]') as HTMLElement | null)?.focus();
    };
    for (const m of MODE_IDS) {
      const d = DETAILS[m];
      const checked = m === mode;
      const b = h(
        'button',
        { type: 'button', role: 'radio', 'aria-checked': String(checked), class: 'mode-card', 'aria-describedby': `mode-${m}-desc` },
        h('span', { class: 'mc-head' },
          h('span', { class: 'mc-ico' }, icon(d.ic)),
          h('span', { class: 'mc-titles' }, h('span', { class: 'mc-name' }, `${MODE_LABEL[m]} mode`), h('span', { class: 'mc-tag' }, d.tag)),
          h('span', { class: 'mc-radio' }, checked ? icon('check', 'ico xs') : null),
        ),
        h('span', { class: 'mc-tagline', id: `mode-${m}-desc` }, d.tagline),
        h('span', { class: 'mc-points' }, ...d.points.map((p) => h('span', { class: 'mc-point' }, icon('check', 'ico sm'), p))),
      );
      b.tabIndex = checked ? 0 : -1;
      b.addEventListener('click', () => select(m));
      b.addEventListener('keydown', (e) => {
        if (e.key.startsWith('Arrow')) {
          e.preventDefault();
          select(mode === 'study' ? 'research' : 'study');
        }
      });
      group.append(b);
    }
    card.append(
      eyebrow('Step 2'),
      h('h1', { tabindex: '-1', id: 'mode-h' }, 'How do you want to use YouTube?'),
      h('p', { class: 'lead' }, 'Each mode has its own settings. Switch between them anytime from the toolbar button.'),
      group,
      h('div', { class: 'actions split' }, backButton('welcome'), button('Continue', 'primary', () => go(mode === 'study' ? 'music' : 'preview'), { trail: 'arrowRight' })),
    );
    return;
  }

  if (step === 'music') {
    const opt = (value: boolean, ic: IconName, title: string, text: string) => {
      const b = h(
        'button',
        { type: 'button', class: 'opt-card' },
        h('span', { class: 'mc-ico' }, icon(ic)),
        h('span', { class: 'opt-text' }, h('strong', {}, title), h('span', {}, text)),
        icon('arrowRight', 'ico opt-go'),
      );
      b.addEventListener('click', () => {
        music = value;
        go('preview');
      });
      return b;
    };
    card.append(
      eyebrow('Step 3'),
      heading('Do you study with music?'),
      h('p', { class: 'lead' }, 'Lo-fi, classical, focus playlists… Choose whether music recommendations stay visible in Study mode.'),
      h('div', { class: 'opt-cards' },
        opt(true, 'music', 'Yes, keep music', 'Music recommendations stay visible.'),
        opt(false, 'musicOff', 'No, hide music', 'Music is hidden along with other distractions.'),
      ),
      h('div', { class: 'actions split' }, backButton('mode'), h('span', {})),
    );
    return;
  }

  if (step === 'preview') {
    const { keep, hide } = categoriesFor(mode);
    const go2 = button(busy ? 'Turning on…' : `Turn on ${MODE_LABEL[mode]} mode`, 'primary lg', () => void finish(), { lead: 'check' });
    card.append(
      eyebrow(`Step ${steps().indexOf('preview') + 1}`),
      heading(`Here's what ${MODE_LABEL[mode]} mode does`),
      h('p', { class: 'lead' }, 'This is a starting point. You can fine-tune every category later in Settings.'),
      h('div', { class: 'compare' },
        h('section', { class: 'panel keep', 'aria-labelledby': 'keep-h' },
          h('h2', { id: 'keep-h' }, h('span', { class: 'panel-ico' }, icon('check')), 'Stays visible'),
          categoryChips(keep, 'keep'),
        ),
        h('section', { class: 'panel hide', 'aria-labelledby': 'hide-h' },
          h('h2', { id: 'hide-h' }, h('span', { class: 'panel-ico' }, icon('eyeOff')), 'Hidden'),
          h('p', { class: 'shorts-line' }, icon('block', 'ico sm'), mode === 'study' ? 'Shorts: blocked everywhere' : 'Shorts: hidden (links still open)'),
          categoryChips(hide, 'hide'),
        ),
      ),
      h('p', { class: 'note' }, icon('eyeOff', 'ico sm'), 'Changed your mind about a video? The "hidden" chip on YouTube lets you review and show anything.'),
      err ?? '',
      h('div', { class: 'actions split' }, backButton(mode === 'study' ? 'music' : 'mode'), go2),
    );
    return;
  }

  // done
  const tip = (title: string, text: string, art: HTMLElement) => h('li', { class: 'tip' }, art, h('strong', {}, title), h('span', {}, text));
  card.append(
    h('div', { class: 'success' },
      h('div', { class: 'success-badge' }, icon('check', 'ico xl')),
      eyebrow("You're all set"),
      heading(`${MODE_LABEL[mode]} mode is on`, 'display'),
      h('p', { class: 'lead' }, 'Open YouTube and see the difference. Here are three things worth knowing:'),
    ),
    h('ul', { class: 'tips', role: 'list' },
      tip('Pin it to your toolbar', 'Click the puzzle icon in Chrome, then the pin next to the extension, for one-click access.', toolbarMock()),
      tip('Review what was hidden', 'A small chip shows how many videos were hidden. Open it to show any of them.', chipMock()),
      tip('Take a break anytime', 'Pause for 5–60 minutes or turn it off from the toolbar. It resumes on its own.', pauseMock()),
    ),
    h('div', { class: 'actions center' },
      button('Go to YouTube', 'primary lg', () => void openYouTube(), { trail: 'arrowRight' }),
      button('Open settings', 'secondary lg', () => chrome.runtime.openOptionsPage(), { lead: 'settings' }),
    ),
  );
}

void init();
