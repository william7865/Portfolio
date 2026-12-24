import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** SPIKE — small carpentry helpers shared by world.ts and throne.ts. */

export const mat4 = (
  x: number,
  y: number,
  z: number,
  ry = 0,
  s: number | [number, number, number] = 1,
  rx = 0,
  rz = 0
) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)
  );

export function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function instances(
  g: THREE.BufferGeometry,
  m: THREE.Material,
  at: THREE.Matrix4[],
  { cast = true, receive = true } = {}
) {
  const mesh = new THREE.InstancedMesh(g, m, at.length);
  at.forEach((x, i) => mesh.setMatrixAt(i, x));
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * One object, drawn as a single instance. Instanced and ordinary meshes need
 * two versions of the same shader, and compiling them is what a first visit
 * waits for: so everything here is instanced.
 */
export function solo<M extends THREE.Material | THREE.Material[]>(g: THREE.BufferGeometry, m: M) {
  const mesh = new THREE.InstancedMesh(g, m, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  return mesh;
}

const pixel = (r: number, g: number, b: number) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
const WHITE = pixel(255, 255, 255);
const FLAT = pixel(128, 128, 255);

/** Same reason: plain materials get blank textures, so that they share the shader of the carved ones. */
export const std = (p: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial({ map: WHITE, normalMap: FLAT, roughnessMap: WHITE, metalnessMap: WHITE, ...p });
/** Likewise for what is cut out of a picture. */
export const cutout = (p: THREE.MeshStandardMaterialParameters) =>
  std({ alphaMap: WHITE, alphaTest: 0.5, side: THREE.DoubleSide, ...p });

export const plain = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(n.attributes))
    if (!['position', 'normal', 'uv'].includes(name)) n.deleteAttribute(name);
  n.clearGroups();
  return n;
};

/** An ellipsoid, for soft shapes. */
export const egg = (rx: number, ry: number, rz: number, x: number, y: number, z: number, pitch = 0, seg = 16) =>
  new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7))
    .scale(rx, ry, rz)
    .rotateX(pitch)
    .translate(x, y, z);

export const merged = (...g: THREE.BufferGeometry[]) => mergeGeometries(g.map(plain));

/** Ornament keeps its real size whatever the piece: one drawing every `size` metres, on each face. */
function tileUv(g: THREE.BufferGeometry, size: number) {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const u = ax > ay && ax > az ? p.getZ(i) : p.getX(i);
    const v = ay > ax && ay > az ? p.getZ(i) : p.getY(i);
    uv.setXY(i, u / size + 0.5, v / size + 0.5);
  }
}

/**
 * Collects static pieces per material and turns each pile into one mesh.
 * A material whose `userData.tile` is set has its ornament tiled in metres.
 */
export class Pile {
  private piles = new Map<THREE.Material, THREE.BufferGeometry[]>();
  /** `round`: soften the edges, so that they catch the light. */
  constructor(private round = false) {}
  add(m: THREE.Material, g: THREE.BufferGeometry, at?: THREE.Matrix4) {
    // A copy: the same piece may be put down in several places
    const n = plain(g.index ? g : g.clone());
    if (at) n.applyMatrix4(at);
    if (!this.piles.has(m)) this.piles.set(m, []);
    this.piles.get(m)!.push(n);
    return this;
  }
  box(m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0) {
    const r = Math.min(0.03, Math.min(w, h, d) * 0.22);
    const g = this.round && r > 0.007 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d);
    if (m.userData.tile) tileUv(g, m.userData.tile);
    return this.add(m, g, mat4(x, y, z, ry, 1, rx));
  }
  into(group: THREE.Object3D, { cast = true, receive = true } = {}) {
    for (const [m, list] of this.piles) {
      const mesh = solo(mergeGeometries(list), m);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      group.add(mesh);
    }
  }
}

export const lathe = (pts: [number, number][], seg = 28) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg
  );

/** Real wooden lattice, 1 × 1 × 1, to be stretched over a window. */
export function woodLattice() {
  const parts: THREE.BufferGeometry[] = [];
  const bar = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    const upright = Math.abs(x1 - x0) < 1e-6;
    parts.push(
      new THREE.BoxGeometry(upright ? w : Math.abs(x1 - x0) + w, upright ? Math.abs(y1 - y0) + w : w, 1).translate(
        (x0 + x1) / 2 - 0.5,
        (y0 + y1) / 2 - 0.5,
        0
      )
    );
  };
  const frame = (m: number, w: number) => {
    bar(m, m, 1 - m, m, w);
    bar(m, 1 - m, 1 - m, 1 - m, w);
    bar(m, m, m, 1 - m, w);
    bar(1 - m, m, 1 - m, 1 - m, w);
  };
  const step = 0.094;
  frame(0.018, 0.036);
  for (let k = 1; k <= 4; k++) {
    const m = k * step;
    frame(m, 0.016);
    for (const f of [0.25, 0.5, 0.75]) {
      const at = m + (1 - 2 * m) * f;
      bar(at, m - step, at, m, 0.016);
      bar(at, 1 - m, at, 1 - m + step, 0.016);
      bar(m - step, at, m, at, 0.016);
      bar(1 - m, at, 1 - m + step, at, 0.016);
    }
  }
  bar(0.5, 4 * step, 0.5, 1 - 4 * step, 0.016);
  bar(4 * step, 0.5, 1 - 4 * step, 0.5, 0.016);
  return merged(...parts);
}
