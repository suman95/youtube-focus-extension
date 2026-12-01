# Studywise for YouTube

An intent-based YouTube filter for Chrome (Manifest V3). You pick a **mode**:

* **Study** blocks Shorts outright, and they stay locked off.
* **Research** hides Shorts, which you can set to Show.

Recommendations that don't fit the mode (gaming, celebrity, sports and so on) are then hidden from Home and the watch-page sidebar. Videos you open always play. Nothing leaves your machine.

> **Name.** *Studywise for YouTube* (short name *Studywise*) replaces the PRD working name "YouTube Focus". That name and "Focus for YouTube" are already taken on the Chrome Web Store, and R-08 rules out a leading "YouTube". See [`docs/CHROME_WEB_STORE.md`](docs/CHROME_WEB_STORE.md) §2.

* Design: [`docs/LLD.md`](docs/LLD.md)
* Publishing: [`docs/CHROME_WEB_STORE.md`](docs/CHROME_WEB_STORE.md) is the store runbook: listing copy, permission justifications, privacy disclosures and a checklist. The draft privacy policy is in [`docs/PRIVACY_POLICY.md`](docs/PRIVACY_POLICY.md), and listing images are in [`store-assets/`](store-assets).
* Source of truth: *YouTube Focus PRD v1.1* (27 Nov 2026)

## Quick start

```bash
npm install
npm run build          # → dist/   (~183 KB; budget 2 MB)
```

