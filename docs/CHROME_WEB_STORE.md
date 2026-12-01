# Publishing to the Chrome Web Store

This is the runbook for taking the extension from this repo to a public Chrome Web Store (CWS) listing. It follows PRD §11.3 (distribution) and §11.4 (pre-launch review). It also gives copy you can paste straight into the CWS Developer Dashboard.

> **Not legal advice.** The naming, trademark and privacy sections reflect common CWS practice and the PRD's own risk notes (R-08). Have whoever owns legal sign-off for this product review them before the public launch (PRD §11.4).

---

## 0. TL;DR checklist

| # | Step | Where | Status |
|---|---|---|---|
| 1 | Final name chosen: **Studywise for YouTube** (store search clear) | §2 | ☑ |
| 2 | Name applied to `extName` / `brandName` / `extDescription`, UI and assets | `static/_locales/en/messages.json` | ☑ |
| 2b | Trademark and domain check for "Studywise" | §2 | ☐ |
| 3 | Host the privacy policy at a public URL | §6, [`PRIVACY_POLICY.md`](PRIVACY_POLICY.md) | ☐ |
| 4 | Set a real support / "Report a problem" URL | `REPORT_PROBLEM_URL` in `src/shared/constants.ts` | ☐ |
| 5 | Hide or remove the diagnostics toggle while `DIAG_ENDPOINT` is empty | §5.4 | ☐ |
| 6 | Bump `version` in `package.json` | §3 | ☐ |
| 7 | `npm run typecheck && npm test && npm run package` | §3 | ☐ |
| 8 | Store images regenerated with the final name | §4 | ☑ |
| 9 | Register a developer account ($5, 2-Step Verification) | §1 | ☐ |
| 10 | Upload the zip and fill in Store listing, Privacy and Distribution | §5 | ☐ |
| 11 | Publish as **Unlisted** for beta, then switch to **Public** | §7 | ☐ |

---

## 1. Developer account (one-time)

1. Sign in at <https://chrome.google.com/webstore/devconsole> with the Google account that will **own** the item.
   * Prefer a team or brand account over a personal one. Ownership can be moved to a group publisher later, but that's more work.
2. Pay the one-time **US $5** registration fee.
3. Turn on **2-Step Verification** for the account. CWS requires it before you can publish.
4. Under **Account**, set the publisher display name, contact email and (for a trader account) the physical address.
   * Verify the contact email. Without it, the item can't be published.
   * If you sell nothing, declare **non-trader** status. If an organisation distributes the extension, it may have to declare itself a trader under the EU Digital Services Act. Decide this with legal.
5. Optional: verify a website domain in Google Search Console and link it as the official site. You get a "verified" publisher badge, and support and privacy URLs on that domain look more trustworthy.

---

## 2. Name and branding (PRD R-08)

**Final name: Studywise for YouTube** (short name *Studywise*). This is already wired into `static/_locales/en/messages.json`, the popup and options titles, onboarding, the promo tiles and the zip name (`studywise-<version>.zip`).

**Why not the PRD working name:**

* **"YouTube Focus" already exists** on the Chrome Web Store. So do "Focus for YouTube™" (featured, 5.0★) and a second "Focus for YouTube".
* Names that **start with** a Google product name, or imply endorsement, are rejected by CWS review and by YouTube's brand guidelines.
* The safe pattern is **`<OwnBrand> for YouTube`**. Your own word leads, and "YouTube" is used only descriptively.

**Name check, 2026-11-30.** A Chrome Web Store search by exact title. Full table in `.agents/artifacts/name-availability-2026-11-30.md`.

| Candidate | Result |
|---|---|
| **Studywise / Studywise for YouTube** | ✅ No listing |
| Learnline, Studious, Classmode (± "for YouTube") | ✅ No listing (fallbacks) |
| YouTube Focus, Focus for YouTube | ❌ Taken |
| Study Mode for YouTube, StudyTube, FocusTube, Focused YouTube | ❌ Taken |
| Tunnel Vision, Deepwork, Focusroom, Studymark, StudyStream, Lectern | ❌ Taken |

> A store search is **not** a trademark clearance. Before going public:
> * Search **USPTO** (tmsearch.uspto.gov), **EUIPO** (TMview) and **IP India** for "Studywise" in classes 9 and 42.
> * Check the domain (`studywise.app` / `.dev` / `getstudywise.com`).
> * Check social handles.
> * Several unrelated "Studywise" study apps or tutoring businesses may exist outside the Chrome Web Store. That's usually fine for a free extension in a different class, but have legal confirm it.

