// Build: bundle every entry with esbuild, copy static/, stamp manifest version.
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const watch = process.argv.includes('--watch');
const debug = watch || process.env.YTF_DEBUG === '1';
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

if (!existsSync(join(root, 'static/icons/icon128.png'))) {
  execFileSync(process.execPath, [join(root, 'scripts/gen-icons.mjs')], { stdio: 'inherit' });
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

function copyStatic() {
  cpSync(join(root, 'static'), dist, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(root, 'static/manifest.json'), 'utf8'));
  manifest.version = pkg.version;
  writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

const common = {
  bundle: true,
  target: 'chrome116',
  minify: !debug,
  sourcemap: debug ? 'inline' : false,
  legalComments: 'none',
  define: { DEBUG: String(debug) },
  logLevel: 'info',
};

const configs = [
  { entryPoints: { content: 'src/content/index.ts' }, format: 'iife' },
  { entryPoints: { 'service-worker': 'src/background/service-worker.ts' }, format: 'esm' },
  { entryPoints: { popup: 'src/ui/popup.ts', options: 'src/ui/options.ts', onboarding: 'src/ui/onboarding.ts' }, format: 'iife' },
].map((c) => ({ ...common, ...c, absWorkingDir: root, outdir: dist }));

copyStatic();
if (watch) {
  for (const c of configs) await (await context(c)).watch();
  console.log('watching… (static/ is copied at start only)');
} else {
  await Promise.all(configs.map((c) => build(c)));
  const size = dirSize(dist);
  console.log(`dist/ built: ${(size / 1024).toFixed(1)} KB (budget 2048 KB)`);
  if (size > 2 * 1024 * 1024) {
    console.error('Package exceeds 2 MB budget');
    process.exit(1);
  }
}

function dirSize(p) {
  const st = statSync(p);
  if (!st.isDirectory()) return st.size;
  return readdirSync(p).reduce((n, f) => n + dirSize(join(p, f)), 0);
}
