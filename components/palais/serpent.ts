import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plain, random } from './build';

/**
 * A beast older than the palace: no antlers, no whiskers, a smooth body as
 * thick as a tower, a long flat muzzle. It lies straight along +z, its jaws at
 * `BODY`; whoever draws it bends it along its flight and opens its mouth.
 */
export const BODY = 62;
/** Where its jaws turn, from there. */
export const HINGE = { y: -0.25, z: 0.6 };
/** Added to `uv.x`, so that whoever draws it knows what turns: nothing, the upper jaw, the lower one. */
export const PART = 100;
/** How much larger its head is than what is drawn here. */
const LARGE = 1.36;

type Cut = [z: number, wide: number, top: number, bottom: number];

/** A skin stretched over oval cuts. */
function hide(cuts: Cut[], nv: number, nu: number, square = 1) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const [from, to] = [cuts[0]![0], cuts.at(-1)![0]];
  for (let i = 0; i < p.count; i++) {
    const z = from + (p.getY(i) + 0.5) * (to - from);
    let k = 0;
    while (k < cuts.length - 2 && z > cuts[k + 1]![0]) k++;
    const [a, b] = [cuts[k]!, cuts[k + 1]!];
    const t = (z - a[0]) / (b[0] - a[0]);
    const s = t * t * (3 - 2 * t) * 0.6 + t * 0.4;
    const at = (n: 1 | 2 | 3) => a[n] + (b[n] - a[n]) * s;
    const angle = (p.getX(i) + 0.5) * Math.PI * 2 - Math.PI / 2;
    const [c, n] = [Math.cos(angle), Math.sin(angle)];
    const [x, y] = [Math.sign(c) * Math.abs(c) ** square, Math.sign(n) * Math.abs(n) ** square];
    p.setXYZ(i, x * at(1), y > 0 ? y * at(2) : -y * at(3), z);
    uv.setXY(i, ((angle / Math.PI) * at(1) * 1.4), z * 0.42);
  }
  g.computeVertexNormals();
  // Its seam runs along the belly: both sides of it look the same way
  const normal = g.getAttribute('normal');
  for (let j = 0; j <= nv; j++) {
    const [l, r] = [j * (nu + 1), j * (nu + 1) + nu];
    const v = new THREE.Vector3(normal.getX(l) + normal.getX(r), normal.getY(l) + normal.getY(r), normal.getZ(l) + normal.getZ(r)).normalize();
    for (const i of [l, r]) normal.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export function serpent(high: boolean) {
  const rnd = random(77);
  const k = high ? 1 : 0.55;
  const n = (x: number) => Math.round(x * k);
  const body = hide([[0, 0.2, 0.2, -0.2], [12, 1.3, 1.3, -1.3], [30, 3, 3, -3], [44, 2.9, 2.9, -2.9], [53, 2.05, 2.05, -2.1], [58.5, 1.45, 1.5, -1.6], [61.5, 1.35, 1.35, -1.5], [63.2, 1.3, 1.2, -1.0], [64, 0.7, 0.6, -0.5]], n(150), n(40));
  // The upper jaw: a heavy brow, then a long muzzle that swells at the nostrils
  const upper = hide([[61, 1.0, 1.0, -0.35], [62.2, 1.42, 1.42, -0.42], [63.6, 1.55, 1.68, -0.42], [64.7, 1.42, 1.6, -0.36], [66, 1.2, 1.24, -0.3], [67.6, 1.02, 1.0, -0.28], [69.2, 0.9, 0.84, -0.34], [70.3, 0.84, 0.86, -0.5], [71, 0.55, 0.6, -0.5], [71.3, 0.05, 0.05, -0.1]], n(64), n(32), 0.86);
  const lower = hide([[61.4, 0.9, -0.25, -1.35], [62.6, 1.3, -0.3, -1.42], [64.2, 1.32, -0.42, -1.4], [66.5, 1.04, -0.46, -1.24], [68.6, 0.84, -0.5, -1.14], [69.9, 0.7, -0.46, -1.08], [70.5, 0.4, -0.5, -0.86], [70.7, 0.05, -0.6, -0.65]], n(48), n(26), 0.86);
  const spike = (r: number, l: number, at: THREE.Vector3, to: THREE.Vector3) =>
    new THREE.ConeGeometry(r, l, 5).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize())).translate(at.x, at.y, at.z);
  const [above, below]: THREE.BufferGeometry[][] = [[upper], [lower]];
  for (const d of [-1, 1])
    for (let i = 0; i < 13; i++) {
      const z = 65 + i * 0.44;
      const w = 1.32 - 0.45 * Math.min(1, (z - 65) / 4);
      const l = 0.32 + 0.3 * rnd() + (i === 10 ? 0.35 : 0);
      above!.push(spike(0.09, l, new THREE.Vector3(d * w * 0.9, -0.3, z), new THREE.Vector3(d * 0.15, -1, 0.05)));
      below!.push(spike(0.08, l * 0.8, new THREE.Vector3(d * w * 0.82, -0.52, z - 0.26), new THREE.Vector3(d * 0.2, 1, 0.05)));
    }
  // Scutes along its back, broken and uneven: the moon runs over them
  const scutes: THREE.BufferGeometry[] = [];
  const size = (z: number) => (z < 30 ? 3 * (z / 30) : z < 44 ? 2.95 : z < 58.5 ? 2.9 - ((z - 44) / 14.5) * 1.45 : 1.45);
  for (let z = 20; z < 61; z += high ? 0.42 : 0.9)
    for (const a of [-0.5, -0.2, 0.08, 0.36]) {
      const r = size(z);
      const b = a + (rnd() - 0.5) * 0.2;
      const s = (0.55 + 0.75 * rnd()) * (z > 57 ? 0.6 : 1);
      scutes.push(spike(0.26 * s, 0.62 * s, new THREE.Vector3(Math.sin(b) * r * 0.97, Math.cos(b) * r * 0.97, z + rnd() * 0.3), new THREE.Vector3(Math.sin(b) * 0.6, 0.55, -1)));
    }
  for (const d of [-1, 1]) above!.push(
    new THREE.SphereGeometry(1, 12, 8).scale(0.34, 0.26, 0.8).rotateZ(-d * 0.5).translate(d * 0.98, 1.24, 64.3),
    new THREE.SphereGeometry(1, 10, 8).scale(0.2, 0.17, 0.3).translate(d * 0.4, 0.76, 70.3)
  );
  const parts = [[body, ...scutes], above!, below!].flatMap((list, part) =>
    list.map((g) => {
      const n = plain(g);
      const uv = n.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + part * PART);
      return n;
    })
  );
  const whole = mergeGeometries(parts);
  // Everything grows toward the head
  const p = whole.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const s = 1 + (LARGE - 1) * THREE.MathUtils.smoothstep(p.getZ(i), 40, 60);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) > BODY ? BODY + (p.getZ(i) - BODY) * LARGE : p.getZ(i));
  }
  return whole;
}
