// Zero-dependency PNG icon generator: a neutral "focus ring" mark (not the
// YouTube logo, PRD R-08). Writes static/icons/icon{16,32,48,128}.png.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'static/icons');
mkdirSync(out, { recursive: true });

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y, size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Rounded-square red tile (#cc0000, YouTube-adjacent but not the YouTube logo:
// no play triangle, R-08), white focus ring, white centre dot; 4x supersampled.
const BG = [204, 0, 0];
function sample(px, py, s) {
  const c = s / 2;
  const rr = s * 0.22; // tile corner radius
  const dx = Math.max(Math.abs(px - c) - (c - rr), 0);
  const dy = Math.max(Math.abs(py - c) - (c - rr), 0);
  if (dx * dx + dy * dy > rr * rr) return null;
  const d = Math.hypot(px - c, py - c);
  const ringR = s * 0.3, ringW = Math.max(s * 0.085, 1.4), dotR = s * 0.1;
  if (Math.abs(d - ringR) <= ringW / 2 || d <= dotR) return [255, 255, 255];
  return BG;
}
function pixel(x, y, s) {
  let r = 0, g = 0, b = 0, a = 0;
  const N = 4;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const c = sample(x + (i + 0.5) / N, y + (j + 0.5) / N, s);
    if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
  }
  if (a === 0) return [0, 0, 0, 0];
  return [Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round((a / (N * N)) * 255)];
}

for (const s of [16, 32, 48, 128]) writeFileSync(join(out, `icon${s}.png`), png(s, pixel));
console.log('icons written to static/icons');

// Chrome Web Store listing icon: 128x128 canvas, 96x96 artwork, 16px transparent
// padding (CWS image guidelines). Not shipped in the extension package.
const storeDir = join(out, '..', '..', 'store-assets');
mkdirSync(storeDir, { recursive: true });
const PAD = 16, ART = 96;
const padded = (x, y) => {
  const ax = x - PAD, ay = y - PAD;
  return ax < 0 || ay < 0 || ax >= ART || ay >= ART ? [0, 0, 0, 0] : pixel(ax, ay, ART);
};
writeFileSync(join(storeDir, 'store-icon-128.png'), png(128, padded));
console.log('store icon written to store-assets/store-icon-128.png');
