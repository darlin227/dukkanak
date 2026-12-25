/**
 * On-device visual matching (no server, no paid AI).
 *
 * HONEST LIMITS: this is a classic image-descriptor approach (colour layout + coarse
 * brightness layout), NOT a neural network. It works best when the new photo is taken with a
 * similar framing as the saved product photo, and for products whose packaging colours differ.
 * It can confuse products with similar packaging. That is why the UI only ever shows a short list
 * of "possible matches" and the owner must confirm; nothing is recorded automatically.
 *
 * The pure functions below work on raw RGBA pixels so they can be unit-tested without a browser.
 */

export const DESC_SIZE = 32; // image is resized to 32x32 before measuring

/** [colour layout: 4x4 cells x 3 channels = 48] + [hue histogram 12] + [brightness layout 8x8 = 64] */
export type Descriptor = number[];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

/** rgba: Uint8ClampedArray/Uint8Array of DESC_SIZE*DESC_SIZE*4 values. */
export function describePixels(rgba: ArrayLike<number>): Descriptor {
  const N = DESC_SIZE;
  // 1) colour layout: average RGB in a 4x4 grid (centre cells count the same; framing is user-controlled)
  const cells = 4, cs = N / cells;
  const layout = new Array(cells * cells * 3).fill(0);
  const counts = new Array(cells * cells).fill(0);
  // 2) hue histogram of reasonably saturated, not-too-dark pixels (12 bins)
  const hue = new Array(12).fill(0);
  let hueTotal = 0;
  // 3) brightness layout 8x8
  const g = 8, gs = N / g;
  const gray = new Array(g * g).fill(0);
  const gcount = new Array(g * g).fill(0);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const r = rgba[i], gg = rgba[i + 1], b = rgba[i + 2];
      const c = Math.floor(y / cs) * cells + Math.floor(x / cs);
      layout[c * 3] += r / 255; layout[c * 3 + 1] += gg / 255; layout[c * 3 + 2] += b / 255;
      counts[c]++;
      const [h, s, v] = rgbToHsv(r, gg, b);
      if (s > 0.2 && v > 0.15) {
        hue[Math.min(11, Math.floor(h / 30))] += 1;
        hueTotal++;
      }
      const gi = Math.floor(y / gs) * g + Math.floor(x / gs);
      gray[gi] += (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
      gcount[gi]++;
    }
  }
  for (let c = 0; c < cells * cells; c++) for (let k = 0; k < 3; k++) layout[c * 3 + k] = clamp01(layout[c * 3 + k] / counts[c]);
  for (let k = 0; k < 12; k++) hue[k] = hueTotal > 0 ? hue[k] / hueTotal : 0;
  // normalise brightness layout: subtract mean so overall exposure matters less
  const gAvg = gray.map((v, i) => v / gcount[i]);
  const mean = gAvg.reduce((a, b) => a + b, 0) / gAvg.length;
  const gNorm = gAvg.map((v) => v - mean);
  return [...layout, ...hue, ...gNorm];
}

const L = 48, H = 12;

/** Lower = more similar. Weighted blend of the three parts. */
export function distance(a: Descriptor, b: Descriptor): number {
  const rms = (from: number, to: number) => {
    let s = 0;
    for (let i = from; i < to; i++) s += (a[i] - b[i]) ** 2;
    return Math.sqrt(s / (to - from));
  };
  let hueDiff = 0;
  for (let i = L; i < L + H; i++) hueDiff += Math.abs(a[i] - b[i]);
  hueDiff /= 2; // 0..1
  return 0.5 * rms(0, L) + 0.3 * hueDiff + 0.4 * rms(L + H, a.length);
}

export interface MatchCandidate {
  productId: string;
  distance: number;
}

/**
 * Rank products by visual similarity. Returns at most `limit` candidates.
 * A candidate is only "close" when its distance is under `maxDistance`; if nothing is close the
 * UI says so and sends the owner to manual search instead of pretending to know.
 */
export function rankMatches(
  query: Descriptor,
  known: { productId: string; descriptor: Descriptor }[],
  limit = 4,
  maxDistance = 0.32
): MatchCandidate[] {
  return known
    .map((k) => ({ productId: k.productId, distance: distance(query, k.descriptor) }))
    .sort((x, y) => x.distance - y.distance)
    .filter((m) => m.distance <= maxDistance)
    .slice(0, limit);
}

// ----------------------------------------------------------------- browser-only helpers

/** Decode an image Blob and measure it. Browser only. */
export async function describeBlob(blob: Blob): Promise<Descriptor> {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = DESC_SIZE;
  canvas.height = DESC_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  // centre-crop to a square so different aspect ratios are comparable
  const side = Math.min(bmp.width, bmp.height);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, DESC_SIZE, DESC_SIZE);
  bmp.close?.();
  return describePixels(ctx.getImageData(0, 0, DESC_SIZE, DESC_SIZE).data);
}