**Assets and colour:**

* The icon is our own "focus ring" mark on a red tile. It contains **no play-button triangle and no YouTube logo**. Keep it that way.
* The red colour is fine. The YouTube logo and wordmark are not.
* Don't use YouTube's logo, its play-button glyph, or screenshots where YouTube branding is the main subject.
* The promo tiles render "**Studywise** for YouTube" with "for YouTube" de-emphasised.

**Where the name lives (for any future change):**

```jsonc
// static/_locales/en/messages.json
"extName":        { "message": "Studywise for YouTube" },  // ≤ 75 chars: store title, chrome://extensions, toolbar tooltip
"extShortName":   { "message": "Studywise" },              // ≤ 12 chars recommended
"extDescription": { "message": "Study & Research modes for YouTube: block Shorts and hide off-topic recommendations. Runs entirely on your device." }, // 117 chars; must be ≤ 132
"brandName":      { "message": "Studywise" }               // onboarding header
```

Plus:

* `S.appName` in `src/shared/strings.ts` (badge tooltip),
* the `<title>`/`<h1>` in `static/popup.html` and `static/options.html`,
* `NAME` in `store-assets/src/promo.html`,
* the zip prefix in `scripts/package.mjs`,
* the expected brand in `test/unit/onboarding.test.ts`.

---

## 3. Version, build and package

CWS rejects an upload whose `version` is not **strictly greater** than the last uploaded version.

```bash
# 1. bump (single source of truth: package.json → stamped into dist/manifest.json by the build)
npm version 1.0.0 --no-git-tag-version      # or edit package.json by hand

# 2. verify
npm run typecheck
npm test
npm run test:e2e        # optional; needs unmanaged Chrome with remote debugging

# 3. build + zip
npm run package         # → studywise-<version>.zip  (dist/ contents at the zip root)
```

**Before uploading, sanity-check the zip:**

```bash
unzip -l studywise-*.zip | head -30         # manifest.json must be at the ROOT, not inside dist/
unzip -p studywise-*.zip manifest.json | jq '{name, version, permissions, host_permissions}'
rg -n "eval\(|new Function|importScripts\(" dist/ || echo "no dynamic code ✓"
```

Expected: about 183 KB. The build enforces a 2 MB budget, well under CWS's limits.

**What must not be in the zip:**

* source maps that expose paths,
* `.env` files,
* test fixtures,
* `store-assets/`.

`dist/` only contains bundled JS, HTML/CSS, `_locales` and `icons`.

---

## 4. Store images

Everything is pre-generated in [`store-assets/`](../store-assets) with the red brand:

| CWS slot | Required? | Spec | File |
|---|---|---|---|
| Store icon | **Yes** | 128×128 PNG with 96×96 art and 16 px transparent padding | `store-assets/store-icon-128.png` |
| Screenshots | **Yes, 1–5** | 1280×800 (preferred) or 640×400, PNG/JPEG, no alpha | `store-assets/screenshot-{1..4}-*.png` |
| Small promo tile | **Yes** (needed to appear in most store surfaces) | 440×280 | `store-assets/promo-small-440x280.png` |
| Marquee promo tile | Optional (used if featured) | 1400×560 | `store-assets/promo-marquee-1400x560.png` |

**To regenerate:**

```bash
npm run icons                    # toolbar icons + store-assets/store-icon-128.png
node scripts/store-assets.mjs    # promo tiles (uses local headless Chrome; CHROME=… to override)
```

**Screenshot recommendations:**

* The current four show onboarding (welcome, mode choice, review, done in dark mode).
* Before launch, add **one or two real before/after shots of YouTube Home** with the extension on. Those are the most persuasive images.
  * Use a clean profile.
  * Make sure no personal history, avatars or account names are visible.
  * Crop away YouTube's logo where you can. Reviewers dislike listings dominated by another brand.
* Size them 1280×800. In Chrome DevTools, use Device toolbar → Responsive 1280×800 → "Capture screenshot".

---

## 5. Developer Dashboard: fields and copy

Open **Items → New item** and upload the zip. Then fill in each tab.

### 5.1 Store listing

**Title:** pulled from `extName`.

**Summary (≤ 132 chars):** pulled from `extDescription`.

