/**
 * Options page (LLD §10.2): General · Modes · Channels · Privacy · About.
 * Every control auto-saves via mutate(); other tabs update through onChanged.
 */
import { addToList, parseChannelInput, removeFromList, type ListName } from '../shared/channels';
import { CATEGORY_LABEL, K, MODE_LABEL, REPORT_PROBLEM_URL } from '../shared/constants';
import { SELECTOR_MAP_VERSION } from '../selectors/selector-map';
import { activateMode, resetModeToPreset, turnOff } from '../shared/state';
import {
  CATEGORY_IDS,
  MODE_IDS,
  PAUSE_OPTIONS,
  type ChannelRef,
  type ConfigurableSurface,
  type ModeId,
  type PauseMinutes,
  type Settings,
  type ShortsLevel,
  type Strength,
  type SurfaceMode,
} from '../shared/types';
import { randomId } from '../shared/util';
import { $, announce, h, loadSettings, mutate, onSettings } from './common';

let settings: Settings;
let tabMode: ModeId = 'study';
let channelFilter = '';

const SURFACE_LABEL: Record<ConfigurableSurface, string> = {
  home: 'Home feed',
  watchSidebar: 'Watch page sidebar',
  search: 'Search results',
  endScreens: 'End screens (preview)',
};
const SURFACE_MODE_LABEL: Record<SurfaceMode, string> = { filter: 'Filter', off: 'Off', hideAll: 'Hide all' };

async function init(): Promise<void> {
  settings = await loadSettings();
  tabMode = settings.activeMode;
  renderAll();
  onSettings((s) => {
    settings = s;
    renderAll();
  });
}

function preserveFocus(fn: () => void): void {
  const a = document.activeElement as HTMLElement | null;
  const key = a?.dataset.key ?? null;
  fn();
  if (key) document.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
}

function renderAll(): void {
  preserveFocus(() => {
    renderGeneral();
    renderModes();
    renderChannels();
    renderPrivacy();
    renderAbout();
  });
}

/* ---------------- General ---------------- */

