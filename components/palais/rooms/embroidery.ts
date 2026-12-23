import * as THREE from 'three';
import type { DragonArt } from '../dragon';

/**
 * Drawings turned into thread, for the clothes of whoever comes before the
 * giant: how high it stands, which way it runs, and what it is made of. A round
 * dragon between the shoulders, and the clouds along the edge of the cloak.
 */

/** Metres: the round piece of satin the dragon is sewn on, and the band of clouds: how far one is from the next, how wide it is. */
export const SEWN = { disc: 0.34, step: 0.075, band: 0.024 } as const;

type Layer = { heights: Float32Array; matter: Float32Array };

/** A piece of a drawing, in shades of grey 0..1. */
function grey(from: HTMLCanvasElement, [x, y, w, h]: readonly [number, number, number, number], to: number) {
  const el = document.createElement('canvas');
  el.width = el.height = to;
  const c = el.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(from, x, y, w, h, 0, 0, to, to);
  const { data } = c.getImageData(0, 0, to, to);
  return Float32Array.from({ length: to * to }, (_, i) => data[i * 4]! / 255);
}

/** Averages over a square, twice: close to a soft lens. */
function blurred(v: Float32Array, w: number, h: number, r: number, wrap: boolean) {
  let a = v;
  const n = 2 * r + 1;
  for (let k = 0; k < 2; k++)
    for (const [len, lines, step, jump] of [[w, h, 1, w], [h, w, w, 1]] as const) {
      const out = new Float32Array(a.length);
      const at = (i: number) => (wrap && step === 1 ? (i + len) % len : Math.min(len - 1, Math.max(0, i)));
      for (let l = 0; l < lines; l++) {
        const o = l * jump;
        let s = 0;
        for (let i = -r; i <= r; i++) s += a[o + at(i) * step]!;
        for (let i = 0; i < len; i++) {
          out[o + i * step] = s / n;
          s += a[o + at(i + r + 1) * step]! - a[o + at(i - r) * step]!;
        }
      }
      a = out;
    }
  return a;
}

/** Height, the way of the thread (twice its angle, as a cosine and a sine: it has no front and no back), what it is. */
function woven({ heights, matter }: Layer, w: number, h: number, { soft, wrap = false }: { soft: number; wrap?: boolean }) {
  const wide = blurred(heights, w, h, soft, wrap);
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const [l, r] = wrap ? [y * w + ((x + w - 1) % w), y * w + ((x + 1) % w)] : [i - (x ? 1 : 0), i + (x < w - 1 ? 1 : 0)];
      const dx = wide[r]! - wide[l]!;
      const dy = wide[Math.min(h - 1, y + 1) * w + x]! - wide[Math.max(0, y - 1) * w + x]!;
      const m = dx * dx + dy * dy;
      // Along the edges of what it draws
      const [c2, s2] = m > 1e-9 ? [(dy * dy - dx * dx) / m, (-2 * dx * dy) / m] : [1, 0];
      // (the first row of a texture is at its foot)
      out.set([255 * heights[i]!, 127.5 + 127 * c2, 127.5 - 127 * s2, 255 * matter[i]!], ((h - 1 - y) * w + x) * 4);
    }
  return out;
}

function texture(data: Uint8Array, w: number, h: number, wrap: boolean) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * The round piece on their back (tools/palais/throne/sewn.py): how high its
 * thread is, then what it is (0 bare satin, half blue silk, 1 silver), side by
 * side; and, in the corner, how far along the dragon each point is (0 its tail,
 * 1 its head and the pearl it is after).
 */
export function roundel({ sewn: from }: DragonArt, size: number) {
  const n = from.height;
  const layer = { heights: grey(from, [0, 0, n, n], size), matter: grey(from, [n, 0, n, n], size) };
  const place = grey(from, [2 * n, 0, n / 4, n / 4], n / 4);
  const along = new Uint8Array(place.length * 4);
  for (let y = 0; y < n / 4; y++) for (let x = 0; x < n / 4; x++) along.fill(255 * place[(n / 4 - 1 - y) * (n / 4) + x]!, (y * (n / 4) + x) * 4, (y * (n / 4) + x) * 4 + 4);
  return { sewn: texture(woven(layer, size, size, { soft: 2 }), size, size, false), runs: texture(along, n / 4, n / 4, false) };
}

/** A running row of clouds, one looking left, the next one right, `w` texels for two of them. */
export function clouded(art: DragonArt, w: number) {
  const h = Math.round((w * SEWN.band) / (SEWN.step * 2));
  const el = document.createElement('canvas');
  [el.width, el.height] = [w, h];
  const c = el.getContext('2d', { willReadFrequently: true })!;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#fff';
  for (const k of [-1, 0, 1, 2]) {
    c.setTransform(1, 0, 0, 1, (k + 0.5) * (w / 2), h / 2);
    c.rotate(k % 2 ? Math.PI / 2 : -Math.PI / 2);
    c.drawImage(art.curl, -h * 0.52, -h * 0.5, h * 1.04, h * 0.87);
    // The breath that ties it to the next
    c.setTransform(1, 0, 0, 1, (k + 0.5) * (w / 2), h / 2);
    c.lineWidth = h * 0.085;
    c.lineCap = 'round';
    const d = k % 2 ? -1 : 1;
    for (const y of [-0.24, 0.1]) {
      c.beginPath();
      c.moveTo(w * 0.1, y * d * h);
      c.bezierCurveTo(w * 0.17, (y - 0.26) * d * h, w * 0.24, (y + 0.36) * d * h, w * 0.36, (y + 0.06) * d * h);
      c.stroke();
    }
  }
  const { data } = c.getImageData(0, 0, w, h);
  const heights = Float32Array.from({ length: w * h }, (_, i) => data[i * 4]! / 255);
  return texture(woven({ heights, matter: heights.map((v) => (v > 0.1 ? 1 : 0)) }, w, h, { soft: 2, wrap: true }), w, h, true);
}
