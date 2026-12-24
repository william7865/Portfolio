import * as THREE from 'three';
import { random } from './build';

/**
 * Hair, from locks drawn as lines: each opens into a few strands that part and
 * meet again at their tip, thin ribbons which always turn to the camera. What
 * shines on them runs along them, as on real hair.
 */

export type Locks = {
  /** Metres, one point after the other, and how many each lock has. */
  points: Float32Array;
  counts: ArrayLike<number>;
  /** How thick a lock is, in metres. */
  radii: ArrayLike<number>;
  /** 0..255, `sees` values a point: what it sees of what lights it. */
  light?: ArrayLike<number>;
  sees?: number;
};

/**
 * @param each strands to a lock
 * @param fine half the width of a strand, in metres
 */
export function strands({ points, counts, radii, light, sees = 4 }: Locks, each: number, fine: number) {
  const rnd = random(23);
  const total = Array.from(counts).reduce((a, c) => a + c, 0) * each * 2;
  const pos = new Float32Array(total * 3);
  const way = new Float32Array(total * 3);
  const own = new Float32Array(total * 4);
  const lit = new Uint8Array(total * 4).fill(255);
  const idx: number[] = [];
  const [p, q, a, b, t, u, w] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  let v = 0;
  let from = 0;
  for (let l = 0; l < counts.length; l++) {
    const c = counts[l]!;
    const r = radii[l]!;
    const at = (i: number, out: THREE.Vector3) => out.fromArray(points, (from + THREE.MathUtils.clamp(i, 0, c - 1)) * 3);
    const line = Array.from({ length: c }, (_, i) => at(i, new THREE.Vector3()));
    const along = line.map((_, i) => at(i + 1, p).clone().sub(at(i - 1, q)).normalize());
    for (let k = 0; k < each; k++) {
      // Where it lies in the lock; the first one is its heart
      const [angle, far, seed, bend] = [rnd() * 6.283, k ? Math.sqrt(rnd()) : 0, rnd(), (rnd() - 0.5) * 1.6];
      const base = v;
      // Not all of them go as far as the tip
      const reach = 1 - 0.22 * rnd() * (k ? 1 : 0);
      const path = line.map((_, i) => {
        const s = (i / (c - 1)) * (c - 1) * reach;
        const j = Math.min(c - 2, Math.floor(s));
        w.copy(line[j]!).lerp(line[j + 1]!, s - j);
        t.copy(along[j]!).lerp(along[j + 1]!, s - j).normalize();
        a.set(0.3, 0.1, 1).cross(t).normalize();
        b.crossVectors(t, a);
        const f = i / (c - 1);
        // Together at the root, apart along the way, together again at the tip
        const open = r * far * (0.45 + 0.9 * Math.sin(Math.PI * Math.min(1, f * 1.15)) ** 0.8) * (1 - 0.45 * f);
        const turn = angle + bend * f * 2 + 0.5 * Math.sin(f * 5 + seed * 20);
        return w.clone().addScaledVector(a, Math.cos(turn) * open).addScaledVector(b, Math.sin(turn) * open);
      });
      for (let i = 0; i < c; i++) {
        const f = i / (c - 1);
        u.copy(path[Math.min(c - 1, i + 1)]!).sub(path[Math.max(0, i - 1)]!).normalize();
        const half = fine * (0.75 + 0.5 * seed) * (1 - 0.8 * f * f * f);
        for (const side of [-1, 1]) {
          path[i]!.toArray(pos, v * 3);
          u.toArray(way, v * 3);
          own.set([side, half, f, seed], v * 4);
          if (light) for (let m = 0; m < 4; m++) lit[v * 4 + m] = light[(from + Math.round(f * reach * (c - 1))) * sees + m]!;
          v++;
        }
        if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2);
      }
    }
    from += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aWay', new THREE.BufferAttribute(way, 3));
  g.setAttribute('aOwn', new THREE.BufferAttribute(own, 4));
  g.setAttribute('aLit', new THREE.BufferAttribute(lit, 4, true));
  g.setIndex(idx);
  return g;
}