function renderGeneral(): void {
  const root = $('#general-body');
  root.replaceChildren();

  const enabled = settings.state !== 'off';
  const master = switchRow('Enable on YouTube', enabled, 'general.enabled', (on) =>
    mutate((s) => (on ? activateMode(s, s.activeMode, Date.now()) : turnOff(s, Date.now()))),
  );

  const startup = selectRow(
    'On browser start',
    [
      ['last', 'Use last state'],
      ['off', 'Start with filtering off'],
    ],
    settings.prefs.startup,
    'general.startup',
    (v) => mutate((s) => ({ ...s, prefs: { ...s.prefs, startup: v as 'last' | 'off' } })),
  );

  const pauseSel = selectRow(
    'Default pause length',
    PAUSE_OPTIONS.map((p) => [String(p), `${p} minutes`] as [string, string]),
    String(settings.prefs.pauseMin),
    'general.pause',
    (v) => mutate((s) => ({ ...s, prefs: { ...s.prefs, pauseMin: Number(v) as PauseMinutes } })),
  );

  const sessOpts: [string, string][] = [['', 'No end'], ['25', '25 minutes'], ['50', '50 minutes'], ['90', '90 minutes']];
  const curSess = settings.prefs.sessionMin === null ? '' : String(settings.prefs.sessionMin);
  if (curSess && !sessOpts.some(([v]) => v === curSess)) sessOpts.push([curSess, `${curSess} minutes`]);
  const sessSel = selectRow('Default session length', sessOpts, curSess, 'general.session', (v) =>
    mutate((s) => ({ ...s, prefs: { ...s.prefs, sessionMin: v ? Number(v) : null } })),
  );

  const rerun = h('button', { type: 'button', 'data-key': 'general.onboarding' }, 'Re-run onboarding');
  rerun.addEventListener('click', () => void chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') }));

  root.append(master, startup, pauseSel, sessSel, h('div', { class: 'row' }, rerun));
}

/* ---------------- Modes ---------------- */

function renderModes(): void {
  const tabs = $('#mode-tabs');
  tabs.replaceChildren();
  for (const m of MODE_IDS) {
    const t = h(
      'button',
      { type: 'button', role: 'tab', id: `tab-${m}`, 'aria-selected': String(m === tabMode), 'aria-controls': 'mode-panel', 'data-key': `tab.${m}` },
      `${MODE_LABEL[m]}${settings.activeMode === m && settings.state !== 'off' ? ' (active)' : ''}`,
    );
    t.tabIndex = m === tabMode ? 0 : -1;
    t.addEventListener('click', () => {
      tabMode = m;
      renderModes();
      $(`#tab-${m}`).focus();
    });
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        tabMode = tabMode === 'study' ? 'research' : 'study';
        renderModes();
        $(`#tab-${tabMode}`).focus();
      }
    });
    tabs.append(t);
  }

  const panel = $('#mode-panel');
  panel.setAttribute('aria-labelledby', `tab-${tabMode}`);
  panel.replaceChildren();
  const ms = settings.modes[tabMode];
  const m = tabMode;

  // Categories
  const grid = h('div', { class: 'cat-grid', role: 'group', 'aria-label': 'Categories' });
  for (const c of CATEGORY_IDS) {
    const show = ms.categories[c] === 'show';
    grid.append(
      switchRow(CATEGORY_LABEL[c], show, `cat.${m}.${c}`, (on) =>
        mutate((s) => {
          const n = structuredClone(s);
          n.modes[m].categories[c] = on ? 'show' : 'hide';
          if (m === 'study' && c === 'music') n.prefs.musicInStudy = on;
          return n;
        }),
        show ? 'Shown' : 'Hidden',
      ),
    );
  }

  // Shorts level
  let shorts: HTMLElement;
  if (ms.shortsLocked) {
    shorts = h('div', { class: 'field' },
      h('span', { class: 'field-label' }, 'Shorts'),
      h('span', { class: 'value' }, 'Blocked'),
      h('p', { class: 'help' }, `${MODE_LABEL[m]} mode always blocks Shorts: entry points are removed and Shorts links show a blocked page.`),
    );
  } else {
    shorts = selectRow(
      'Shorts',
      [
        ['hide', 'Hide Shorts (links still open)'],
        ['show', 'Show Shorts'],
      ],
      ms.shorts,
      `shorts.${m}`,
      (v) =>
        mutate((s) => {
          const n = structuredClone(s);
          n.modes[m].shorts = v as ShortsLevel;
          return n;
        }),
    );
  }

  const reset = h('button', { type: 'button', 'data-key': `reset.${m}` }, `Reset ${MODE_LABEL[m]} to defaults`);
  reset.addEventListener('click', () => void mutate((s) => resetModeToPreset(s, m)).then(() => announce('Defaults restored')));

  // Advanced (preview)
  const adv = h('details', { class: 'advanced' }, h('summary', {}, 'Advanced (preview)'));
  adv.append(
    selectRow(
      'Filtering strength',
      [
        ['balanced', 'Balanced — show videos we are unsure about'],
        ['strict', 'Strict — also hide videos we cannot classify'],
      ],
      ms.strength,
      `strength.${m}`,
      (v) =>
        mutate((s) => {
          const n = structuredClone(s);
          n.modes[m].strength = v as Strength;
          return n;
        }),
    ),
    h('p', { class: 'help' }, 'Strict hides more distractions but may also hide useful videos. You can always review hidden items.'),
  );
  for (const surf of Object.keys(SURFACE_LABEL) as ConfigurableSurface[]) {
    adv.append(
      selectRow(
        SURFACE_LABEL[surf],
        (['filter', 'off', 'hideAll'] as SurfaceMode[]).map((v) => [v, SURFACE_MODE_LABEL[v]] as [string, string]),
        ms.surfaces[surf],
        `surface.${m}.${surf}`,
        (v) =>
          mutate((s) => {
            const n = structuredClone(s);
            n.modes[m].surfaces[surf] = v as SurfaceMode;
            return n;
          }),
      ),
    );
  }

  panel.append(
    h('h3', {}, 'Categories'),
    h('p', { class: 'help' }, 'Turn a category off to hide its recommendations on Home and next to videos.'),
    grid,
    h('h3', {}, 'Shorts'),
    shorts,
    h('div', { class: 'row' }, reset),
    adv,
  );
}

