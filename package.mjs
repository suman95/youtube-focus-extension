// Zip dist/ for Chrome Web Store upload using the system `zip` (macOS/Linux).
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const zip = join(root, `studywise-${version}.zip`);
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: join(root, 'dist'), stdio: 'inherit' });
console.log(`${zip} (${(statSync(zip).size / 1024).toFixed(1)} KB)`);
