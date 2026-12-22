import * as THREE from 'three';
import { loadPack, picture } from './sculpted';

/**
 * SPIKE — reads the emperor made in Blender: his head and hands, and the whole
 * entrance (walk, turn, sitting down) with the robe simulated as real cloth.
 *
 * The cloth is stored as an average shape plus `k` ways of deforming it, and how
 * much of each at every instant. It is played on the processor, so that he
 * shares the shaders of the rest of the palace.
 */
type Meta = {
  scale: Record<string, number>;
  parts: string[];
  eyes: [[number, number, number], [number, number, number]];
  marks: { nose: number[]; lip: number[]; chin: number[]; top: number };
  handBox: number[];
  beltC: number[];
  bandLength: number;
  foot: [number, number];
  fps: number;
  frames: number;
  k: number;
  big: number;
  verts: number;
  walk: number;
  pause: number;
  sitting: number;
};

export type Actor = Awaited<ReturnType<typeof loadActor>>;

export async function loadActor(base: string) {
  const [file, skin, skinN, hands, eye] = await Promise.all([
    loadPack<Meta>(`${base}emperor.bin`),
    picture(`${base}emperor-skin.webp`, true),
    picture(`${base}emperor-skin-n.webp`),
    picture(`${base}emperor-hands.webp`, true),
    picture(`${base}emperor-eye.webp`, true)
  ]);
  const { meta, raw } = file;
  /** Metres, from the whole numbers they are stored as. */
  const metres = (name: string) => {
    const s = meta.scale[name]!;
    return Float32Array.from(raw(name), (x) => x * s);
  };
  const { k, big, verts } = meta;
  const n = verts * 3;
  const basis = new Float32Array(k * n);
  const b16 = raw('basis16');
  const b8 = raw('basis8');
  for (let i = 0; i < b16.length; i++) basis[i] = b16[i]! / 32767;
  for (let i = 0; i < b8.length; i++) basis[big * n + i] = b8[i]! / 127;
  return { meta, raw, metres, mean: metres('mean'), basis, coef: raw('coef') as Float32Array, skin, skinN, hands, eye };
}

/** The robe at any instant: points and normals of the cloth. */
export function cloth(a: Actor) {
  const { k, verts, frames, fps } = a.meta;
  const n = verts * 3;
  const pos = new Float32Array(n);
  const nor = new Float32Array(n);
  const tri = a.raw('simtri') as Uint16Array;

  const normals = () => {
    nor.fill(0);
    for (let i = 0; i < tri.length; i += 3) {
      const p = tri[i]! * 3;
      const q = tri[i + 1]! * 3;
      const r = tri[i + 2]! * 3;
      const ax = pos[q]! - pos[p]!;
      const ay = pos[q + 1]! - pos[p + 1]!;
      const az = pos[q + 2]! - pos[p + 2]!;
      const bx = pos[r]! - pos[p]!;
      const by = pos[r + 1]! - pos[p + 1]!;
      const bz = pos[r + 2]! - pos[p + 2]!;
      const x = ay * bz - az * by;
      const y = az * bx - ax * bz;
      const z = ax * by - ay * bx;
      for (const v of [p, q, r]) {
        nor[v]! += x;
        nor[v + 1]! += y;
        nor[v + 2]! += z;
      }
    }
    for (let i = 0; i < n; i += 3) {
      const l = 1 / (Math.hypot(nor[i]!, nor[i + 1]!, nor[i + 2]!) || 1);
      nor[i]! *= l;
      nor[i + 1]! *= l;
      nor[i + 2]! *= l;
    }
  };

  return {
    pos,
    nor,
    normals,
    /** `e`: seconds since he set off. */
    at(e: number) {
      const f = THREE.MathUtils.clamp(e * fps - 1, 0, frames - 1);
      const i = Math.min(frames - 2, Math.floor(f));
      const t = f - i;
      pos.set(a.mean);
      for (let c = 0; c < k; c++) {
        const w = a.coef[i * k + c]! * (1 - t) + a.coef[(i + 1) * k + c]! * t;
        if (Math.abs(w) < 1e-4) continue;
        const o = c * n;
        for (let j = 0; j < n; j++) pos[j]! += w * a.basis[o + j]!;
      }
      normals();
    }
  };
}

/** Beard, brows and hair: strands stored as lines, rounded here. `every`: keep one in so many. */
export function hairs(a: Actor, every: number) {
  const pts = a.metres('hair_co');
  const count = a.raw('hair_n');
  const radius = a.raw('hair_r');
  const kept: [number, number, number][] = [];
  let at = 0;
  count.forEach((c, i) => {
    if (i % every === 0) kept.push([at, c, radius[i]! * Math.sqrt(every)]);
    at += c;
  });
  const rings = kept.reduce((s, x) => s + x[1], 0);
  const pos = new Float32Array(rings * 9);
  const nor = new Float32Array(rings * 9);
  const idx = new Uint32Array((rings - kept.length) * 18);
  const p = new THREE.Vector3();
  const T = new THREE.Vector3();
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const point = (i: number, out: THREE.Vector3) => out.fromArray(pts, i * 3);
  let v = 0;
  let w = 0;
  for (const [first, c, r] of kept)
    for (let i = 0; i < c; i++) {
      point(first + Math.min(c - 1, i + 1), T).sub(point(first + Math.max(0, i - 1), p)).normalize();
      A.set(1, 0, 0).addScaledVector(T, -T.x).normalize();
      B.crossVectors(T, A);
      point(first + i, p);
      const s = r * (1 - 0.85 * (i / (c - 1)) ** 2);
      if (i)
        for (let j = 0; j < 3; j++) {
          const n = (j + 1) % 3;
          idx.set([v - 3 + j, v - 3 + n, v + n, v - 3 + j, v + n, v + j], w);
          w += 6;
        }
      for (let j = 0; j < 3; j++, v++) {
        const x = Math.cos(j * 2.0944);
        const y = Math.sin(j * 2.0944);
        for (let d = 0; d < 3; d++) {
          const o = A.getComponent(d) * x + B.getComponent(d) * y;
          nor[v * 3 + d] = o;
          pos[v * 3 + d] = p.getComponent(d) + o * s;
        }
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rings * 6), 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