/* ---------------- Channels ---------------- */

function renderChannels(): void {
  renderList('allow', $('#allow-body'));
  renderList('block', $('#block-body'));
}

function renderList(list: ListName, root: HTMLElement): void {
  root.replaceChildren();
  const label = list === 'allow' ? 'Always show' : 'Always hide';
  const input = h('input', {
    type: 'text',
    id: `add-${list}`,
    placeholder: '@handle or channel URL',
    'aria-label': `Add channel to ${label}`,
    'data-key': `add.${list}`,
    autocomplete: 'off',
  });
  const add = h('button', { type: 'button', 'data-key': `addbtn.${list}` }, 'Add');
  const err = h('p', { class: 'error', role: 'alert' });
  const doAdd = () => {
    const ref = parseChannelInput(input.value, Date.now());
    if (!ref) {
      err.textContent = 'Enter a channel @handle, a youtube.com/@handle link, or a /channel/UC… link.';
      return;
    }
    void mutate((s) => {
      const r = addToList(s, list, ref);
      if (r.movedFrom) announce(`Moved from ${r.movedFrom === 'allow' ? 'Always show' : 'Always hide'}`);
      return r.settings;
    }).then(() => announce(`${ref.name} added to ${label}`));
  };
  add.addEventListener('click', doAdd);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && doAdd());

  const items = settings.channels[list];
  const search =
    list === 'allow' && items.length > 8
      ? h('input', { type: 'search', placeholder: 'Search channels', 'aria-label': 'Search Always show list', 'data-key': 'search.allow', value: channelFilter })
      : null;
  search?.addEventListener('input', () => {
    channelFilter = search.value;
    renderList(list, root);
    root.querySelector<HTMLInputElement>('[data-key="search.allow"]')?.focus();
  });

  const ul = h('ul', { class: 'channels' });
  const q = list === 'allow' ? channelFilter.trim().toLowerCase() : '';
  const shown = items.filter((r) => !q || `${r.name} ${r.handle ?? ''}`.toLowerCase().includes(q));
  if (shown.length === 0) ul.append(h('li', { class: 'muted' }, items.length ? 'No matches.' : 'No channels yet.'));
  for (const r of shown) ul.append(channelItem(list, r));

  root.append(h('div', { class: 'row' }, input, add), err, ...(search ? [search] : []), ul);
}

function channelItem(list: ListName, r: ChannelRef): HTMLElement {
  const id = r.handle ?? r.id ?? r.name;
  const rm = h('button', { type: 'button', class: 'link', 'aria-label': `Remove ${r.name}`, 'data-key': `rm.${list}.${id}` }, 'Remove');
  rm.addEventListener('click', () => void mutate((s) => removeFromList(s, list, r)).then(() => announce(`${r.name} removed`)));
  const sub = [r.handle && r.handle !== r.name ? r.handle : null, `added ${new Date(r.addedAt).toLocaleDateString()}`]
    .filter(Boolean)
    .join(' · ');
  return h('li', {}, h('span', { class: 'ch-name' }, r.name), h('span', { class: 'muted' }, sub), rm);
}

/* ---------------- Privacy ---------------- */

