# Chrome Web Store assets

Generated images for the store listing. They are **not** part of the extension package (`dist/`). See [`docs/CHROME_WEB_STORE.md`](../docs/CHROME_WEB_STORE.md) §4.

| File | CWS slot | Size |
|---|---|---|
| `store-icon-128.png` | Store icon | 128×128 (96×96 art and 16 px padding) |
| `screenshot-1-welcome-1280x800.png` | Screenshot | 1280×800 |
| `screenshot-2-modes-1280x800.png` | Screenshot | 1280×800 |
| `screenshot-3-review-1280x800.png` | Screenshot | 1280×800 |
| `screenshot-4-ready-dark-1280x800.png` | Screenshot | 1280×800 |
| `promo-small-440x280.png` | Small promo tile | 440×280 |
| `promo-marquee-1400x560.png` | Marquee promo tile | 1400×560 |
| `listing-description.txt` | Store listing → Description | text, about 3,200 characters |

**Regenerate:**

* `npm run icons` builds the store icon and the toolbar icons.
* `node scripts/store-assets.mjs` builds the promo tiles from `src/promo.html`. Edit `NAME`/`SUFFIX` there if the name changes.

**Screenshots:**

* The current screenshots show onboarding under the final name, Studywise.
* Add one or two real YouTube Home before/after shots from a clean profile.
