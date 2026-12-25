// Pure test of the visual matcher on synthetic "product" pictures (rendered from SVG with sharp).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describePixels, rankMatches, DESC_SIZE } from '../src/lib/imageMatch';
const require = createRequire(import.meta.url);
let sharp: any;
try { sharp = require('sharp'); } catch {
  try { sharp = require('/home/claude/.npm-global/lib/node_modules/sharp'); } catch { console.log('SKIP image matching test (sharp not installed)'); process.exit(0); }
}

const svg = (body: string, bg = '#ffffff') =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="${bg}"/>${body}</svg>`);

const products: Record<string, Buffer> = {
  cola:   svg('<rect x="120" y="40" width="160" height="320" rx="30" fill="#c8102e"/><rect x="120" y="170" width="160" height="60" fill="#ffffff"/>'),
  milk:   svg('<rect x="110" y="60" width="180" height="300" fill="#ffffff" stroke="#999"/><rect x="110" y="60" width="180" height="90" fill="#1e5bb8"/>', '#e9e9e9'),
  sugar:  svg('<rect x="100" y="80" width="200" height="260" fill="#f5e6a8"/><circle cx="200" cy="210" r="50" fill="#7a4b1e"/>'),
  lemon:  svg('<rect x="100" y="60" width="200" height="280" fill="#ffd400"/><rect x="100" y="260" width="200" height="80" fill="#2e8b3a"/>'),
  tea:    svg('<rect x="90" y="60" width="220" height="280" fill="#1f1f1f"/><rect x="130" y="120" width="140" height="120" fill="#d4a017"/>'),
};

const describe = async (buf: Buffer, opts: { rotate?: number; bright?: number; blur?: number; shift?: number } = {}) => {
  let img = sharp(buf);
  if (opts.shift) img = sharp(await sharp(buf).extract({ left: opts.shift, top: opts.shift, width: 400 - opts.shift, height: 400 - opts.shift }).toBuffer());
  if (opts.rotate) img = img.rotate(opts.rotate, { background: '#ffffff' });
  if (opts.blur) img = img.blur(opts.blur);
  if (opts.bright) img = img.modulate({ brightness: opts.bright });
  const { data } = await img.resize(DESC_SIZE, DESC_SIZE, { fit: 'cover' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return describePixels(data);
};

(async () => {
  const known = await Promise.all(Object.entries(products).map(async ([k, b]) => ({ productId: k, descriptor: await describe(b) })));

  // 1) Same products photographed again with different conditions must rank themselves first.
  const variants: [string, any][] = [
    ['brighter', { bright: 1.25 }], ['darker', { bright: 0.8 }], ['slight rotation', { rotate: 6 }], ['blurred', { blur: 3 }], ['shifted framing', { shift: 25 }],
  ];
  let ok = 0, total = 0;
  for (const [name, b] of Object.entries(products)) {
    for (const [vn, opts] of variants) {
      const q = await describe(b, opts);
      const ranked = rankMatches(q, known, 3, 1);
      total++;
      if (ranked[0]?.productId === name) ok++; else console.log('  miss:', name, vn, '->', ranked[0]?.productId);
    }
  }
  console.log(`top-1 correct: ${ok}/${total}`);
  assert.ok(ok / total >= 0.9, 'top-1 accuracy on synthetic variants should be >= 90%');

  // 2) A product that is NOT registered must not be confidently matched (returns nothing or far candidates).
  const unknown = svg('<rect x="80" y="80" width="240" height="240" fill="#6a1b9a"/><circle cx="200" cy="200" r="70" fill="#00bcd4"/>');
  const q = await describe(unknown);
  const close = rankMatches(q, known, 4, 0.32);
  console.log('unregistered product close matches:', close.length);
  assert.equal(close.length, 0, 'an unrelated product should produce no close match');

  // 3) Empty inventory => no crash, no matches.
  assert.deepEqual(rankMatches(q, []), []);
  console.log('PASS image matching');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