function renderPrivacy(): void {
  const root = $('#privacy-body');
  root.replaceChildren();
  const opt = switchRow('Share anonymous usage statistics', settings.diagnostics.optIn, 'privacy.optin', (on) =>
    mutate((s) => ({ ...s, diagnostics: on ? { optIn: true, installId: s.diagnostics.installId ?? randomId() } : { optIn: false, installId: null } })).then(
      async () => {
        if (!on) await chrome.storage.local.remove(K.diagQueue);
      },
    ),
  );
  const view = h('button', { type: 'button', 'data-key': 'privacy.view' }, 'View what is sent');
  const pre = h('pre', { class: 'queue', hidden: true, tabindex: '0', 'aria-label': 'Queued statistics' });
  view.addEventListener('click', async () => {
    const got = await chrome.storage.local.get(K.diagQueue);
    pre.textContent = JSON.stringify(got[K.diagQueue] ?? [], null, 2);
    pre.hidden = false;
    pre.focus();
  });
  const clear = h('button', { type: 'button', 'data-key': 'privacy.clear' }, 'Clear local data');
  clear.addEventListener('click', async () => {
    if (!confirm('Clear local statistics, queued events and session reveals? Your settings are kept.')) return;
    await chrome.storage.local.remove([K.counters, K.diagQueue, K.settingsBackup]);
    await chrome.storage.session.clear();
    announce('Local data cleared');
  });
  root.append(
    opt,
    h(
      'p',
      { class: 'help' },
      'Off by default. If you turn this on, only counts and categories are recorded — for example "Study mode turned on" or "6–20 cards hidden on Home". ' +
        'Never video titles, URLs, channel names, IDs or search terms. In this version nothing is transmitted; events stay on this device where you can view them.',
    ),
    h('div', { class: 'row' }, view, clear),
    pre,
  );
}

/* ---------------- About ---------------- */

function renderAbout(): void {
  const root = $('#about-body');
  root.replaceChildren();
  const manifest = chrome.runtime.getManifest();
  const report = h('a', { href: REPORT_PROBLEM_URL, target: '_blank', rel: 'noopener noreferrer', 'data-key': 'about.report' }, 'Report a problem');
  root.append(
    h('p', {}, `Version ${manifest.version} · Selector map ${SELECTOR_MAP_VERSION}`),
    h('p', {}, 'Filters: Home feed, watch-page sidebar. Shorts: navigation, Home, search, sidebar, subscriptions, channel tabs and Shorts links.'),
    h('p', {}, 'Everything is decided on this device. No video data is sent anywhere.'),
    h('p', {}, report, ' (opens a form; nothing is attached automatically)'),
  );
}

/* ---------------- controls ---------------- */

function switchRow(label: string, on: boolean, key: string, onChange: (on: boolean) => Promise<unknown>, stateText?: string): HTMLElement {
  const id = `sw-${key.replace(/[^\w-]/g, '-')}`;
  const btn = h('button', { type: 'button', role: 'switch', 'aria-checked': String(on), id, 'data-key': key, class: 'switch' },
    h('span', { class: 'track', 'aria-hidden': 'true' }, h('span', { class: 'thumb' })),
    h('span', { class: 'state' }, stateText ?? (on ? 'On' : 'Off')),
  );
  btn.setAttribute('aria-labelledby', `${id}-l`);
  btn.addEventListener('click', () => void onChange(!on));
  return h('div', { class: 'field' }, h('span', { class: 'field-label', id: `${id}-l` }, label), btn);
}

function selectRow(label: string, opts: [string, string][], value: string, key: string, onChange: (v: string) => Promise<unknown>): HTMLElement {
  const id = `sel-${key.replace(/[^\w-]/g, '-')}`;
  const sel = h('select', { id, 'data-key': key });
  for (const [v, l] of opts) {
    const o = h('option', { value: v }, l);
    if (v === value) o.selected = true;
    sel.append(o);
  }
  sel.addEventListener('change', () => void onChange(sel.value));
  return h('div', { class: 'field' }, h('label', { for: id, class: 'field-label' }, label), sel);
}

void init();
