import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { flipped, loadSculpted } from './sculpted';

/**
 * SPIKE — an imperial dragon (five claws), grown along any curve, tail first.
 * Its head, legs, crest and tail were sculpted in Blender; the body is drawn
 * here, along the curve. One sculpture for everything: coiled around the
 * columns, perched on the throne, carved in stone and gold, sewn in silk.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A tube whose thickness changes along its length: horns, whiskers, limbs, claws. */
export function taper(points: THREE.Vector3[], radius: (t: number) => number, nu = 12, nv = 7, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(nu, false);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const d = V();
  for (let i = 0; i <= nu; i++) {
    const p = curve.getPointAt(i / nu);
    const r = Math.max(0.0001, radius(i / nu));
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * Math.PI * 2;
      d.copy(frames.normals[i]!).multiplyScalar(Math.cos(a) * r).addScaledVector(frames.binormals[i]!, Math.sin(a) * r * flat);
      pos.push(p.x + d.x, p.y + d.y, p.z + d.z);
      uv.push(j / nv, i / nu);
      if (i < nu && j < nv) {
        const q = i * (nv + 1) + j;
        idx.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The parts sculpted in Blender, full size: geometry around its own origin, and the pictures that carry the detail. */
export type DragonKit = {
  head: THREE.BufferGeometry;
  /** Reaching out along +x, then the same for the other side. */
  legs: [THREE.BufferGeometry, THREE.BufferGeometry];
  tail: THREE.BufferGeometry;
  fin: THREE.BufferGeometry;
  /** Heights of the skin: `u` goes around from the belly, one tile is π radii long. */
  skin: HTMLCanvasElement;
  /** Gold, ivory, amber: everything but the body, which wears the skin. */
  material: THREE.Material;
};

async function drawing(url: string) {
  const image = await new THREE.ImageLoader().loadAsync(url);
  const el = document.createElement('canvas');
  el.width = image.width;
  el.height = image.height;
  el.getContext('2d')!.drawImage(image, 0, 0);
  return el;
}

export async function loadDragon(base: string, high: boolean): Promise<DragonKit> {
  const [{ part, material }, skin] = await Promise.all([
    loadSculpted(base, 'dragon', !high, high ? 'dragon' : 'dragon-low'),
    drawing(`${base}dragon-skin.webp`)
  ]);
  const leg = part('leg');
  return { head: part('head'), legs: [leg, flipped(leg)], tail: part('tail'), fin: part('fin'), skin, material };
}

export type DragonOptions = {
  radius: number;
  /** Direction of the spine crest at a point of the curve. */
  up: (p: THREE.Vector3, tangent: THREE.Vector3, t: number) => THREE.Vector3;
  /** Where the four legs start (0 tail, 1 head) and on which side. */
  legs?: [number, 1 | -1][];
  /** 1: legs reach sideways, clutching. 0: they reach under the belly. */
  splay?: number;
  /** 1 is full detail. */
  detail?: number;
  headScale?: number;
  legScale?: number;
};

export const girth = (t: number) => {
  const s = THREE.MathUtils.smoothstep;
  return 0.1 + 0.9 * s(t, 0, 0.42) - 0.34 * s(t, 0.74, 0.97);
};

/** `scales`: the body, to be given its skin. `rest`: head, legs, crest and tail, which share the pictures of the kit. */
export function dragon(kit: DragonKit, points: THREE.Vector3[], o: DragonOptions) {
  const q = o.detail ?? 1;
  const R = o.radius;
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const len = curve.getLength();
  const nu = Math.round(Math.min(340, (len / R) * 3.2) * q);
  const nv = Math.max(10, Math.round(22 * q));
  const legs = o.legs ?? [[0.4, 1], [0.44, -1], [0.72, 1], [0.76, -1]];
  const frame = (t: number) => {
    const p = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    const U = o.up(p, T, t).clone();
    U.addScaledVector(T, -U.dot(T)).normalize();
    return { p, T, U, S: V().crossVectors(U, T).normalize() };
  };
  type Frame = ReturnType<typeof frame>;
  const at = (f: Frame, p: THREE.Vector3, s: number, turn = 0) =>
    new THREE.Matrix4().makeBasis(f.S, f.U, f.T).multiply(new THREE.Matrix4().makeRotationZ(turn)).scale(V(s, s, s)).setPosition(p);

  // Body, thicker where the legs are attached
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let along = 0;
  for (let i = 0; i <= nu; i++) {
    const t = i / nu;
    const f = frame(t);
    let r = R * girth(t);
    for (const [k] of legs) r *= 1 + 0.13 * Math.exp(-Math.pow(((t - k) * len) / (R * 1.3), 2));
    if (i) along += len / nu / (Math.PI * R * Math.max(0.3, girth(t)));
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * Math.PI * 2 - Math.PI / 2;
      const y = Math.sin(a);
      const c = Math.cos(a) * r;
      const u = (y < 0 ? y * 0.86 : y * 1.12) * r;
      pos.push(f.p.x + f.S.x * c + f.U.x * u, f.p.y + f.S.y * c + f.U.y * u, f.p.z + f.S.z * c + f.U.z * u);
      uv.push(j / nv, along);
      if (i < nu && j < nv) {
        const k = i * (nv + 1) + j;
        idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1);
      }
    }
  }
  const scales = new THREE.BufferGeometry();
  scales.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  scales.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  scales.setIndex(idx);
  scales.computeVertexNormals();

  const rest: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Matrix4) => rest.push(g.clone().applyMatrix4(m));
  // Crest: a row of flames, each overlapping the next
  for (let s = R * 0.9; s < len * 0.96; ) {
    const t = s / len;
    const f = frame(t);
    const r = R * girth(t);
    add(kit.fin, at(f, f.p.clone().addScaledVector(f.U, r * 1.06), r * 0.95));
    s += r * 0.66;
  }
  const splay = o.splay ?? 0.9;
  const tilt = Math.atan2(1.05 - splay, splay);
  for (const [t, side] of legs) {
    const f = frame(t);
    const out = f.S.clone().multiplyScalar(side * Math.cos(tilt)).addScaledVector(f.U, -Math.sin(tilt));
    add(kit.legs[side === 1 ? 0 : 1], at(f, f.p.clone().addScaledVector(out, R * 0.42), R * 0.92 * (o.legScale ?? 1), -side * tilt));
  }
  const tail = frame(0);
  add(kit.tail, at(tail, tail.p, R * 0.72));
  const f = frame(1);
  add(kit.head, at(f, f.p.clone().addScaledVector(f.T, R * 0.4), R * (o.headScale ?? 1.12)));
  return { scales, rest: mergeGeometries(rest) };
}

// ── The same in low relief, to be carved and sewn ──────────────────────────

/**
 * Pictures of heights, white on transparent: rising through a tall panel, curled in a medallion, and the clouds around.
 * `sewn` is another one, for the back of a cloak: see rooms/embroidery.ts. `slab` faces whoever climbs to the giant:
 * already carved, and lit (red the moon, green the open sky, blue the gold above it; square roots).
 */
export type DragonArt = Record<'tall' | 'round' | 'clouds' | 'cloud' | 'curl' | 'sewn' | 'slab', HTMLCanvasElement>;

export async function dragonArt(base: string): Promise<DragonArt> {
  const load = (name: string) => drawing(`${base}${name}.webp`);
  const [tall, round, clouds, cloud, curl, sewn, slab] = await Promise.all([
    load('dragon-tall'), load('dragon-round'), load('clouds'), load('cloud'), load('curl'), load('dragon-sewn'), load('dragon-slab')
  ]);
  return { tall, round, clouds, cloud, curl, sewn, slab };
}