/** Locks that know more: the way their hair looks at each point, and for each line its sort, its lock, where it is across it and how white the lightning turns it. */
export type Tress = Omit<Locks, 'light' | 'sees'> & {
  /** 0..255, four values a point. */
  light: ArrayLike<number>;
  /** -127..127, three values a point. */
  looks: ArrayLike<number>;
  /** 0..255, four values a line. */
  sorts: ArrayLike<number>;
};
/** What a lock is made of: strands to a line, parts to a strand, half a strand's width in metres, how close they are at the root and at the tip, how freely they swing, how much they shine. */
type Sort = { each: number; parts: number; fine: number; root: number; tip: number; free: number; shine: number };
export const SORTS: Record<'combed' | 'knotted' | 'mane' | 'crest' | 'loose' | 'fuzz' | 'beard' | 'brow' | 'silk', Sort> = {
  combed: { each: 5, parts: 6, fine: 0.0007, root: 0.9, tip: 0.9, free: 0, shine: 1 },
  knotted: { each: 4, parts: 14, fine: 0.0008, root: 0.9, tip: 0.6, free: 0, shine: 0.55 },
  mane: { each: 6, parts: 12, fine: 0.0008, root: 0.8, tip: 0.16, free: 3.8, shine: 1 },
  crest: { each: 4, parts: 8, fine: 0.0009, root: 0.8, tip: 0.3, free: 10, shine: 0.8 },
  loose: { each: 5, parts: 9, fine: 0.0004, root: 0.5, tip: 0.2, free: 5, shine: 0.4 },
  fuzz: { each: 1, parts: 4, fine: 0.0003, root: 1, tip: 1, free: 3.8, shine: 0.8 },
  beard: { each: 3, parts: 3, fine: 0.0006, root: 1, tip: 0.3, free: 0, shine: 0.35 },
  brow: { each: 1, parts: 2, fine: 0.0005, root: 1, tip: 1, free: 0, shine: 0.2 },
  silk: { each: 1, parts: 24, fine: 0, root: 1, tip: 1, free: 3.8, shine: 1 }
};
const LIST = Object.values(SORTS);
/** The same, for the shader. */
export const SORTED = Object.keys(SORTS).map((k, i) => `const float ${k.toUpperCase()} = ${i}.0;`).join(' ') + (['free', 'shine'] as const).map((k) => ` const float ${k.toUpperCase()}[${LIST.length}] = float[${LIST.length}](${LIST.map((x) => x[k].toFixed(2)).join(', ')});`).join('');

/**
 * The same ribbons, for locks one can follow from root to tip: strands lie side by side as a comb left them and
 * close like a wet brush. They are drawn in the order of the file, what is under first.
 *
 * `aWay` where a strand goes, `aLook` the way it looks, `aOwn` its side, half its width, how far along, its number,
 * `aHold` metres of hair above it that swing with it (or, for what does not, how far below its root it is), a number for its lock, how white it turns, its sort.
 *
 * @param ring where the loose hair is held: what starts lower swings with what it lies on
 */
