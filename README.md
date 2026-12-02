<div align="center">

<img src="static/icons/icon128.png" width="96" height="96" alt="Studywise logo">

# Studywise for YouTube

**Keep useful YouTube. Hide the distractions.**

A Chrome extension that blocks YouTube Shorts and hides off-topic recommendations while you study or research.
Everything runs locally on your device.

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/pflkmfjpbmknhhmgochfpjpogjpgpnmd?label=Chrome%20Web%20Store&logo=googlechrome&logoColor=white&color=cc0000)](https://chromewebstore.google.com/detail/studywise-for-youtube/pflkmfjpbmknhhmgochfpjpogjpgpnmd)
[![Users](https://img.shields.io/chrome-web-store/users/pflkmfjpbmknhhmgochfpjpogjpgpnmd?label=users&color=cc0000)](https://chromewebstore.google.com/detail/studywise-for-youtube/pflkmfjpbmknhhmgochfpjpogjpgpnmd)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-0f0f0f)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Tests](https://img.shields.io/badge/tests-98%20passing-2e7d32)
![Data collected](https://img.shields.io/badge/data%20collected-none-2e7d32)

### [➕ Add to Chrome — it's free](https://chromewebstore.google.com/detail/studywise-for-youtube/pflkmfjpbmknhhmgochfpjpogjpgpnmd)

<img src="store-assets/promo-marquee-1400x560.png" alt="Studywise for YouTube: Study and Research modes. Shorts off, distractions hidden." width="100%">

</div>

---

## Contents

- [Why Studywise?](#why-studywise)
- [Install](#install)
- [Features](#features)
- [Screenshots](#screenshots)
- [Privacy](#privacy)
- [How it works](#how-it-works)
- [Development](#development)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Releasing](#releasing)
- [Contributing](#contributing)
- [Known limitations](#known-limitations)
- [License and trademarks](#license-and-trademarks)

---

## Why Studywise?

You open YouTube to watch one lecture. Then the sidebar suggests a gaming clip, the Home feed is full of reaction videos, and a Shorts shelf is right there. An hour later you haven't learned anything.

Generic blockers fix this by removing all recommendations, which throws away the useful ones too. Studywise filters **by intent** instead:

* You pick a **mode**.
* Each recommendation is classified **on your device**.
* Only the ones that don't fit the mode are hidden.

The calculus video next to your lecture stays. The celebrity gossip goes.

## Install

### From the Chrome Web Store (recommended)

<a href="https://chromewebstore.google.com/detail/studywise-for-youtube/pflkmfjpbmknhhmgochfpjpogjpgpnmd"><img src="https://img.shields.io/badge/Chrome%20Web%20Store-Add%20to%20Chrome-cc0000?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Add Studywise to Chrome"></a>

1. Open **[Studywise for YouTube](https://chromewebstore.google.com/detail/studywise-for-youtube/pflkmfjpbmknhhmgochfpjpogjpgpnmd)** on the Chrome Web Store.
2. Click **Add to Chrome**, then **Add extension**.
3. A short welcome page opens. Click **Turn on Study now** for a one-click setup, or choose a mode and customise it.
4. Optional: pin Studywise to your toolbar (🧩 puzzle icon → 📌). This gives you one-click mode switching and pausing.

The store keeps the extension updated automatically.

**Works in:**

* Chrome 116 and later.
* Chromium browsers that install from the Chrome Web Store: Edge, Brave, Arc, Opera and Vivaldi.

**Remove it** at any time: right-click the toolbar icon, then click **Remove from Chrome**. This deletes all your settings.

### From source (developers)

```bash
git clone <this-repo-url> studywise && cd studywise
npm install
npm run build            # outputs dist/
```

Then:

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and select the `dist/` folder.

> If you already have the store version, disable it while you test the unpacked build. Otherwise both will filter YouTube at the same time.

## Features

### Two focus modes

| | 📘 **Study** (strictest) | 🔍 **Research** (flexible) |
|---|---|---|
| **Best for** | Deep work, courses, exam revision | Exploring a topic more broadly |
| **Shorts** | Blocked everywhere and locked off | Hidden, but Shorts links you open still play |
| **Stays visible** | Education, Science & Tech, Programming, Business, Documentary (Music is optional) | All of Study, plus News and Health & Fitness |
| **Hidden** | Everything else on Home and the watch-page sidebar | Entertainment: gaming, gossip, sports, pranks, reactions and similar |

### What you get

* 🚫 **Shorts blocked at the source.**
  * That covers the Shorts shelf, the sidebar link, Shorts in search and `/shorts/` pages.
  * They're hidden before the page paints, so they never flash on screen.
* 🎯 **Off-topic recommendations hidden** on Home and in the watch-page sidebar.
* ▶️ **It never gets in your way.** Videos you open always play, and search works normally.
* 👀 **The "N hidden · Review" chip** shows exactly what was hidden. You can **Show anyway** for this session, or **Always show this channel**.
* ⏸️ **Breaks.** Pause for 5, 15, 30 or 60 minutes. Filtering comes back on its own.
* ⏱️ **Focus sessions** of 25, 50 or 90 minutes, or a custom length.
* 🎛️ **Your rules.**
  * Show or hide each of the 15 categories, separately for each mode.
  * Keep **Always show** and **Always hide** channel lists.
  * Choose **Balanced** filtering (unsure videos stay) or **Strict** (unsure videos are hidden too).
* 🏷️ **Toolbar badge** showing `ST` or `RS`, so you always know which mode is on.
* 🌗 **Light and dark themes** that follow YouTube.
* ♿ **Accessible.** Keyboard navigable, with screen-reader labels and WCAG 2.2 AA contrast.

## Screenshots

| Welcome | Choose a mode |
|---|---|
| ![Welcome screen](store-assets/screenshot-1-welcome-1280x800.png) | ![Mode selection](store-assets/screenshot-2-modes-1280x800.png) |
| **Review what's hidden** | **Ready, in dark theme** |
| ![Review step](store-assets/screenshot-3-review-1280x800.png) | ![Done screen, dark theme](store-assets/screenshot-4-ready-dark-1280x800.png) |

## Privacy

**Studywise collects no data.** It has no servers, no accounts, no analytics and no ads.

| | |
|---|---|
| **What it reads** | The title and channel name YouTube already shows on each recommendation card. It reads them in memory to decide what to hide, then forgets them. |
| **What it stores** | Only your settings: mode, categories, channel lists and pause state. They're kept in `chrome.storage.local`, in your own browser. |
| **Network requests** | None. No remote code, no `eval`. |
| **Permissions** | `storage` (your settings), `alarms` (to end a pause or session on time), and `https://www.youtube.com/*` only |

You can read the full [privacy policy](docs/PRIVACY_POLICY.md).

## How it works

```
document_start ──► inject Shorts-hiding CSS (gated by html[data-ytf-shorts])   → Shorts never paint
       │
       ▼
MutationObserver ──► rAF-batched processor (8 ms budget per frame)
                          ├─ extract   title · channel name · channel ID/handle    (selector-map.ts)
                          ├─ classify  seed map → channel patterns → keywords       (on-device, deterministic)
                          │            → category + confidence (High / Medium / Unknown)
                          ├─ decide    pure rules engine R1–R9                       (rules.ts)
                          └─ apply     data-ytf-hidden on the card, plus the "N hidden · Review" chip

Service worker (stateless): alarms · toolbar badge · validated messages
```

* **Deterministic and local.** The classifier is a curated seed map of channels, plus channel-name patterns and title keywords. There is no ML model and no network call, so it's fast (under 1 ms per card) and predictable.
* **Shorts route guard.** In Study mode, `/shorts/*` pages are replaced with an accessible "Shorts are off" page, and their video is paused.
* **Self-healing.** YouTube's components re-render and strip foreign attributes. The processor watches its own attributes and restores them before the next paint. This matters most for signed-in and Premium layouts.
* **Fails safe.** If YouTube changes its markup and a surface can't be parsed, that surface goes into *degraded mode*: it's left untouched rather than filtered wrongly.
* **Safe UI.** All injected UI lives in closed shadow roots and is built with `textContent` only, never `innerHTML`.

For the full design, see [`docs/LLD.md`](docs/LLD.md).

## Development

You need **Node.js 20+** (developed on Node 22) and **Chrome 116+**.

| Command | What it does |
|---|---|
| `npm run build` | Bundles with esbuild into `dist/`, copies `static/`, stamps the version and enforces a 2 MB budget (about 183 KB today) |
| `npm run watch` | Rebuilds on change, unminified, with debug logging |
| `npm run typecheck` | Runs `tsc --noEmit` (strict) |
| `npm test` | Runs the Vitest unit and jsdom DOM-fixture tests |
| `npm run test:e2e` | Builds, then runs a live smoke test against youtube.com with puppeteer-core and your installed Chrome |
| `npm run package` | Zips `dist/` to `studywise-<version>.zip`, ready for the Web Store |
| `npm run icons` | Regenerates the toolbar icons and the store icon (zero-dependency PNG encoder) |
| `node scripts/store-assets.mjs` | Renders the store promo tiles (440×280, 1400×560) with headless Chrome |

**Dev loop:**

1. Run `npm run watch`.
2. Click ↻ on the extension card in `chrome://extensions`.
3. Reload YouTube.

Debug logging is on in watch mode. You can also turn it on with `YTF_DEBUG=1 npm run build`.

**E2E options:**

* `CHROME=/path/to/chrome`. Defaults to the macOS Google Chrome location.
* `HEADFUL=1` to watch the run.
* `SHORTS_ID=…` and `WATCH_ID=…` to pin the videos it uses.
* `DUMPIO=1` to print Chrome's own stdio.

The e2e test needs Chrome DevTools remote debugging. Managed or enterprise Chrome installs that disallow it will close the connection, so run it in CI or on an unmanaged machine.

## Project structure

```
src/
  shared/       types, settings (defaults · validation · migration), state machine, storage, strings
  engine/       rules.ts — the pure R1–R9 decision function
  classifier/   seed-map.ts · keywords.ts (channel patterns + title keywords) · classifier.ts
  selectors/    selector-map.ts — every YouTube DOM selector, versioned
  content/      content script: early stage, controller, extraction, processor, route guard,
                health, Shorts CSS, ui/ (chip, review panel, blocked page, toast)
  background/   service worker: messages (sender + payload validation), alarms, badge, diagnostics
  ui/           popup, options and onboarding pages
static/         manifest.json, HTML/CSS, _locales, icons
test/unit/      unit + jsdom tests
test/fixtures/  trimmed real YouTube DOM snapshots (signed out and signed in)
test/e2e/       live puppeteer smoke test
docs/           LLD.md (design) · CHROME_WEB_STORE.md (release runbook) · PRIVACY_POLICY.md
store-assets/   Web Store icon, screenshots, promo tiles, listing copy (not shipped)
```

## Testing

```bash
npm run typecheck && npm test      # 10 files, 98 tests, ~1 s
```

| Area | Where it lives | Covered by |
|---|---|---|
| Rules R1–R9: precedence, strengths, surfaces | `engine/rules.ts` | `rules.test.ts` (exhaustive matrix) |
| Classifier tiers, seeds and patterns | `classifier/*` | `classifier.test.ts` |
| Shorts hiding on real YouTube markup | `selector-map.ts`, `shorts-css.ts` | `dom-fixtures.test.ts` |
| `/shorts/*` route guard | `route-guard.ts` | `dom-ui.test.ts`, e2e |
| Signed-in and Premium layouts, attribute self-healing | `processor.ts`, `classifier/*` | `signed-in.test.ts` |
| Chip, review panel, focus handling, degraded mode | `content/ui/*`, `health.ts` | `dom-ui.test.ts` |
| Onboarding flows | `ui/onboarding.ts` | `onboarding.test.ts` |
| Settings validation, migration, corrupt-data fallback | `shared/settings.ts` | `settings.test.ts` |
| Pause, sessions, badge, alarms | `shared/state.ts`, `background/*` | `state.test.ts` |
| Message and sender validation, diagnostics allowlist | `background/messages.ts`, `shared/diagnostics.ts` | `misc.test.ts` |
| Performance (≤1 ms per card) | engine + classifier | `perf.test.ts` |

## Releasing

1. Bump `version` in `package.json`. It's the single source of truth and gets stamped into the manifest.
2. Run `npm run typecheck && npm test && npm run package`.
3. Upload `studywise-<version>.zip` in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) under **Package → Upload new package**, then submit for review.

For listing copy, permission justifications, privacy disclosures and a pre-submission checklist, see [`docs/CHROME_WEB_STORE.md`](docs/CHROME_WEB_STORE.md).

## Contributing

Bug reports and pull requests are welcome.

**A video was hidden that shouldn't have been, or a distraction got through?** Open an issue with:

* the video title and channel name,
* the mode you were in (Study or Research),
* whether you were signed in or using YouTube Premium.

Most fixes are a one-line addition to `src/classifier/seed-map.ts` or `src/classifier/keywords.ts`. Please add a test case to `classifier.test.ts` with the fix.

**YouTube changed its layout and something broke?** Here's how to fix it:

1. Save the page with Chrome DevTools: right-click the `<html>` element → Copy → outerHTML.
2. Trim it into a new file in `test/fixtures/`. Strip anything personal first: account names, avatars, history.
3. Fix the selector in `src/selectors/selector-map.ts`.
4. Bump `SELECTOR_MAP_VERSION`.

**Before opening a PR:**

* Run `npm run typecheck && npm test`.
* Keep the zero-network, no-remote-code guarantee. PRs that add analytics, trackers or remote config won't be merged.
* Build injected UI with `textContent`, never `innerHTML`, and keep it keyboard and screen-reader accessible.

## Known limitations

* **Classifier coverage.**
  * The seed map is a starter set.
  * Videos from unknown channels with no clear keyword count as *Medium* or *Unknown*. **Balanced** filtering shows them, and **Strict** hides them.
  * Personalised and Premium feeds surface many niche channels. For the tightest feed, switch to Strict in Settings, or add channels to **Always hide**.
* **YouTube markup changes.** Selectors are versioned, and fixtures should be refreshed about every two weeks. When a surface can't be parsed, degraded mode leaves it untouched.
* **Language.** Keywords and patterns are mostly English. Contributions for other languages are welcome.
* **Desktop only.** It works on `www.youtube.com`, not on `m.youtube.com`, YouTube embeds on other sites, or the mobile apps.

## License and trademarks

No license has been chosen yet. Until a `LICENSE` file is added, the default copyright applies: all rights reserved.

Studywise is an independent project. It is **not affiliated with, endorsed by, or sponsored by YouTube or Google LLC**. YouTube and Chrome are trademarks of Google LLC.
