import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cutout, instances, lathe, mat4, merged, Pile, plain, random, solo, std } from '../build';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import type { Workshop } from '../materials';
import { buildRoof, figureGeometry, type RoofSpec } from '../roof';
import { columnDragon } from '../wound';
import { beam, brackets } from '../timber';
import { AVENUE } from '@/lib/palais/court';
import { GROUND as G, STAIR, TERRACE as P, TIERS } from '@/lib/palais/rooms';

/**
 * The courtyard at night, and what rises at the end of it: three terraces of
 * marble, a hall with two roofs, its gate between two golden dragons, the city
 * behind.
 */

/** The board of cloud run through the top of a pillar: long on one side, short on the other, its curls standing out. */
function cloudBoard() {
  const s = new THREE.Shape();
  s.moveTo(-1.55, 7.02);
  s.bezierCurveTo(-1.95, 7.05, -2.0, 7.5, -1.62, 7.55);
  s.bezierCurveTo(-1.6, 7.86, -1.12, 7.92, -0.98, 7.68);
  s.bezierCurveTo(-0.7, 7.8, -0.4, 7.78, 0, 7.74);
  s.bezierCurveTo(0.5, 7.8, 0.75, 8.02, 1.12, 7.92);
  s.bezierCurveTo(1.25, 8.36, 1.86, 8.4, 1.98, 8.0);
  s.bezierCurveTo(2.42, 8.12, 2.72, 7.66, 2.38, 7.42);
  s.bezierCurveTo(2.52, 7.08, 2.05, 6.86, 1.84, 7.06);
  s.bezierCurveTo(1.5, 6.82, 1.12, 6.98, 0.9, 7.12);
  s.bezierCurveTo(0.4, 7.2, -0.5, 7.22, -0.95, 7.14);
  s.bezierCurveTo(-1.1, 6.92, -1.4, 6.88, -1.55, 7.02);
  const board = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -0.08);
  const curl = (x: number, y: number, r: number, from: number, turn: number) => {
    const points = Array.from({ length: 22 }, (_, i) => {
      const k = i / 21;
      const a = from + turn * k * Math.PI * 3.1;
      return new THREE.Vector3(x + Math.cos(a) * r * (1 - 0.86 * k), y + Math.sin(a) * r * (1 - 0.86 * k), 0);
    });
    return [0.15, -0.15].map((z) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.042, 6).translate(0, 0, z));
  };
  const vein = (...p: [number, number][]) =>
    [0.15, -0.15].map((z) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0))), 24, 0.036, 6).translate(0, 0, z));
  return [
    board,
    ...curl(1.56, 7.94, 0.3, -2.4, -1),
    ...curl(2.1, 7.62, 0.27, 2.6, -1),
    ...curl(1.72, 7.3, 0.22, 1.6, 1),
    ...curl(-1.5, 7.34, 0.28, 0.4, 1),
    ...vein([0.6, 7.3], [0.95, 7.42], [1.2, 7.66], [1.3, 7.8]),
    ...vein([-0.62, 7.5], [-0.9, 7.42], [-1.18, 7.32])
  ];
}

const DOOR_W = 3.5;
const DOOR_H = 7.9;
/** The front of the hall: its columns, their height, and how far they stand before the wall. */
const COLS = [4.9, 9.9, 14.6, 19.2, 23.6];
const COL_H = 8.8;
const PORCH = 3;
/** Where the two braziers stand, left and right: on the second terrace, over the first steps. */
export const VATS: [number, number, number][] = [-7.4, 7.4].map((x) => [x, TIERS[1]!.y, 8.9]);