**Description.** Paste the contents of [`store-assets/listing-description.txt`](../store-assets/listing-description.txt). That's about 3,200 of the 16,000 characters allowed: plain text with simple section dividers, no keyword stuffing, and the not-affiliated-with-YouTube line at the end.

**Other listing fields:**

* **Category:** *Productivity → Workflow & Planning* or *Education* (better than *Tools*; these are where focus extensions are found).
* **Language:** English.
* **Graphic assets:** see §4.
* **Official URL / Homepage URL:** the product site or repo page.
* **Support URL:** the page or issue tracker that `REPORT_PROBLEM_URL` points to.
* **Mature content:** No.

### 5.2 Privacy: single purpose

Paste:

```text
Studywise has a single purpose: to reduce distractions on YouTube for studying and research. It hides YouTube Shorts and hides recommended videos whose topic does not match the user's chosen focus mode (Study or Research). All of its features (modes, category settings, channel allow/deny lists, pause/session timers, and the review chip) serve that one purpose.
```

### 5.3 Privacy: permission justifications

| Permission | Justification (paste) |
|---|---|
| `storage` | Saves the user's settings on their device: chosen mode, category preferences, channel allow/hide lists and pause state. It also keeps session-only "show anyway" choices in session storage. No data leaves the device. |
| `alarms` | Ends a user-started pause or timed focus session at the right time (e.g. "pause for 15 minutes"), even after the service worker has been suspended. |
| Host permission `https://www.youtube.com/*` | The content script must run on YouTube pages to hide Shorts and to read the title and channel name of each recommended video, so it can decide locally whether to hide it. It runs on no other site. `/embed/*` is excluded. |

**Remote code:** select **"No, I am not using remote code."**

* All JavaScript is bundled in the package.
* There is no `eval`, no `new Function`, no remotely loaded scripts and no WASM.
* This matches PRD §11.3 and MV3 policy.

### 5.4 Privacy: data usage

**Data collection.** The build ships with `DIAG_ENDPOINT = ''`, so no data is ever transmitted. Tick **none** of the data categories:

* Personally identifiable info: ☐
* Health info: ☐
* Financial info: ☐
* Authentication info: ☐
* Personal communications: ☐
* Location: ☐
* Web history: ☐
* User activity: ☐
* Website content: ☐

The extension reads video titles and channel names on the page, but it processes them **only in memory, on the device**, and never stores or transmits them. Under CWS's definitions, data that's handled locally and never leaves the device isn't "collected". Say so plainly in the privacy policy.

**Certifications.** Tick all three:

* ☑ I do not sell or transfer user data to third parties, outside of the approved use cases.
* ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
* ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** required, even when nothing is collected. See §6.

> ⚠️ **Before submitting, deal with the diagnostics toggle.** Settings → Privacy shows "Share anonymous usage statistics". With no endpoint configured, it only queues events locally. A reviewer may still read it as data collection that wasn't disclosed, and users may find it misleading. For v1 either:
> * **hide the toggle** when `DIAG_ENDPOINT` is empty (recommended), or
> * keep it and add a clear note that nothing is sent in this version.
>
> If you **later** enable diagnostics with a real endpoint, update the disclosures at the same time:
> * tick *User activity*,
> * update the privacy policy,
> * keep it opt-in.
>
> The payload is already allowlisted, bucketed and anonymous (PRD §9).

### 5.5 Distribution

* **Payments:** Free.
* **Visibility:** **Unlisted** for the beta (§7), then **Public**.
* **Regions:** All regions, unless legal says otherwise.
* **Test instructions** (Account → Test instructions). Give reviewers a quick path:

  ```text
  No login is needed. After install, the onboarding tab opens. Click "Turn on Study now".
  Then open https://www.youtube.com/ and any video page:
  Shorts are hidden, and off-topic recommendations are replaced by a "N hidden · Review" chip.
  Opening https://www.youtube.com/shorts/<id> shows a "Shorts are off in Study mode" page.
  Toolbar popup → Pause → 5 min re-enables everything temporarily.
  ```

---

## 6. Privacy policy

A ready-to-host draft is in [`docs/PRIVACY_POLICY.md`](PRIVACY_POLICY.md).

1. Fill in the placeholders: product name, contact email, effective date.
2. Host it at a stable public HTTPS URL, for example:
   * GitHub Pages,
   * the product site,
   * a public Google Doc (this works, but looks less professional).
3. Paste that URL into **Privacy → Privacy policy**. Use the same URL in the Settings → About page if you add one.

---

## 7. Review and launch

