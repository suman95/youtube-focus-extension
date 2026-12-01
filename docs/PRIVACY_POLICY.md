<!--
  DRAFT privacy policy for the Chrome Web Store listing (see docs/CHROME_WEB_STORE.md §6).
  Replace every remaining [PLACEHOLDER], have it reviewed (PRD §11.4), then host it at a public HTTPS URL.
  Keep it in sync with the code: if DIAG_ENDPOINT is ever set, rewrite the "Optional diagnostics" section.
-->

# Studywise for YouTube Privacy Policy

**Effective date:** [2026-11-30]

Studywise ("the extension") is a Chrome extension that hides YouTube Shorts and off-topic recommendations so you can study or research without distractions. It is built to work entirely on your device.

## Summary

* We **do not collect, transmit, sell or share** any personal data.
* The extension has **no servers, no accounts, no analytics and no advertising**.
* Everything the extension needs is stored **locally in your browser**. You can delete it at any time.

## What the extension reads, and why

To decide what to hide, the extension's content script runs only on `https://www.youtube.com/*`. It reads the **video title, channel name and channel identifier** that YouTube already displays on each recommendation card. This information:

* is processed **in memory, on your device**, by a built-in classifier,
* is **never stored** (apart from the channel lists described below, and only when you choose to add a channel), and
* is **never sent** to us or to anyone else.

The extension does not read your watch history, search queries, comments, account details, cookies or any page other than www.youtube.com.

## What the extension stores on your device

| Data | Where | Purpose | How to delete |
|---|---|---|---|
| Your settings: mode, category choices, pause/session state, onboarding status | `chrome.storage.local` | Remember your preferences | Settings → Modes → "Reset to defaults", or uninstall |
| Channels you choose to "Always show" or "Always hide" (channel name and ID or handle) | `chrome.storage.local` | Apply your channel rules | Settings → Channels, or uninstall |
| Daily counters: numbers only, such as "cards hidden" and "Shorts blocked", kept for 30 days | `chrome.storage.local` | Show you local statistics | Settings → Privacy → Clear local data, or uninstall |
| Videos you chose to "Show anyway" this session (video IDs) | `chrome.storage.session` (memory only) | Keep a revealed video visible until the browser closes | Cleared automatically when the browser session ends, or Settings → Privacy → Clear local data |

This data stays in your browser profile. If you have Chrome Sync enabled, note that the extension uses *local* storage, not *sync* storage, so these settings are **not** synced to your Google account by the extension.

## Optional diagnostics

The settings page has an opt-in "Share anonymous usage statistics" option, **off by default**. **In this version, no diagnostics endpoint is configured and nothing is ever transmitted**, even if you turn it on. Events are only queued locally. You can view or clear them under Settings → Privacy.

<!-- If a future version enables transmission, replace the paragraph above with: what is sent (allowlisted event names + bucketed counts, a random install ID, no URLs/titles/channel names), where, retention period, and how to opt out. Update the CWS data-usage disclosures at the same time. -->

## Network requests

The extension makes **no network requests** of its own. It contains no remote code. All of its code ships inside the package reviewed by the Chrome Web Store. The only external link is "Report a problem", which opens [SUPPORT URL] in a normal browser tab when you click it.

## Permissions

* **storage:** saves your settings locally (see above).
* **alarms:** ends a pause or timed session at the right time.
* **Access to www.youtube.com:** needed to hide Shorts and off-topic recommendations on YouTube pages.

## Children

The extension doesn't knowingly collect any information from anyone, including children under 13, because it doesn't collect information at all.

## Limited Use

The use of information received from Chrome APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Changes to this policy

If this policy changes, for example because an optional feature starts sending data, we will update this page and the effective date, and describe the change in the extension's release notes before it takes effect. Any such feature will remain opt-in.

## Contact

Questions or requests: [sumansahu95@gmail.com] 

---

*Studywise is not affiliated with, endorsed by, or sponsored by YouTube or Google LLC. YouTube is a trademark of Google LLC.*
