import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * SPIKE — a Chinese hipped roof: concave slopes, upturned corners, rows of
 * half-round tiles, rafters under the eaves, ridges with their guardians.
 */
export type RoofSpec = {
  /** Half extents of the top (ridge) and of the eaves. */
  topX: number;
  topZ: number;
  eaveX: number;
  eaveZ: number;
  yTop: number;
  yEave: number;
  lift: number;
  /** Distance between two rows of tiles. */
  pitch?: number;
  /** Flat top (a skirt roof around an upper storey) instead of a ridge. */
  skirt?: boolean;
  /** Far silhouette: no rafters, no figures. */
  simple?: boolean;
  /** A few pixels high on the horizon: the same shape, six times lighter. */
  far?: boolean;
  /** Which slopes: 0 front, 1 right, 2 back, 3 left. All of them, usually. */
  sides?: number[];
};

export type RoofParts = {
  tiles: THREE.BufferGeometry;
  under: THREE.BufferGeometry;
  ridges: THREE.BufferGeometry;
  rafters: THREE.Matrix4[];
  caps: THREE.Matrix4[];
  figures: THREE.Matrix4[];
};

const lerp = THREE.MathUtils.lerp;
const UP = new THREE.Vector3(0, 1, 0);

/** Point of the slope. side 0 front, 1 right, 2 back, 3 left; u across (-1..1), v ridge → eave. */
function point(r: RoofSpec, side: number, u: number, v: number, out = new THREE.Vector3()) {
  const flare = 1 + 0.018 * Math.pow(Math.abs(u), 8) * v;
  const a = lerp(r.topX, r.eaveX, v) * flare;
  const b = lerp(r.topZ, r.eaveZ, v) * flare;
  const fall = 0.3 * v + 0.7 * (1 - Math.pow(1 - v, 1.9));
  const y = lerp(r.yTop, r.yEave, fall) + r.lift * Math.pow(Math.abs(u), 5) * Math.pow(v, 2.2);
  if (side === 0) return out.set(u * a, y, b);
  if (side === 1) return out.set(a, y, -u * b);
  if (side === 2) return out.set(-u * a, y, -b);
  return out.set(-a, y, u * b);
}

