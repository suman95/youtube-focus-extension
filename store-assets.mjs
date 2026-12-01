// Renders Chrome Web Store promo images from store-assets/src/promo.html with the
// locally installed Chrome (headless). Output: store-assets/promo-small-440x280.png,
// store-assets/promo-marquee-1400x560.png. CHROME=/path/to/chrome to override.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const src = pathToFileURL(join(root, 'store-assets/src/promo.html')).href;
const profile = mkdtempSync(join(tmpdir(), 'ytf-store-'));
const jobs = [
  ['small', 440, 280, 'promo-small-440x280.png'],
  ['marquee', 1400, 560, 'promo-marquee-1400x560.png'],
];
try {
  for (const [variant, w, h, file] of jobs) {
    const out = join(root, 'store-assets', file);
    execFileSync(chrome, [
      '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
      `--window-size=${w},${h}`, '--force-device-scale-factor=1', '--virtual-time-budget=2000',
      `--screenshot=${out}`, `${src}#${variant}`,
    ], { stdio: 'ignore' });
    console.log(out);
  }
} finally {
  rmSync(profile, { recursive: true, force: true });
}