Load it in Chrome (116+):

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `dist/` folder.
4. Onboarding opens. Click **Turn on Study now** (that's 1 click), or walk through the mode → music → preview steps.

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | esbuild bundles into `dist/`, copies `static/`, stamps the version, and enforces the 2 MB size budget |
| `npm run watch` | Rebuilds on change, unminified, with debug logging |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest unit + jsdom DOM-fixture tests |
| `npm run test:e2e` | Builds, then runs a live smoke test against www.youtube.com with puppeteer-core and the installed Chrome |
| `npm run package` | Zips `dist/` to `studywise-<version>.zip` |
| `npm run icons` | Regenerates the PNG icons (a zero-dependency encoder) and the 128×128 store icon |
| `node scripts/store-assets.mjs` | Renders the CWS promo tiles (440×280, 1400×560) with headless Chrome |

The e2e script accepts these environment variables:

* `CHROME=/path/to/chrome`. Defaults to the macOS Google Chrome location.
* `HEADFUL=1` to watch the run.
* `SHORTS_ID=…` and `WATCH_ID=…` to pin the videos it uses.
* `DUMPIO=1` to print Chrome's own stdio.

Results are written to `.agents/artifacts/e2e-results.json`.

## How it works (one paragraph)

1. A single content script runs at `document_start` and synchronously injects a stylesheet that hides every known Shorts entry point (Appendix A, S-01…S-07). It is gated by `html[data-ytf-shorts]`, so Shorts never paint, not even for one frame.
2. A route guard replaces `/shorts/*` pages with an accessible "Shorts are off in Study mode" page and pauses their video (S-08).
3. A `MutationObserver` with a rAF-batched (8 ms budget) processor extracts each recommendation card. The card's title, channel and channel ID/handle go to a local deterministic classifier (seed map → channel patterns → keywords; tiers High / Medium / Unknown).
4. A pure rules engine applies the PRD precedence R1–R9 to that result. Hidden cards get `data-ytf-hidden`. Each card is evaluated once per config version.
5. An "N hidden · Review" chip opens a review panel offering **Show anyway** (for this session) and **Always show this channel**.
6. The service worker holds no state. It owns alarms (pause end, session end), the badge, validated message handling, and opt-in diagnostics. Diagnostics have no endpoint configured, so nothing is ever sent.

## Layout

```
src/
  shared/       types, settings (defaults/validation/migration), state machine, storage, channels, strings, diagnostics schema
  engine/       rules.ts: the pure R1–R9 decision function
  classifier/   seed map, channel patterns, keywords, classifier
  selectors/    selector-map.ts: every YouTube DOM selector, versioned
  content/      early stage + controller, extraction, processor, route guard, health, shorts CSS, ui/ (chip, review panel, blocked page, toast)
  background/   service worker, messages (sender + payload validation), alarms, badge, diagnostics, write queue
  ui/           popup, options, onboarding
static/         manifest.json, HTML/CSS, _locales, icons
store-assets/   Chrome Web Store icon, screenshots, promo tiles (not shipped)
test/unit/      unit + jsdom DOM-fixture tests
test/fixtures/  trimmed live YouTube snapshots (27 Nov 2026)
test/e2e/       live puppeteer smoke test
```

## Permissions

The extension requests `storage`, `alarms` and the host permission `https://www.youtube.com/*`, and nothing else (PRD §10.4). It has no remote code, no `eval`, and makes no network requests. All injected UI is built in closed shadow roots with `textContent` only.

## PRD traceability

| Area | Where it lives | Verified by |
|---|---|---|
| R1–R9 precedence, strengths, surfaces | `src/engine/rules.ts` | `rules.test.ts` (exhaustive matrix) |
| Classifier tiers | `src/classifier/*` | `classifier.test.ts` |
| Shorts S-01, S-04, S-07 | `selector-map.ts`, `shorts-css.ts` | `dom-fixtures.test.ts` on live snapshots |
| Shorts S-02/03/05/06 | `selector-map.ts`, `shorts-css.ts` | synthetic DOM tests |
| Shorts S-08 | `route-guard.ts` | `dom-ui.test.ts`, e2e |
| Chip, review panel, a11y focus handling | `content/ui/*` | `dom-ui.test.ts` |
| Signed-in / Premium layouts, attribute self-healing | `processor.ts`, `classifier/*` | `signed-in.test.ts` (live signed-in snapshots) |
| Degraded mode (FR-21) | `content/health.ts` | `dom-ui.test.ts` |
| Settings validation, migration, corrupt fallback (E-13/E-14) | `shared/settings.ts` | `settings.test.ts` |
| Pause, session end, badge, alarms | `shared/state.ts`, `background/*` | `state.test.ts` |
| Diagnostics allowlist and buckets | `shared/diagnostics.ts` | `misc.test.ts` |
| Message and sender validation | `background/messages.ts` | `misc.test.ts` |
| Engine ≤1 ms per card | | `perf.test.ts` |

## Known limitations and placeholders

* **Name.** "Studywise for YouTube" lives in `static/_locales/en/messages.json` (`extName`, `extShortName`, `brandName`). It's free on the Chrome Web Store as of 2026-11-30, but no trademark search has been done yet.
* **Diagnostics.** `DIAG_ENDPOINT` in `src/shared/constants.ts` is empty. Events queue locally (and are viewable under Settings → Privacy), but nothing is transmitted.
* **"Report a problem".** `REPORT_PROBLEM_URL` is a placeholder.
* **Seed map.** This is a starter set (PRD Q-02 is open). With only a title keyword and no channel evidence, a card is *Medium*, which Balanced shows and Strict hides.
* **Home feed.** Signed-out Home is empty on YouTube. Home filtering is verified with a synthetic fixture and a signed-in (YouTube Premium) snapshot, `test/fixtures/home-signed-in.html`.
* **Signed-in and Premium users.** YouTube's `yt-lockup-view-model` hosts strip foreign attributes when they re-render. The processor watches its own attributes and restores them before paint (LLD §8.4.1). Personalised feeds surface many channels the seed map doesn't know. Balanced still shows genuinely unclassifiable cards (PRD §8.3), so for the tightest feed switch the mode to **Strict** in Settings, or add the channel to **Always hide** in Settings → Channels.
* **Live smoke test.** It needs Chrome DevTools remote debugging. Managed Chrome installs that disallow it close the connection after the first page, and the harness says so. Run it in CI or on an unmanaged machine.
* **Selectors.** YouTube markup changes. Refresh the fixtures every 2 weeks (§10.7) and bump `SELECTOR_MAP_VERSION`. Degraded mode means a broken surface is released untouched rather than mis-filtered.