export async function buildGate({ high, m, kit, glow, pause }: Workshop, plaqueMap: THREE.Texture) {
  const { lacquer, lacquerDark, soot, gold, goldChased, goldBand, goldScales, tile, under, marble, bronze, painted, jade, azure } = m;
  const { warmWindow, warmPaper, redLantern, lattice, tassel, tasselMat } = m;
  const [stoneC, stoneN, stoneA] = m.stone;
  const rnd = random(7);
  const gateBars: THREE.Matrix4[] = [];
  const outside = new THREE.Group();
  const doors = new THREE.Group();
  /** What stands where the great hall is: seen from the sky only, before the gate opens on it. */
  const beyond = new THREE.Group();
  outside.add(beyond);

  // ── Night, mountains, mist ───────────────────────────────────────────────
  const sky = fx.sky();
  outside.add(sky);
  beyond.add(
    fx.mountains(-150, 46, 3.1, '#2a1620', '#0f0f1e'),
    fx.mountains(-118, 32, 5.7, '#241219', '#0b0a15'),
    fx.mountains(-92, 20, 9.2, '#1c0e14', '#08070e')
  );
  const mists: [number, number, number, number, string, number][] = [
    [-52, 190, 26, 7, '#33233a', 0.62],
    [-100, 260, 40, 12, '#3a2a40', 0.55],
    [17.5, 80, 4.4, G + 1.9, '#4a4556', 0.26],
    [29, 80, 3.6, G + 1.6, '#4a4556', 0.22]
  ];
  mists.forEach(([z, w, h, y, c, o], i) => {
    const m = fx.mist(w, h, c, o, i * 7.3);
    m.position.set(0, y, z);
    (z < 0 ? beyond : outside).add(m);
  });
  outside.add(fx.skyLanterns(high ? 90 : 45));
  // Beyond the wall the city drowns in mist: sheets lying low, seen from the sky on arrival
  for (const [y, z, w, d, c, o] of [[3.2, -62, 300, 110, '#8a7598', 0.8], [6.5, -80, 320, 90, '#94788f', 0.55], [1.6, -46, 260, 30, '#6d5c7e', 0.8]] as const) {
    const m = fx.mist(w, d, c, o, y * 5.1);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, y, z);
    m.renderOrder = 4;
    beyond.add(m);
  }

  await pause();
  // ── Courtyard ────────────────────────────────────────────────────────────
  const plane = new THREE.PlaneGeometry(150, 118).rotateX(-Math.PI / 2);
  {
    // Slabs keep their size, however large the courtyard
    const uv = plane.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 150) / 120, (uv.getY(i) * 118) / 76);
  }
  const court = new GlossyFloor(
    plane,
    std({
      map: stoneC,
      normalMap: stoneN,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: stoneA,
      roughness: 0.62,
      color: '#7b7d88',
      envMapIntensity: 0.15
    }),
    { resolution: high ? 420 : 300, strength: 1.35, ripple: 0.035, blur: 0.08, every: 3 }
  );
  court.position.set(0, G, 63);
  court.receiveShadow = true;
  outside.add(court);

  // Three terraces, a balustrade around each, and a flight of steps on either side of a carved slab
  const stone = new Pile(high);
  const paved: THREE.BufferGeometry[] = [];
  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  const { steps: STEPS, tread: TREAD, wide: WIDE } = STAIR;
  const GAP = 1.75;
  const ramps: THREE.Matrix4[] = [];
  TIERS.forEach(({ front, half, y }, t) => {
    const below = TIERS[t + 1]?.y ?? G;
    const rise = y - below;
    const depth = front + 13;
    // The top one leaves room for the hall and its own floor
    if (t) stone.box(marble, half * 2, rise, depth, 0, y - rise / 2, front - depth / 2);
    else {
      stone.box(marble, half * 2, rise, front + 0.42, 0, y - rise / 2, (front - 0.42) / 2);
      for (const d of [-1, 1]) stone.box(marble, half - 12.4, rise, 12.6, d * (12.4 + (half - 12.4) / 2), y - rise / 2, -6.7);
    }
    // Mouldings, that catch the light of the fires
    for (const [h, o, up] of [[0.14, 0.22, -0.07], [0.1, 0.12, -0.24], [0.16, 0.26, 0.08 - rise]] as const) {
      stone.box(marble, half * 2 + o * 2, h, 0.5 + o, 0, y + up, front - 0.25 + o / 2);
      for (const d of [-1, 1]) stone.box(marble, 0.5 + o, h, depth, d * (half - 0.25 + o / 2), y + up, front - depth / 2);
    }
    const flags = new THREE.PlaneGeometry(half * 2, t ? 4.6 : front - 0.02).rotateX(-Math.PI / 2);
    const uv = flags.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * half * 2) / 5.4, (uv.getY(i) * (t ? 4.6 : front)) / 5.4);
    paved.push(plain(flags.translate(0, y + 0.012, front - (t ? 2.3 : front / 2))));

    for (let i = 0; i < STEPS; i++) {
      const h = rise - (i * rise) / STEPS;
      stone.box(marble, WIDE, h, TREAD, 0, below + h / 2, front + TREAD / 2 + i * TREAD);
    }
    const run = STEPS * TREAD;
    const slope = Math.atan2(rise, run);
    for (const d of [-1, 1]) stone.box(marble, 0.5, 0.34, Math.hypot(run, rise) + 0.3, d * (WIDE / 2 + 0.25), y - rise / 2 + 0.2, front + run / 2, 0, slope);
    ramps.push(mat4(0, y - rise / 2 + 0.03, front + run / 2 + 0.06, 0, [1, 1, (Math.hypot(run, rise) + 0.1) / 3.12], slope));

    const edge = front - 0.24;
    for (const d of [-1, 1]) {
      const n = Math.floor((half - WIDE / 2 - 0.4) / GAP);
      for (let i = 0; i <= n; i++) {
        const x = d * (WIDE / 2 + 0.3 + i * GAP);
        posts.push(mat4(x, y, edge));
        if (i < n) rails.push(mat4(x + (d * GAP) / 2, y, edge));
      }
      // Down the steps
      for (const k of [0.98, 0.5, 0.02]) if (k < 0.9) posts.push(mat4(d * (WIDE / 2 + 0.3), below + rise * k + 0.05, front + run * (1 - k) + 0.1, 0, 0.92));
      for (const k of [0.25, 0.75]) rails.push(mat4(d * (WIDE / 2 + 0.3), below + rise * k + 0.06, front + run * (1 - k), Math.PI / 2, [0.98, 0.92, 1], 0, slope));
      const back = Math.floor((edge + 7) / GAP);
      for (let i = 1; i <= back; i++) {
        posts.push(mat4(d * (WIDE / 2 + 0.3 + n * GAP), y, edge - i * GAP));
        rails.push(mat4(d * (WIDE / 2 + 0.3 + n * GAP), y, edge - (i - 0.5) * GAP, Math.PI / 2));
      }
    }
  });
  stone.into(outside);
  const flags = solo(mergeGeometries(paved), std({ map: stoneC, normalMap: stoneN, roughnessMap: stoneA, color: '#a9a4a6', roughness: 0.85 }));
  flags.receiveShadow = true;
  outside.add(flags);
  const slab = instances(new THREE.BoxGeometry(2.5, 0.2, 3.12), marble, ramps);
  outside.add(
    slab,
    instances(new THREE.PlaneGeometry(2.4, 3.1).rotateX(-Math.PI / 2).translate(0, 0.106, 0), m.slab, ramps, { cast: false })
  );

  const post = mergeGeometries([
    plain(new THREE.BoxGeometry(0.24, 1.0, 0.24).translate(0, 0.5, 0)),
    plain(lathe([[0, 1.0], [0.15, 1.02], [0.11, 1.1], [0.15, 1.22], [0.13, 1.42], [0.05, 1.5], [0, 1.52]], 12))
  ]);
  const rail = mergeGeometries([
    plain(new THREE.BoxGeometry(1.5, 0.13, 0.16).translate(0, 0.86, 0)),
    plain(new THREE.BoxGeometry(1.5, 0.42, 0.1).translate(0, 0.26, 0)),
    plain(new THREE.BoxGeometry(0.13, 0.34, 0.12).translate(-0.42, 0.63, 0)),
    plain(new THREE.BoxGeometry(0.13, 0.34, 0.12).translate(0.42, 0.63, 0))
  ]);
  outside.add(instances(post, marble, posts), instances(rail, marble, rails));

  await pause();
  // ── The hall ─────────────────────────────────────────────────────────────
  // Lamps below cannot reach everything under such eaves: its painted wood keeps a little of their light
  const glowing = (of: THREE.MeshStandardMaterial, color: string, k: number) => {
    const c = of.clone();
    c.emissive.set(color).multiplyScalar(k);
    return c;
  };
  const eavesPaint = painted.clone();
  eavesPaint.emissive.set('#ffb070');
  eavesPaint.emissiveMap = painted.map;
  eavesPaint.emissiveIntensity = 0.42;
  const greens = glowing(jade, '#1d6a50', 0.32);
  const blues = glowing(azure, '#1d4a86', 0.4);
  const soffit = glowing(under, '#5a200c', 0.42);

  const gate = new Pile(high);
  const front = COLS.flatMap((x) => [-x, x]);
  const [LAST] = COLS.slice(-1) as [number];
  const at = (y: number, k: number | [number, number, number] = 1) => front.map((x) => mat4(x, P + y, PORCH, 0, k));
  outside.add(
    instances(new THREE.CylinderGeometry(0.52, 0.57, COL_H, 30).translate(0, COL_H / 2, 0), lacquer, at(0)),
    instances(lathe([[0.86, 0], [0.92, 0.14], [0.78, 0.3], [0.62, 0.42], [0.59, 0.5]]), marble, at(0)),
    instances(new THREE.CylinderGeometry(0.55, 0.58, 0.9, 32, 1, true), goldBand, [...at(1), ...at(COL_H - 0.6)])
  );
  // The two columns of the gate have a dragon each, mirrored
  await pause();
  const coil = columnDragon(kit, high);
  for (const d of [1, -1])
    for (const [g, mat] of [[coil.scales, goldScales], [coil.rest, kit.material]] as const) {
      const mesh = instances(g, mat, [mat4(-COLS[0]!, P + 0.15, PORCH)], { receive: false });
      mesh.scale.x = d;
      outside.add(mesh);
    }

  // The wall behind them: panels below, windows of real lattice, and smaller ones above
  const WALL = COL_H + 0.7;
  for (const d of [-1, 1]) {
    gate.box(lacquer, 0.7, WALL, 0.62, d * (DOOR_W + 0.35), P + WALL / 2, 0);
    gate.box(goldChased, 0.34, DOOR_H, 0.68, d * (DOOR_W + 0.36), P + DOOR_H / 2, 0);
    gate.box(gold, 0.07, DOOR_H + 0.1, 0.7, d * (DOOR_W + 0.034), P + DOOR_H / 2, 0.02);
    const from = DOOR_W + 0.5;
    gate.box(lacquerDark, LAST + 0.6 - from, WALL, 0.3, d * (from + (LAST + 0.6 - from) / 2), P + WALL / 2, -0.15);
    gate.box(lacquerDark, 0.4, WALL, PORCH, d * (LAST + 0.4), P + WALL / 2, PORCH / 2);
    COLS.slice(1).forEach((x1, i) => {
      const x0 = i ? COLS[i]! : DOOR_W + 0.9;
      const w = x1 - x0 - 0.5;
      const x = d * (x0 + x1) * 0.5;
      gate.box(lacquer, 0.44, WALL, 0.4, d * x1, P + WALL / 2, 0.1);
      gate.box(lacquer, w, 1.7, 0.2, x, P + 1.05, 0.1);
      const n = Math.max(1, Math.round(w / 2));
      for (let k = 0; k < n; k++) gate.box(goldChased, w / n - 0.36, 0.95, 0.24, x - w / 2 + ((k + 0.5) * w) / n, P + 1.05, 0.1);
      for (const y of [2.02, 6.75, 8.9]) gate.box(lacquer, w + 0.1, 0.22, 0.3, x, P + y, 0.12);
      for (const y of [2.16, 6.9]) gate.box(gold, w, 0.05, 0.32, x, P + y, 0.12);
      for (const [y, h] of [[4.4, 4.5], [7.85, 1.8]] as const) {
        const pane = solo(new THREE.PlaneGeometry(w, h), warmPaper);
        pane.position.set(x, P + y, 0.03);
        outside.add(pane);
        for (let k = 0; k < n; k++) {
          const cx = x - w / 2 + ((k + 0.5) * w) / n;
          gateBars.push(mat4(cx, P + y, 0.1, 0, [w / n, h, 0.08]));
          if (k) gate.box(lacquer, 0.14, h, 0.2, x - w / 2 + (k * w) / n, P + y, 0.12);
        }
      }
    });
  }
  // Lintel with its gold pegs, threshold
  gate.box(lacquer, DOOR_W * 2 + 1.4, 1.5, 0.66, 0, P + DOOR_H + 0.78, 0);
  gate.box(goldChased, DOOR_W * 2 + 0.6, 0.6, 0.72, 0, P + DOOR_H + 1.02, 0);
  gate.box(gold, DOOR_W * 2 + 0.8, 0.09, 0.74, 0, P + DOOR_H + 0.05, 0);
  gate.box(lacquer, DOOR_W * 2, 0.2, 0.46, 0, P + 0.1, 0.05);
  gate.box(gold, DOOR_W * 2, 0.04, 0.48, 0, P + 0.2, 0.05);
  for (const x of [-2.6, -0.87, 0.87, 2.6])
    gate.add(goldChased, new THREE.CylinderGeometry(0.24, 0.28, 0.42, 6).rotateX(Math.PI / 2), mat4(x, P + DOOR_H + 0.42, 0.5));
  // The ceiling of the porch
  gate.box(soffit, LAST * 2 + 1, 0.12, PORCH + 0.6, 0, P + WALL + 0.1, PORCH / 2);
  for (let i = 0; i < 24; i++) gate.box(lacquer, 0.16, 0.2, PORCH, -LAST + (i + 0.5) * ((LAST * 2) / 24), P + WALL, PORCH / 2);

  // Upper storey, set back between the two roofs
  const FLOOR = 13.6;
  // Its walls start behind the brackets of the porch and go up into the roof: no sky shows between them
  const foot = P + WALL;
  const rise = FLOOR + 7.3 - foot;
  const side = rise - 1;
  gate.box(lacquerDark, LAST * 2 + 0.6, rise, 0.4, 0, foot + rise / 2, PORCH - 0.35);
  for (const d of [-1, 1]) gate.box(lacquerDark, 0.4, side, 14, d * (LAST + 0.1), foot + side / 2, PORCH - 7.3);
  gate.box(lacquer, LAST * 2 + 0.2, 0.26, 0.5, 0, FLOOR + 0.75, PORCH - 0.05);
  gate.box(lacquer, LAST * 2 + 0.2, 0.22, 0.44, 0, FLOOR + 3.1, PORCH - 0.05);
  const UP = 16;
  const wide = (LAST * 2) / UP;
  const matt = std({ color: '#7a0e08', roughness: 0.75 });
  for (let i = 0; i <= UP; i++) gate.box(matt, 0.36, 3.4, 0.36, -LAST + i * wide, FLOOR + 1.9, PORCH);
  for (let i = 0; i < UP; i++) {
    if (Math.abs(i - (UP - 1) / 2) < 1) continue;
    const x = -LAST + (i + 0.5) * wide;
    const pane = solo(new THREE.PlaneGeometry(wide - 0.4, 2.1), warmPaper);
    pane.position.set(x, FLOOR + 1.93, PORCH - 0.12);
    outside.add(pane);
    gateBars.push(mat4(x, FLOOR + 1.93, PORCH - 0.07, 0, [wide - 0.4, 2.1, 0.06]));
  }
  gate.into(outside);
  outside.add(instances(lattice, lacquerDark, gateBars, { cast: false }));

  // Painted beams and brackets under both roofs
  outside.add(
    instances(beam(1, 1.05, 0.5), eavesPaint, [
      ...Array.from({ length: 9 }, (_, i) => mat4((i - 4) * 5.3, P + COL_H + 0.05, PORCH, 0, [5.3, 1, 1])),
      ...Array.from({ length: 11 }, (_, i) => mat4((i - 5) * 4.3, FLOOR + 3.75, PORCH, 0, [4.3, 0.82, 1]))
    ])
  );
  // The moon slips under the corner of the roof and lights the end of the upper beam alone, like a flaw: the eave shades it too
  const shade = new THREE.Mesh(new THREE.BoxGeometry(9, 0.1, 2.4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  shade.position.set(-22.4, FLOOR + 5.07, PORCH + 1.92);
  shade.castShadow = true;
  outside.add(shade);
  const sets = [
    ...Array.from({ length: 35 }, (_, i) => mat4((i - 17) * 1.38, P + COL_H + 0.58, PORCH, 0, 1.08)),
    ...Array.from({ length: 35 }, (_, i) => mat4((i - 17) * 1.38, FLOOR + 4.16, PORCH, 0, 0.94))
  ];
  for (const [mat, g] of brackets({ azure: blues, jade: greens, gold })) outside.add(instances(g, mat, sets, { cast: false }));

  // Roofs
  const capGeo = mergeGeometries([
    plain(new THREE.CylinderGeometry(1, 1, 0.7, 12).rotateX(Math.PI / 2)),
    plain(new THREE.SphereGeometry(0.55, 8, 6).scale(1, 1, 0.4).translate(0, 0, 0.35))
  ]);
  const rafterGeo = new THREE.BoxGeometry(0.13, 0.13, 1.7);
  const figureGeo = figureGeometry();
  const roof = (spec: RoofSpec, ...at: THREE.Matrix4[]) => raise(outside, spec, ...at);
  const raise = (to: THREE.Group, spec: RoofSpec, ...at: THREE.Matrix4[]) => {
    const r = buildRoof(spec);
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, cast = true) => {
      g.add(instances(geo, m, at, { cast: cast && !spec.simple, receive: !spec.simple }));
    };
    add(r.tiles, tile);
    add(r.under, spec.simple ? under : soffit, false);
    add(r.ridges, tile);
    if (!spec.simple) {
      const there = (small: THREE.Matrix4[]) => at.flatMap((a) => small.map((x) => a.clone().multiply(x)));
      g.add(instances(capGeo, gold, there(r.caps), { cast: false }));
      g.add(instances(rafterGeo, greens, there(r.rafters), { cast: false }));
      g.add(instances(figureGeo, tile, there(r.figures), { cast: false }));
    }
    to.add(g);
  };
  roof(
    { topX: LAST + 0.1, topZ: 9.4, eaveX: 28.4, eaveZ: 13.6, yTop: FLOOR + 0.4, yEave: 11.5, lift: 1.5, pitch: 0.5, skirt: true, sides: [0, 1, 3] },
    mat4(0, 0, -6)
  );
  roof({ topX: 15.5, topZ: 0.16, eaveX: 27, eaveZ: 13.2, yTop: 32, yEave: 18.9, lift: 2.3, pitch: 0.6 }, mat4(0, 0, -6));
  // The long roof over the nave, behind; and the next hall, larger still, in the mist
  raise(
    beyond,
    { topX: 15, topZ: 0.2, eaveX: 25, eaveZ: 17, yTop: 29.5, yEave: 18.5, lift: 2, pitch: 0.95, simple: true },
    mat4(0, 0, -33)
  );
  const BEHIND = -92;
  raise(
    beyond,
    { topX: 30, topZ: 12, eaveX: 40, eaveZ: 19, yTop: 27, yEave: 21, lift: 2.6, pitch: 1.1, skirt: true, simple: true },
    mat4(0, 0, BEHIND)
  );
  raise(beyond, { topX: 23, topZ: 0.3, eaveX: 37, eaveZ: 18, yTop: 56, yEave: 34, lift: 3.6, pitch: 1.1, simple: true }, mat4(0, 0, BEHIND));

  // Its walls, around the room one walks into
  const masonry = std({ color: '#2c2027', roughness: 0.9 });
  const shell = new Pile();
  shell.box(lacquerDark, 40, 1.4, 30, 0, 18, -33);
  for (const d of [-1, 1]) {
    shell.box(lacquerDark, 7.6, 17, 28, d * 16.2, 9.6, -33);
    // The plinth stays outside the walls: across the room it would hide the hall floor
    shell.box(masonry, 9.6, 3.6, 40, d * 17.2, -0.6, -28);
  }
  shell.box(lacquerDark, 66, 30, 26, 0, 15, BEHIND);
  shell.box(masonry, 96, 8, 46, 0, 1, BEHIND);
  shell.into(beyond, { cast: false, receive: false });
  const far = instances(
    new THREE.PlaneGeometry(4.2, 4),
    warmWindow,
    Array.from({ length: 11 }, (_, i) => mat4((i - 5) * 5.6, 30.2, BEHIND + 13.1)),
    { cast: false, receive: false }
  );
  beyond.add(far);

  // The rest of the city: pavilions fading into the mist
  const city = [
    [36, -40, 1.0], [60, -34, 1.15], [84, -50, 1.3], [48, -66, 1.25], [24, -72, 1.1], [108, -40, 1.1], [72, -84, 1.5], [34, -98, 1.5]
  ].flatMap(([x, z, k]) => [mat4(-x!, 0, z!, 0.12, k), mat4(x!, 0, z!, -0.12, k)]);
  roof({ topX: 7.4, topZ: 0.2, eaveX: 12, eaveZ: 8, yTop: 13, yEave: 7.4, lift: 1.5, pitch: 0.95, simple: true, far: true }, ...city);
  roof({ topX: 5, topZ: 0.16, eaveX: 7.6, eaveZ: 4.6, yTop: 18.4, yEave: 14.6, lift: 1.2, pitch: 0.95, simple: true, far: true }, ...city.filter((_, i) => i % 3 !== 1));
  const no = { cast: false, receive: false };
  outside.add(
    instances(new THREE.BoxGeometry(23, 1.6, 15).translate(0, 0.8, 0), masonry, city, no),
    instances(merged(new THREE.BoxGeometry(19, 6.4, 11).translate(0, 4.6, 0), new THREE.BoxGeometry(11, 4.6, 6).translate(0, 13, 0)), lacquerDark, city, no),
    instances(
      merged(...[-7.2, -3.6, 0, 3.6, 7.2].map((x) => new THREE.PlaneGeometry(2.9, 3.2).translate(x, 4.4, 5.53)), new THREE.PlaneGeometry(9.6, 1.8).translate(0, 13.4, 3.03)),
      warmWindow,
      city,
      no
    )
  );
  const land = solo(new THREE.PlaneGeometry(700, 260).rotateX(-Math.PI / 2), std({ color: '#120b12', roughness: 1 }));
  land.position.set(0, G - 0.05, -119);
  outside.add(land);

  // Plaque between the two roofs
  const board = solo(new THREE.BoxGeometry(1.75, 2.6, 0.16), [
    gold, gold, gold, gold,
    std({
      map: plaqueMap,
      roughness: 0.4,
      metalness: 0.25,
      emissive: '#ffffff',
      emissiveMap: plaqueMap,
      emissiveIntensity: 0.32
    }),
    gold
  ]);
  board.position.set(0, FLOOR + 1.95, PORCH + 0.75);
  board.rotation.x = 0.16;
  board.scale.setScalar(1.55);
  outside.add(board);

  // Long galleries on both sides of the courtyard, and towers at its corners
  const wings = [-1, 1].map((d) => mat4(d * 47, 0, 34, d * (Math.PI / 2)));
  roof({ topX: 40, topZ: 0.2, eaveX: 44, eaveZ: 6.6, yTop: 9.4, yEave: 5, lift: 0.9, pitch: 0.95, simple: true }, ...wings);
  outside.add(
    instances(merged(new THREE.BoxGeometry(84, 2.2, 11).translate(0, G + 1.1, 0), new THREE.BoxGeometry(85, 0.3, 11.6).translate(0, G + 2.2, 0)), marble, wings, no),
    instances(new THREE.BoxGeometry(82, 6, 8).translate(0, 2.4, 0), lacquerDark, wings, no),
    instances(
      merged(...Array.from({ length: 20 }, (_, i) => new THREE.PlaneGeometry(2.9, 3).rotateY(Math.PI).translate((i - 9.5) * 4.1, 2.2, -4.05))),
      warmWindow,
      wings,
      no
    )
  );
  const towers = [-1, 1].map((d) => mat4(d * 42, 0, -14));
  outside.add(
    instances(new THREE.BoxGeometry(15, 12, 15).translate(0, G + 6, 0), masonry, towers, no),
    instances(merged(new THREE.BoxGeometry(15.8, 0.5, 15.8).translate(0, G + 12, 0), new THREE.BoxGeometry(15.4, 0.4, 15.4).translate(0, G + 2, 0)), marble, towers, no),
    instances(merged(new THREE.BoxGeometry(10.4, 5, 10.4).translate(0, 12, 0), new THREE.BoxGeometry(7.6, 4.4, 7.6).translate(0, 18.6, 0)), lacquerDark, towers, no),
    instances(merged(new THREE.PlaneGeometry(8.8, 2.6).translate(0, 12, 5.25), new THREE.PlaneGeometry(6.2, 2.4).translate(0, 18.4, 3.85)), warmWindow, towers, no)
  );
  roof({ topX: 3.9, topZ: 3.9, eaveX: 8.8, eaveZ: 8.8, yTop: 17, yEave: 14.2, lift: 1.5, pitch: 0.8, skirt: true, simple: true }, ...towers);
  roof({ topX: 1.8, topZ: 0.2, eaveX: 7, eaveZ: 7, yTop: 26, yEave: 20.6, lift: 1.7, pitch: 0.8, simple: true }, ...towers);

  // Pagodas over the city, a lamp at every floor
  const floors: THREE.Matrix4[] = [];
  for (const [x, z, k] of [[-58, -96, 1.25], [66, -118, 1.5], [104, -88, 1.1], [-112, -120, 1.5]] as const)
    for (let i = 0; i < 7; i++) {
      const s = k * (1 - i * 0.085);
      floors.push(mat4(x, k * (2 + i * 5.1 - i * i * 0.13), z, 0.3, [s, k * (1 - i * 0.045), s]));
    }
  roof({ topX: 3.4, topZ: 3.4, eaveX: 7.2, eaveZ: 7.2, yTop: 5.6, yEave: 3.9, lift: 1.1, pitch: 0.9, skirt: true, simple: true, far: true }, ...floors);
  outside.add(
    instances(new THREE.BoxGeometry(7.4, 4.4, 7.4).translate(0, 2, 0), lacquerDark, floors, no),
    instances(merged(...[-2.1, 0, 2.1].map((x) => new THREE.PlaneGeometry(1.5, 2.1).translate(x, 2, 3.74))), warmWindow, floors, no)
  );

  await pause();
  // ── Doors ────────────────────────────────────────────────────────────────
  const studs: THREE.Matrix4[] = [];
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9; j++) {
      const x = 0.36 + i * 0.342;
      const y = 0.76 + j * 0.8;
      if (i >= 7 && Math.abs(y - 3.96) < 0.5) continue;
      studs.push(mat4(x, y, 0.1, 0, 1.3));
    }
  const studGeo = mergeGeometries([
    plain(new THREE.SphereGeometry(0.085, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.15)),
    plain(new THREE.CylinderGeometry(0.108, 0.115, 0.03, 16).rotateX(Math.PI / 2))
  ]);
  const knocker = () => {
    const k = new Pile();
    k.add(goldChased, new THREE.CylinderGeometry(0.34, 0.37, 0.05, 36).rotateX(Math.PI / 2), mat4(0, 0, 0.02));
    k.add(gold, new THREE.TorusGeometry(0.35, 0.022, 10, 48), mat4(0, 0, 0.045));
    k.add(kit.material, kit.head, mat4(0, 0.03, 0.1, 0, 0.155));
    k.add(gold, new THREE.TorusGeometry(0.21, 0.03, 10, 36), mat4(0, -0.25, 0.25, 0, 1, -0.16));
    const g = new THREE.Group();
    k.into(g);
    return g;
  };
  const leaf = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    const inner = new THREE.Group();
    const p = new Pile(high);
    p.box(lacquer, DOOR_W - 0.02, DOOR_H, 0.2, DOOR_W / 2, DOOR_H / 2, 0);
    for (const y of [0.12, DOOR_H - 0.12]) p.box(goldChased, DOOR_W - 0.06, 0.2, 0.225, DOOR_W / 2, y, 0);
    for (const y of [0.55, DOOR_H - 0.55]) p.box(goldChased, 0.166, 0.7, 0.229, 0.087, y, 0);
    p.box(gold, 0.03, DOOR_H, 0.225, DOOR_W - 0.03, DOOR_H / 2, 0);
    p.into(inner);
    inner.add(instances(studGeo, gold, studs));
    const k = knocker();
    k.position.set(DOOR_W - 0.55, 3.9, 0.1);
    k.scale.setScalar(1.3);
    inner.add(k);
    // The right leaf is the left one mirrored
    if (side === 1) inner.scale.x = -1;
    pivot.add(inner);
    pivot.position.set(side * DOOR_W, P + 0.2, 0);
    pivot.scale.y = (DOOR_H - 0.2) / DOOR_H;
    doors.add(pivot);
    return pivot;
  };
  const leftLeaf = leaf(-1);
  const rightLeaf = leaf(1);
  const through = fx.doorGlow();
  through.mesh.position.set(0, P + 4.1, 0.5);
  through.mesh.scale.set(1.25, 1.42, 1);
  outside.add(through.mesh);

  await pause();
  // ── Things in the courtyard ──────────────────────────────────────────────
  const hanging: THREE.Group[] = [];
  for (const [x, y, s] of [-1, 1].flatMap((d) => [7.4, 12.25, 16.9, 21.4].map((c, i) => [d * c, P + 7.1, 1.45 - i * 0.08] as const))) {
    const g = new THREE.Group();
    const body = solo(new THREE.SphereGeometry(0.72, 28, 18).scale(1, 0.84, 1), redLantern);
    const p = new Pile();
    p.add(gold, new THREE.CylinderGeometry(0.3, 0.34, 0.14, 18), mat4(0, 0.6, 0));
    p.add(gold, new THREE.CylinderGeometry(0.34, 0.3, 0.14, 18), mat4(0, -0.6, 0));
    p.add(soot, new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), mat4(0, 1.25, 0));
    p.add(tasselMat, tassel, mat4(0, -0.66, 0, 0, 1.1));
    p.into(g);
    g.add(body);
    // Swings from its hook
    const hook = new THREE.Group();
    hook.position.set(x, y + 1.6 * s, PORCH + 1.5);
    g.position.y = -1.6;
    g.scale.setScalar(s);
    hook.add(g);
    outside.add(hook);
    hanging.push(hook);
  }

  const vat = lathe(
    [[0, 0], [0.5, 0], [0.55, 0.08], [0.78, 0.35], [0.98, 0.8], [1.0, 1.05], [0.9, 1.25], [1.02, 1.32], [1.04, 1.42], [0.92, 1.42], [0.84, 1.25], [0, 1.2]],
    36
  );
  const K = 1.25;
  outside.add(
    instances(vat, bronze, VATS.map(([x, y, z]) => mat4(x, y + 0.22, z, 0, K))),
    instances(lathe([[0, 0], [0.9, 0], [0.9, 0.12], [0.74, 0.2], [0, 0.2]]), marble, VATS.map(([x, y, z]) => mat4(x, y, z, 0, K)))
  );
  const fires = VATS.map(([x, y, z]) => {
    const f = fx.flame();
    f.position.set(x, y + 1.75, z);
    f.scale.setScalar(1.35);
    outside.add(f);
    return f;
  });
  outside.add(
    ...VATS.map(([x, y, z]) =>
      fx.drift({
        count: 60,
        box: [3, 9, 3],
        center: [x, y + 6, z],
        velocity: [0.1, 1.5, 0],
        sway: 0.3,
        size: 0.11,
        color: [5, 1.8, 0.5],
        opacity: 1,
        sprite: glow
      })
    )
  );

  // Two pillars of white marble, a dragon wound around each, at the head of the avenue
  const pillars = [mat4(-13.2, G, 21.5, 0, 1.12)];
  const pillar = merged(
    new THREE.CylinderGeometry(0.56, 0.62, 8.2, 28).translate(0, 4.5, 0),
    lathe([[1.5, 0], [1.5, 0.35], [1.3, 0.45], [1.3, 0.8], [1.0, 0.95], [0.72, 1.25], [0.62, 1.4]], 8),
    lathe([[0.56, 8.4], [0.95, 8.65], [0.98, 8.85], [0.6, 9.0], [0.7, 9.2], [0.3, 9.5], [0.34, 9.75], [0, 10.1]], 20),
    ...cloudBoard(),
    // Lotus petals under the dish, a row up and a row down
    ...[1, -1].flatMap((up) =>
      Array.from({ length: 14 }, (_, i) =>
        new THREE.SphereGeometry(0.2, 8, 6)
          .scale(0.82, 1.25, 0.42)
          .rotateX(up * 0.5)
          .translate(0, 8.5 + up * 0.18, 0.74)
          .rotateY(((i + (up > 0 ? 0 : 0.5)) / 14) * Math.PI * 2)
      )
    )
  );
  const whiteMarble = std({ color: '#c9c4c2', roughness: 0.66, normalMap: marble.normalMap });
  const carvedMarble = std({ color: '#dcd6d2', roughness: 0.6, normalMap: goldScales.normalMap, normalScale: new THREE.Vector2(0.7, 0.7) });
  for (const d of [1, -1])
    for (const [g, mat] of [[pillar, whiteMarble], [coil.scales, carvedMarble], [coil.rest, carvedMarble]] as const) {
      const mesh = instances(g, mat, g === pillar ? pillars : pillars.map((p) => p.clone().multiply(mat4(0, 0.4, 0))));
      mesh.scale.x = d;
      outside.add(mesh);
    }

  // Stone lanterns lining the approach
  const lampAt = [20.5, 27, 33.5, 40, 46.5].flatMap((z) => [mat4(-5.6, G, z), mat4(5.6, G, z)]);
  outside.add(
    instances(
      mergeGeometries([
        plain(lathe([[0.42, 0], [0.42, 0.14], [0.26, 0.22], [0.16, 0.4], [0.15, 1.15], [0.3, 1.32], [0.34, 1.4], [0, 1.4]], 8)),
        plain(lathe([[0, 2.35], [0.06, 2.3], [0.12, 2.12], [0.5, 1.98], [0.54, 1.93], [0, 1.9]], 6)),
        ...[0, 1, 2, 3, 4, 5].map((k) =>
          plain(
            new THREE.BoxGeometry(0.05, 0.52, 0.05).translate(
              Math.cos((k * Math.PI) / 3) * 0.26,
              1.66,
              Math.sin((k * Math.PI) / 3) * 0.26
            )
          )
        )
      ]),
      marble,
      lampAt
    ),
    instances(
      new THREE.CylinderGeometry(0.21, 0.21, 0.5, 6).translate(0, 1.66, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.1, 0.75) }),
      lampAt,
      { cast: false }
    )
  );

  // The lanterns of those who line the avenue
  const held = AVENUE.map((c) => mat4(c.x + Math.sin(c.ry) * 0.5, P + c.y + 1.36, c.z + Math.cos(c.ry) * 0.5, 0.4, 0.62));
  outside.add(
    instances(new THREE.CylinderGeometry(0.33, 0.27, 0.72, 6, 1, true), m.paperLantern, held, { cast: false }),
    instances(
      merged(
        new THREE.CylinderGeometry(0.16, 0.4, 0.13, 6).translate(0, 0.42, 0),
        new THREE.CylinderGeometry(0.29, 0.2, 0.09, 6).translate(0, -0.4, 0),
        new THREE.TorusGeometry(0.1, 0.018, 6, 16).translate(0, 0.56, 0)
      ),
      gold,
      held,
      { cast: false }
    ),
    instances(tassel.clone().scale(0.6, 0.6, 0.6).translate(0, -0.42, 0), tasselMat, held, { cast: false })
  );

  // Plum trees in bloom, framing the view
  const twigs: THREE.Matrix4[] = [];
  const blooms: THREE.Matrix4[] = [];
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number, lean: number) => {
    const to = from.clone().addScaledVector(dir, len);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    twigs.push(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new THREE.Vector3(rad, len * 1.06, rad)));
    if (depth <= 2)
      for (let i = 0; i < (high ? 5 : 3); i++) {
        const at = from.clone().lerp(to, rnd());
        at.add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.24));
        blooms.push(mat4(at.x, at.y, at.z, rnd() * 6, 0.6 + rnd() * 0.8, rnd() * 6, rnd() * 6));
      }
    if (!depth) return;
    const kids = depth > 4 ? 2 : 2 + (rnd() > 0.45 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const d = dir
        .clone()
        .add(new THREE.Vector3((rnd() - 0.5) * 1.5 + lean, (rnd() - 0.32) * 0.8, (rnd() - 0.5) * 1.5))
        .normalize();
      grow(to, d, len * (0.68 + rnd() * 0.2), rad * 0.68, depth - 1, lean * 0.8);
    }
  };
  grow(new THREE.Vector3(-14.6, G, 32), new THREE.Vector3(0.18, 1, 0.1).normalize(), 2.9, 0.3, 6, 0.3);
  grow(new THREE.Vector3(14.8, G, 30), new THREE.Vector3(-0.2, 1, 0.1).normalize(), 3, 0.3, 6, -0.3);
  const flower = document.createElement('canvas');
  flower.width = flower.height = 64;
  {
    const c = flower.getContext('2d')!;
    c.translate(32, 32);
    for (let k = 0; k < 5; k++) {
      c.save();
      c.rotate((k * Math.PI * 2) / 5);
      c.beginPath();
      c.ellipse(0, -16, 11, 14, 0, 0, 7);
      c.fillStyle = k % 2 ? '#ffb3b8' : '#ffc9c9';
      c.fill();
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, 6, 0, 7);
    c.fillStyle = '#ffd98a';
    c.fill();
  }
  const flowerMap = new THREE.CanvasTexture(flower);
  flowerMap.colorSpace = THREE.SRGBColorSpace;
  outside.add(
    instances(new THREE.CylinderGeometry(0.72, 1, 1, 7), soot, twigs, { cast: false }),
    instances(
      new THREE.PlaneGeometry(0.23, 0.23),
      cutout({
        map: flowerMap,
        alphaTest: 0.4,
        roughness: 0.8,
        color: '#ff8f96',
        emissive: '#7a1a24',
        emissiveIntensity: 0.35
      }),
      blooms,
      { cast: false }
    ),
    fx.drift({
      count: high ? 170 : 70,
      box: [38, 15, 40],
      center: [0, 4, 30],
      velocity: [0.55, -0.62, 0.25],
      sway: 0.5,
      size: 0.13,
      color: [0.95, 0.3, 0.32],
      opacity: 0.95,
      petals: true
    })
  );

  return {
    group: outside,
    /** Apart: they are seen from the hall as well. */
    doors,
    court,
    beyond,
    /** `open`: 0 closed, 1 wide open. */
    update(t: number, open: number, glare: number, camera: THREE.Camera) {
      const angle = open * 1.72;
      leftLeaf.rotation.y = angle;
      rightLeaf.rotation.y = -angle;
      through.uniforms.uOpen.value = open;
      through.uniforms.uFade.value = glare;
      hanging.forEach((h, i) => {
        h.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.035;
        h.rotation.x = Math.sin(t * 0.7 + i * 2.3) * 0.03;
      });
      for (const f of fires) f.rotation.y = Math.atan2(camera.position.x - f.position.x, camera.position.z - f.position.z);
      sky.position.copy(camera.position);
    }
  };
}