function slope(r: RoofSpec, side: number, dy: number) {
  const nu = r.far ? 14 : 36;
  const nv = r.far ? 5 : 12;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      point(r, side, (i / nu) * 2 - 1, j / nv, p);
      pos.push(p.x, p.y + dy, p.z);
      uv.push(i / nu, j / nv);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Half-round tile rows, parallel to each other and cut where they meet the hips. */
function tileRows(r: RoofSpec, side: number, caps: THREE.Matrix4[]) {
  const pitch = r.pitch ?? 0.42;
  const top = side % 2 ? r.topZ : r.topX;
  const eave = side % 2 ? r.eaveZ : r.eaveX;
  const rows = Math.floor((eave * 2) / pitch);
  const rad = pitch * 0.27;
  const seg = r.far ? 4 : r.simple ? 7 : 12;
  const ring = r.far ? 2 : r.simple ? 3 : 5;
  const across = new THREE.Vector3(side === 0 ? 1 : side === 2 ? -1 : 0, 0, side === 1 ? -1 : side === 3 ? 1 : 0);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const P = new THREE.Vector3();
  const Q = new THREE.Vector3();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const D = new THREE.Vector3();
  const at = (s: number, v: number, out: THREE.Vector3) => point(r, side, s / lerp(top, eave, v), v, out);

  for (let i = 0; i < rows; i++) {
    const s = -eave + (i + 0.5) * ((eave * 2) / rows);
    const v0 = Math.min(0.97, Math.max(0, (Math.abs(s) - top) / Math.max(eave - top, 1e-4)));
    const base = pos.length / 3;
    for (let j = 0; j <= seg; j++) {
      const v = lerp(v0, 1, j / seg);
      at(s, v, P);
      at(s, Math.min(1, v + 0.02), Q);
      at(s, Math.max(v0, v - 0.02), T);
      T.subVectors(Q, T).normalize();
      N.crossVectors(T, across).normalize();
      if (N.y < 0) N.negate();
      for (let k = 0; k <= ring; k++) {
        const a = (Math.PI * k) / ring;
        D.copy(across).multiplyScalar(Math.cos(a)).addScaledVector(N, Math.sin(a));
        pos.push(P.x + D.x * rad, P.y + D.y * rad, P.z + D.z * rad);
        nor.push(D.x, D.y, D.z);
        uv.push(k / ring, j / seg);
      }
    }
    for (let j = 0; j < seg; j++)
      for (let k = 0; k < ring; k++) {
        const a = base + j * (ring + 1) + k;
        idx.push(a, a + 1, a + ring + 1, a + 1, a + ring + 2, a + ring + 1);
      }
    if (!r.simple) {
      const m = new THREE.Matrix4().makeBasis(across, UP, new THREE.Vector3().crossVectors(across, UP));
      m.scale(new THREE.Vector3(rad * 1.18, rad * 1.18, rad * 1.18));
      m.setPosition(P.x, P.y + rad * 0.2, P.z);
      caps.push(m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Fish-tailed dragon (chiwen) biting each end of the main ridge. */
function chiwen(size: number) {
  const s = new THREE.Shape();
  s.moveTo(-0.55, 0);
  s.lineTo(0.5, 0);
  s.bezierCurveTo(0.62, 0.35, 0.5, 0.6, 0.42, 0.85);
  s.bezierCurveTo(0.36, 1.15, 0.6, 1.35, 0.5, 1.62);
  s.bezierCurveTo(0.4, 1.9, -0.05, 1.92, -0.18, 1.62);
  s.bezierCurveTo(-0.05, 1.7, 0.15, 1.62, 0.12, 1.42);
  s.bezierCurveTo(0.08, 1.2, -0.12, 1.05, -0.2, 0.8);
  s.bezierCurveTo(-0.28, 0.6, -0.62, 0.62, -0.72, 0.4);
  s.bezierCurveTo(-0.6, 0.35, -0.5, 0.25, -0.55, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.08,
    bevelSegments: 2,
    curveSegments: 8
  });
  g.translate(0, 0, -0.17);
  g.scale(size, size, size);
  return g;
}

const strip = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(n.attributes))
    if (!['position', 'normal', 'uv'].includes(name)) n.deleteAttribute(name);
  return n;
};

export function buildRoof(r: RoofSpec): RoofParts {
  const caps: THREE.Matrix4[] = [];
  const rafters: THREE.Matrix4[] = [];
  const figures: THREE.Matrix4[] = [];
  const sides = r.sides ?? [0, 1, 2, 3];

  const tiles = mergeGeometries(
    sides.flatMap((s) => [strip(slope(r, s, 0)), strip(tileRows(r, s, caps))])
  );
  const under = mergeGeometries(sides.map((s) => strip(slope(r, s, -0.2))));

  const ridgeR = r.simple ? 0.3 : 0.2;
  const ridges: THREE.BufferGeometry[] = [];
  for (const s of sides) {
    const pts = Array.from({ length: 12 }, (_, i) => {
      const p = point(r, s, 1, i / 11);
      p.y += ridgeR * 0.8;
      return p;
    });
    ridges.push(strip(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), r.far ? 8 : 24, ridgeR, r.far ? 4 : 6)));
    if (!r.simple)
      for (let k = 0; k < 6; k++) {
        const v = 0.99 - k * 0.055;
        const p = point(r, s, 1, v);
        const q = point(r, s, 1, v - 0.03);
        const m = new THREE.Matrix4().makeRotationY(Math.atan2(p.x - q.x, p.z - q.z));
        m.scale(new THREE.Vector3(1, 1, 1).multiplyScalar(k === 0 ? 1.25 : 1));
        m.setPosition(p.x, p.y + ridgeR * 1.7, p.z);
        figures.push(m);
      }
  }
  if (r.skirt) {
    for (const [w, d, x, z] of [
      [r.topX * 2, 0.36, 0, r.topZ],
      [r.topX * 2, 0.36, 0, -r.topZ],
      [0.36, r.topZ * 2, r.topX, 0],
      [0.36, r.topZ * 2, -r.topX, 0]
    ] as const) {
      const g = new THREE.BoxGeometry(w, 0.42, d);
      g.translate(x, r.yTop + 0.12, z);
      ridges.push(strip(g));
    }
  } else {
    const h = r.simple ? 1 : 0.75;
    const main = new THREE.BoxGeometry(r.topX * 2, h, 0.4);
    main.translate(0, r.yTop + h / 2 - 0.05, 0);
    const lip = new THREE.CylinderGeometry(0.24, 0.24, r.topX * 2, 8);
    lip.rotateZ(Math.PI / 2);
    lip.translate(0, r.yTop + h, 0);
    ridges.push(strip(main), strip(lip));
    const size = r.simple ? 1.7 : 1.15;
    for (const d of [-1, 1]) {
      const g = chiwen(size);
      if (d < 0) g.rotateY(Math.PI);
      g.translate(d * r.topX, r.yTop + 0.1, 0);
      ridges.push(strip(g));
    }
  }

  if (!r.simple)
    for (const s of sides) {
      const half = s % 2 ? r.eaveZ : r.eaveX;
      const n = Math.floor((half * 2) / 0.36);
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 2 - 1;
        const a = point(r, s, u, 1);
        const b = point(r, s, u, 0.62);
        const dir = a.clone().sub(b).normalize();
        const mid = a.clone().addScaledVector(dir, -0.95);
        const x = new THREE.Vector3().crossVectors(UP, dir).normalize();
        const y = new THREE.Vector3().crossVectors(dir, x);
        const m = new THREE.Matrix4().makeBasis(x, y, dir);
        m.setPosition(mid.x, mid.y - 0.42, mid.z);
        rafters.push(m);
      }
    }

  return { tiles, under, ridges: mergeGeometries(ridges), rafters, caps, figures };
}

/** Little guardian sitting on the hips. */
export function figureGeometry() {
  const body = new THREE.ConeGeometry(0.13, 0.36, 7);
  body.translate(0, 0.16, 0);
  const head = new THREE.SphereGeometry(0.085, 8, 6);
  head.translate(0, 0.36, 0.05);
  const snout = new THREE.ConeGeometry(0.045, 0.13, 6);
  snout.rotateX(Math.PI / 2);
  snout.translate(0, 0.35, 0.15);
  return mergeGeometries([body, head, snout].map(strip));
}