export function tresses({ points, counts, radii, light, looks, sorts }: Tress, high: boolean, ring: THREE.Vector3) {
  const rnd = random(23);
  const wide = high ? 1 : 1.5;
  const lines = Array.from(counts, (count, l) => {
    const sort = LIST[sorts[l * 4]! & 15]!;
    // What lies under is only there to be black
    const under = [1, 0.5, 0.7, 1][sorts[l * 4]! >> 4]!;
    return { count, sort, each: radii[l]! < 0.0012 ? Math.min(2, sort.each) : Math.max(1, Math.round(sort.each * under)), parts: Math.max(2, Math.round(sort.parts * (sort === SORTS.knotted ? 1 : under) * (high ? 1 : 0.9))), broad: under < 0.6 ? 2 : 1 };
  });
  const total = lines.reduce((n, l) => n + l.each * (l.parts + 1) * 2, 0);
  const pos = new Float32Array(total * 3);
  const own = new Float32Array(total * 4);
  const hold = new Float32Array(total * 4);
  const way = new Int8Array(total * 3);
  const look = new Int8Array(total * 3);
  const lit = new Uint8Array(total * 4);
  const idx: number[] = [];
  const [t, n, side, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [ramp, mix] = [THREE.MathUtils.smoothstep, THREE.MathUtils.lerp];
  let v = 0;
  let from = 0;
  lines.forEach(({ count, sort, each, parts, broad }, l) => {
    const r = radii[l]!;
    const at = (i: number, k: number) => points[(from + Math.min(count - 1, Math.max(0, i))) * 3 + k]!;
    // A soft line through the points of the file
    const soft = (s: number, out: THREE.Vector3) => {
      const i = Math.min(count - 2, Math.floor(s));
      const u = s - i;
      const x = [0, 1, 2].map((k) => {
        const [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
        return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
      });
      return out.fromArray(x);
    };
    // (locks side by side are nothing alike)
    const [clump, white] = [(sorts[l * 4 + 1]! * 0.618034) % 1, sorts[l * 4 + 3]! / 255];
    for (let j = 0; j < each; j++) {
      const across = each > 1 ? ((j + 0.5) / each) * 2 - 1 + ((rnd() - 0.5) * 1.2) / each : 0;
      const [seed, up, turns] = [rnd(), rnd(), rnd() * 6.283];
      const ends = sort.tip < 0.5 && sort.free > 0;
      // (no two hairs of a hairline start at the same place)
      const late = sort === SORTS.combed ? 0.14 * rnd() : 0;
      const [reach, leaves] = [ends && rnd() < 0.14 ? mix(0.7, 0.95, rnd()) : 1, ends && rnd() < 0.1 ? (rnd() < 0.5 ? -1 : 1) : 0];
      const path = Array.from({ length: parts + 1 }, (_, i) => {
        const f = i / parts;
        const s = mix(late, reach, f) * (count - 1);
        soft(s, q);
        soft(Math.min(count - 1, s + 0.05), t).sub(soft(Math.max(0, s - 0.05), side)).normalize();
        const k = Math.min(count - 2, Math.floor(s));
        for (let m = 0; m < 3; m++) n.setComponent(m, mix(looks[(from + k) * 3 + m]!, looks[(from + k + 1) * 3 + m]!, s - k));
        n.addScaledVector(t, -n.dot(t)).normalize();
        side.crossVectors(t, n);
        const open = r * mix(sort.root, 1, ramp(f, 0, 0.25)) * mix(1, sort.tip, ramp(f, 0.5, 1));
        const off = sort === SORTS.silk ? 0 : 1;
        const gone = leaves * r * 2.4 * Math.max(0, (f - 0.6) / 0.4) ** 2;
        q.addScaledVector(side, off * (across * open + gone + 0.18 * r * Math.sin(f * 9 + turns))).addScaledVector(n, off * 0.5 * (up * open + Math.abs(gone)));
        // Not all of them look the same way
        n.addScaledVector(side, off * (across * 0.35 + (seed - 0.5) * 0.8)).normalize();
        return { q: q.clone(), n: n.clone(), f, k: from + Math.round(s) };
      });
      const base = v;
      // (nothing of the second half byte: held where it starts)
      let far = sorts[l * 4]! >> 4 ? Math.max(0, path[0]!.q.distanceTo(ring) - 0.04) : 0;
      path.forEach(({ q: p, n: o, f, k }, i) => {
        t.copy(path[Math.min(parts, i + 1)]!.q).sub(path[Math.max(0, i - 1)]!.q).normalize();
        if (i && (sort !== SORTS.silk || sorts[l * 4]! >> 4)) far += p.distanceTo(path[i - 1]!.q);
        const half = sort === SORTS.silk ? r : sort.fine * wide * broad * (0.7 + 0.6 * seed) * ramp(f, -0.03, 0.14) * (sort.tip < 0.5 || each === 1 ? 1 - 0.8 * f * f * f : 1);
        for (const s of [-1, 1]) {
          p.toArray(pos, v * 3);
          own.set([s, half, f, seed], v * 4);
          hold.set([sort.free ? far : path[0]!.q.y - p.y, clump, white, sorts[l * 4]! & 15], v * 4);
          way.set([t.x * 127, t.y * 127, t.z * 127], v * 3);
          look.set([o.x * 127, o.y * 127, o.z * 127], v * 3);
          for (let m = 0; m < 4; m++) lit[v * 4 + m] = light[k * 4 + m]!;
          v++;
        }
        if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2);
      });
    }
    from += count;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aWay', new THREE.BufferAttribute(way, 3, true));
  g.setAttribute('aLook', new THREE.BufferAttribute(look, 3, true));
  g.setAttribute('aOwn', new THREE.BufferAttribute(own, 4));
  g.setAttribute('aHold', new THREE.BufferAttribute(hold, 4));
  g.setAttribute('aLit', new THREE.BufferAttribute(lit, 4, true));
  g.setIndex(idx);
  return g;
}