1. **Submit for review.** Reviews usually take from a day to about a week. Extensions with broad host permissions or sensitive APIs take longer. This one requests a single host and two low-risk permissions, which is about the best case.
2. **Beta.** Publish as **Unlisted** first (PRD launch plan).
   * Share the link with beta users.
   * Watch the reviews tab and the support channel for a week or two.
   * Track:
     * false positives (useful videos hidden),
     * false negatives (distractions shown),
     * Shorts regressions after YouTube UI changes.
3. **Go public.** Change Visibility to **Public**. This doesn't need another review unless the package changes.
4. **Staged rollout.** For updates once you have users, use **percentage rollout** (for example 10% → 50% → 100%). If a YouTube DOM change breaks something, the blast radius stays small.

**Common rejection reasons, and how this build avoids them:**

| Rejection reason | Status |
|---|---|
| Trademark or misleading name | Fix the name (§2) ⚠️ |
| Missing or unclear privacy policy | Host §6 ⚠️ |
| Permissions not justified, or more than needed | Only `storage` + `alarms` + one host ✓ |
| Remote or obfuscated code | Bundled and readable (esbuild minify, no obfuscation) ✓ |
| Single purpose unclear | §5.2 ✓ |
| Description keyword stuffing | The description above is plain ✓ |
| Functionality not reproducible by the reviewer | Test instructions §5.5 ✓ |

If you're rejected, the email cites the policy. Fix the issue, bump the version if the package changed, and resubmit. You can also appeal through the One Stop Support form.

---

## 8. Shipping updates

1. Bump `version` in `package.json`, run `npm run package`, then **Package → Upload new package** in the dashboard and submit.
2. **Changing permissions or host permissions triggers a fuller review.** It can also disable the extension for existing users until they accept the new warning. Avoid this unless you really need it.
3. **YouTube markup changes** (PRD §10.7):
   * Refresh the fixtures every two weeks.
   * Bump `SELECTOR_MAP_VERSION`.
   * Ship selector-only fixes quickly.
   * Degraded mode (FR-21) keeps a broken surface untouched rather than filtering it wrongly, which buys time.
4. **Signing.** Upload only from CI or a clean checkout. Keep a tag per uploaded version, so any store build can be reproduced (PRD §11.3).
   * CWS signs the CRX itself. You never handle a `.pem` unless you self-host, and self-hosting is out of scope (CWS-only distribution).
   * Optional: set up a **verified upload** key under Package → *Verified CRX uploads*. CWS then only accepts packages signed with your private key, which protects you if the account is ever compromised.

---

## 9. Pre-submission checklist (copy into the release PR)

**Naming and branding**

- [x] Final name "Studywise for YouTube" in `messages.json`, UI, README and promo tiles. No leading "YouTube".
- [ ] Trademark and domain check for "Studywise" done (§2).
- [ ] `extDescription` is 132 characters or fewer.
- [x] Onboarding test expectation updated for the new brand name.

**Links**

- [ ] `REPORT_PROBLEM_URL` points to a live support page.
- [ ] Privacy policy is hosted and the URL is pasted into the dashboard.

**Privacy and code**

- [ ] Diagnostics toggle hidden (or clearly labelled) while `DIAG_ENDPOINT` is empty.
- [ ] No `eval`, `new Function` or remote script URLs: `rg -n "eval\(|new Function" dist/` is empty.

**Build and test**

- [ ] `version` bumped.
- [ ] `npm run typecheck`, `npm test` and `npm run build` are green.
- [ ] Manual smoke test on a clean profile, with the unpacked `dist/` loaded:
  - [ ] Onboarding works, both the fast path and the full path.
  - [ ] Home and the watch sidebar are filtered. The chip and review panel work.
  - [ ] A `/shorts/<id>` URL is blocked in Study mode.
  - [ ] Pause 5 min works, the badge updates, and it resumes.
  - [ ] Incognito, if enabled: settings are shared (`"incognito": "spanning"`) and nothing persists beyond them.
  - [ ] Light and dark themes look right, and keyboard-only navigation works.
- [ ] `unzip -l` shows `manifest.json` at the root of the zip.

**Store listing**

- [ ] Store icon, 1–5 screenshots and the small promo tile are uploaded.
- [ ] Single purpose, permission justifications, "no remote code" and the data-usage certifications are filled in.
- [ ] Test instructions are filled in.
- [ ] Visibility is **Unlisted** for the first submission.
