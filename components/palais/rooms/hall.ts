import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CANDLES, COLUMN_ROWS, DOOR, DOORS, NAVE, TERRACE } from '@/lib/palais/rooms';
import type { Actor } from '../actor';
import { instances, lathe, mat4, merged, Pile, plain, solo, std } from '../build';
import * as fx from '../effects';
import { GlossyFloor } from '../GlossyFloor';
import { carved, type Workshop } from '../materials';
import { matterProps } from '../relief';
import type { Sculpted } from '../sculpted';
import * as tex from '../textures';
import { beam, brackets } from '../timber';
import { buildThrone, candelabra, columnDragon } from '../throne';

/** The great hall, and the throne at its far end. */

const P = TERRACE;
const HALL_END = -49;
const H = 9.6; // floor to ceiling, in the aisles
const N = NAVE.height; // and in the nave between them
const LEN = -HALL_END;

/** This one has the study behind it, not the night. */
const STUDY_WINDOW = -28;

/** A doorway in the side wall: its frame, its lintel, and plain panels up to the columns of the bay. */
function sideDoor(p: Pile, { lacquer, lacquerDark, gold, goldChased }: Workshop['m'], d: number, z: number) {
  const { w, h } = DOOR;
  p.box(lacquerDark, 0.3, H + 0.25 - h, w + 0.2, d * 11.6, P + h + 0.05 + (H + 0.25 - h) / 2, z);
  for (const e of [-1, 1]) {
    p.box(lacquer, 0.66, h + 0.3, 0.3, d * 11.6, P + (h + 0.3) / 2, z + e * (w / 2 + 0.15));
    // The reveal: chased gold in a lacquer frame, seen from close as one walks through
    p.box(lacquerDark, 0.68, h, 0.05, d * 11.6, P + h / 2, z + e * (w / 2 + 0.01));
    p.box(goldChased, 0.4, h - 0.7, 0.05, d * 11.6, P + h / 2, z + e * (w / 2));
    for (const x of [-0.33, 0.33]) p.box(gold, 0.05, h, 0.06, d * 11.6 + x, P + h / 2, z + e * (w / 2 + 0.01));
    const mid = z + e * (w / 2 + 0.3 + 0.4);
    p.box(lacquer, 0.2, h, 0.74, d * 11.42, P + h / 2, mid);
    for (const y of [0.3, 1.3, h - 0.35]) p.box(gold, 0.22, 0.04, 0.6, d * 11.4, P + y, mid);
  }
  p.box(lacquer, 0.7, 0.42, w + 1.2, d * 11.6, P + h + 0.21, z);
  p.box(goldChased, 0.74, 0.16, w + 0.9, d * 11.6, P + h + 0.21, z);
  p.box(lacquer, 0.2, 2, 4.3, d * 11.42, P + h + 1.5, z);
  for (const y of [0.75, 2.2]) p.box(gold, 0.22, 0.05, 3.9, d * 11.4, P + h + y, z);
}

export async function buildHall({ high, m, art, kit, glow, pause }: Workshop, actor: Actor, seat: Sculpted, drawDisc: Awaited<ReturnType<typeof tex.throneDisc>>) {
  const { lacquer, lacquerDark, gold, goldChased, goldBand, goldScales, cuff, painted, bronze, rug, jade, azure } = m;
  const { warmPaper, coolPaper, paperLantern, lattice, tassel, tasselMat } = m;
  const [woodC, woodN, woodA] = m.wood;
  const hall = new THREE.Group();

  const floor = new GlossyFloor(
    new THREE.PlaneGeometry(23, LEN).rotateX(-Math.PI / 2),
    std({
      map: woodC,
      normalMap: woodN,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: woodA,
      roughness: 0.4,
      color: '#a06a48',
      envMapIntensity: 0.2
    }),
    { resolution: high ? 720 : 360, strength: 1.5, ripple: 0.022, blur: 0.02 }
  );
  floor.position.set(0, P + 0.005, -LEN / 2);
  hall.add(floor);

  // The carpet that leads to him, up to the first step
  const carpet = carved(tex.runner(art, ['#7d110b', '#971a10', '#10203f']), 0.8);
  const LONG = 38.6;
  for (const t of [carpet.map, carpet.normalMap, carpet.roughnessMap]) {
    t!.wrapS = t!.wrapT = THREE.RepeatWrapping;
    t!.repeat.set(1, LONG / 4.6);
  }
  const way = solo(new THREE.PlaneGeometry(2.7, LONG).rotateX(-Math.PI / 2), carpet);
  way.position.set(0, P + 0.02, -1.6 - LONG / 2);
  way.receiveShadow = true;
  hall.add(way);

  // Columns: those of the nave go up to its own ceiling
  const rows = COLUMN_ROWS;
  const { x: X } = NAVE;
  const base = lathe([[0.86, 0], [0.9, 0.08], [0.86, 0.16], [0.72, 0.2], [0.78, 0.3], [0.74, 0.4], [0.56, 0.46], [0.53, 0.52]], 36);
  for (const [x, tall, k] of [[X, N, 1.2], [9.3, H, 1]] as const) {
    const at = (y: number) => rows.flatMap((z) => [-x, x].map((c) => mat4(c, P + y, z, 0, [k, 1, k])));
    const still = { cast: false };
    hall.add(
      instances(new THREE.CylinderGeometry(0.46, 0.5, tall, 36).translate(0, tall / 2, 0), lacquer, at(0), still),
      instances(base, goldBand, at(0), still),
      instances(new THREE.CylinderGeometry(0.505, 0.545, 1.5, 40, 1, true).translate(0, 1.2, 0), cuff, at(0), still),
      instances(new THREE.CylinderGeometry(0.5, 0.52, 1.2, 40, 1, true).rotateX(Math.PI), cuff, at(tall - 1.5), still),
      instances(new THREE.TorusGeometry(0.5, 0.05, 8, 36).rotateX(Math.PI / 2), gold, at(tall - 0.9), still)
    );
  }

  // Ceilings: painted coffers in a real grid of beams, low over the aisles, high over the nave
  const grid = new Pile();
  const CELL = 1.28;
  const down = Math.round(LEN / CELL);
  for (const [x0, x1, y] of [[-11.5, -X, H], [X, 11.5, H], [-X, X, N]] as const) {
    const w = x1 - x0;
    const n = Math.round(w / CELL);
    const panel = solo(new THREE.PlaneGeometry(w, LEN).rotateX(Math.PI / 2), carved(tex.coffer(art, [n, down])));
    panel.position.set((x0 + x1) / 2, P + y + 0.22, -LEN / 2);
    hall.add(panel);
    for (let i = 0; i <= n; i++) grid.box(lacquerDark, 0.13, 0.26, LEN, x0 + (i * w) / n, P + y + 0.1, -LEN / 2);
    for (let i = 0; i <= down; i++) grid.box(lacquerDark, w, 0.26, 0.13, (x0 + x1) / 2, P + y + 0.1, -i * CELL);
  }
  grid.into(hall, { cast: false, receive: false });

  // Beams across, and from column to column
  const bays = rows.slice(1).map((z) => z + 2.5);
  hall.add(
    instances(
      beam(4),
      painted,
      rows.flatMap((z) => [
        ...[-1, 1].map((d) => mat4(d * 6.95, P + H - 0.36, z, 0, [4.7, 1, 1])),
        mat4(0, P + N - 0.4, z, 0, [2 * X, 1.15, 1.2])
      ]),
      { cast: false }
    ),
    instances(
      beam(1),
      painted,
      [-9.3, -X, X, 9.3].flatMap((x) => bays.flatMap((z) => [H, ...(Math.abs(x) < 5 ? [N - 0.05] : [])].map((y) => mat4(x, P + y - 0.36, z, Math.PI / 2, [4.2, 1, 0.9])))),
      { cast: false }
    )
  );

  // Above the aisles, the walls of the nave: a chased frieze, then high windows full of moonlight
  const upper = new Pile(high);
  const high1 = H + 1.35;
  const highH = 3.3;
  const panes: THREE.Matrix4[] = [];
  for (const d of [-1, 1])
    for (const z of [-2.9, ...bays, rows.at(-1)! - 2.5, rows.at(-1)! - 6.2]) {
      const x = d * (X + 0.12);
      upper.box(lacquerDark, 0.16, 1.3, 5, x + d * 0.1, P + H + 0.6, z);
      upper.box(goldChased, 0.2, 0.62, 3.7, x, P + H + 0.62, z);
      for (const y of [0.2, 1.02]) upper.box(gold, 0.24, 0.05, 4.1, x, P + H + y, z);
      for (const y of [high1 - 0.06, high1 + highH + 0.06]) upper.box(lacquer, 0.3, 0.16, 4.4, x, P + y, z);
      for (const e of [-1, 0, 1]) upper.box(lacquer, 0.26, highH, e ? 0.24 : 0.12, x, P + high1 + highH / 2, z + e * 2.05);
      upper.box(lacquerDark, 0.16, N - high1 - highH, 5, x + d * 0.1, P + (N + high1 + highH) / 2, z);
      for (const e of [-1, 1]) panes.push(mat4(x + d * 0.1, P + high1 + highH / 2, z + e * 1.02, d > 0 ? -Math.PI / 2 : Math.PI / 2, [1.95, highH, 1]));
    }
  upper.into(hall, { cast: false, receive: false });
  hall.add(
    instances(new THREE.PlaneGeometry(1, 1), m.coolPaper, panes, { cast: false }),
    instances(lattice, lacquerDark, panes.map((p) => p.clone().multiply(mat4(0, 0, 0.07, 0, [1, 1, 0.08]))), { cast: false })
  );
  // Brackets under the high ceiling, those of the columns larger
  const sets = [-1, 1].flatMap((d) =>
    bays.flatMap((z) => [-1.6, 0, 1.6].map((e) => mat4(d * (X - 0.05), P + N - 1.55, z + e, -d * (Math.PI / 2), 0.86)))
  );
  for (const [mat, g] of brackets({ azure, jade, gold })) hall.add(instances(g, mat, sets, { cast: false }));

  // Side walls, windows: moonlight on the right, lamplight on the left
  const walls = new Pile(high);
  const wins: { cool: THREE.Matrix4[]; warm: THREE.Matrix4[] } = { cool: [], warm: [] };
  for (const d of [-1, 1]) {
    // The wall runs from one door to the next, and over them
    let from = 0;
    const doors = DOORS.filter((o) => o.side === d).sort((a, b) => b.z - a.z);
    for (const to of [...doors.map((o) => o.z + DOOR.w / 2 + 0.1), -LEN]) {
      walls.box(lacquerDark, 0.3, H + 0.6, from - to, d * 11.6, P + H / 2, (from + to) / 2);
      from = to - DOOR.w - 0.2;
    }
    for (const { z } of doors) sideDoor(walls, m, d, z);
    for (let i = 0; i < 9; i++) {
      const z = -3 - i * 5;
      walls.box(lacquer, 0.34, H, 0.4, d * 11.4, P + H / 2, z - 2.5);
      if (doors.some((o) => o.z === z)) continue;
      walls.box(lacquer, 0.2, 1.4, 4.3, d * 11.4, P + 0.8, z);
      walls.box(gold, 0.22, 0.05, 3.9, d * 11.38, P + 1.3, z);
      walls.box(gold, 0.22, 0.05, 3.9, d * 11.38, P + 0.3, z);
      walls.box(gold, 0.26, 0.09, 4.4, d * 11.36, P + 6.35, z);
      // Lamplight on the left, moonlight on the right, but for the window of the study
      wins[d > 0 && z !== STUDY_WINDOW ? 'cool' : 'warm'].push(mat4(d * 11.42, P + 3.95, z, d > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
  }
  // Inner face of the gate wall, and the back wall
  const LINTEL = 8.2;
  walls.box(lacquerDark, 23, N + 0.6 - LINTEL, 0.2, 0, P + (N + 0.6 + LINTEL) / 2, -0.45);
  for (const d of [-1, 1]) walls.box(lacquerDark, 7.7, LINTEL, 0.2, d * 7.65, P + LINTEL / 2, -0.45);
  walls.box(lacquerDark, 23, N + 0.6, 0.3, 0, P + N / 2, HALL_END);
  walls.into(hall, { cast: false });
  const pane = new THREE.PlaneGeometry(4.1, 4.5);
  hall.add(
    instances(pane, coolPaper, wins.cool, { cast: false }),
    instances(pane, warmPaper, wins.warm, { cast: false }),
    instances(
      lattice,
      lacquerDark,
      [...wins.cool, ...wins.warm].map((m) => m.clone().multiply(mat4(0, 0, 0.07, 0, [4.1, 4.5, 0.08]))),
      { cast: false }
    )
  );
  for (let i = 0; i < 8; i++)
    for (const dz of high ? [-0.8, 0.8] : [0]) {
      const z = -8 - i * 5;
      if (z === STUDY_WINDOW || DOORS.some((o) => o.side > 0 && o.z === z)) continue;
      const s = fx.shaft('#6f95e8', high ? 0.3 : 0.45);
      s.position.set(11.2, P + 6.3, z + dz);
      hall.add(s);
    }

  // Moonlight falls across the nave from the high windows
  for (const [i, z] of bays.entries()) {
    if (!high && i % 2) continue;
    const s = fx.shaft('#7ba2f0', high ? 0.2 : 0.3, { tall: 3.4, drop: N - 1, far: 9.6 });
    s.position.set(X, P + high1 + highH, z - 0.4);
    hall.add(s);
  }

  // Lanterns, hung in a shallow vault along the nave
  const lamps: THREE.Matrix4[] = [];
  for (const [x, y] of [[-2.7, 8.5], [-1.35, 9.7], [1.35, 9.7], [2.7, 8.5], [-6.9, 6.8], [6.9, 6.8]] as const)
    for (let i = 0; i < 21; i++) {
      const z = -3.2 - i * 1.68;
      if (Math.abs(x) > 5 && (i % 2 || rows.some((r) => Math.abs(r + 0.35 - z) < 0.8))) continue;
      lamps.push(mat4(x, P + y - 0.25 + (i % 2) * 0.22, z, (i * 0.7) % 1));
    }
  hall.add(
    instances(new THREE.CylinderGeometry(0.33, 0.27, 0.72, 6, 1, true), paperLantern, lamps, { cast: false }),
    instances(
      mergeGeometries([
        plain(new THREE.CylinderGeometry(0.16, 0.4, 0.13, 6).translate(0, 0.42, 0)),
        plain(new THREE.CylinderGeometry(0.29, 0.2, 0.09, 6).translate(0, -0.4, 0)),
        plain(new THREE.CylinderGeometry(0.012, 0.012, 6, 4).translate(0, 3.4, 0))
      ]),
      gold,
      lamps,
      { cast: false }
    ),
    instances(tassel.clone().scale(0.42, 0.42, 0.42).translate(0, -0.42, 0), tasselMat, lamps, { cast: false })
  );

  await pause();
  // Silk banners in the aisles, taller ones between the columns of the nave, candles along it
  const silk = std({ ...matterProps(tex.apron(art), 0.8), side: THREE.DoubleSide });
  const tall = rows.flatMap((z) => [-1, 1].map((d) => [d * (X - 1.22), z + 0.1] as const));
  const [BW, BH] = [1.25, 5.2];
  hall.add(
    instances(new THREE.PlaneGeometry(BW, BH).rotateZ(Math.PI), silk, tall.map(([x, z]) => mat4(x, P + N - 1.15 - BH / 2, z)), { cast: false }),
    instances(
      merged(
        new THREE.CylinderGeometry(0.05, 0.05, BW + 0.3, 12).rotateZ(Math.PI / 2).translate(0, BH / 2, 0),
        new THREE.CylinderGeometry(0.05, 0.05, BW + 0.3, 12).rotateZ(Math.PI / 2).translate(0, -BH / 2, 0),
        ...[-1, 1].flatMap((d) => [-1, 1].map((e) => new THREE.SphereGeometry(0.09, 12, 8).translate(d * (BW / 2 + 0.18), (e * BH) / 2, 0)))
      ),
      gold,
      tall.map(([x, z]) => mat4(x, P + N - 1.15 - BH / 2, z)),
      { cast: false }
    ),
    instances(
      new THREE.PlaneGeometry(1.2, 3.6).rotateZ(Math.PI),
      silk,
      rows.flatMap((z) => [mat4(-6.95, P + H - 2.55, z + 0.35), mat4(6.95, P + H - 2.55, z + 0.35)]),
      { cast: false }
    ),
    instances(
      new THREE.CylinderGeometry(0.035, 0.035, 1.42, 10).rotateZ(Math.PI / 2),
      gold,
      rows.flatMap((z) => [-6.95, 6.95].flatMap((x) => [mat4(x, P + H - 0.75, z + 0.35), mat4(x, P + H - 4.35, z + 0.35)])),
      { cast: false }
    ),
    candelabra(
      CANDLES.filter((_, i) => high || i % 2).map(([x, z]) => mat4(x, P, z, 0, 1.15)),
      gold,
      high
    )
  );

  await pause();
  // Dragons on the last three pairs of columns, those on the right mirrored
  const coiled = columnDragon(kit, high);
  const coils = rows.slice(5).map((z) => mat4(-4.6, P, z));
  for (const d of [1, -1])
    for (const [g, m] of [[coiled.scales, goldScales], [coiled.rest, kit.material]] as const) {
      const mesh = instances(g, m, coils, { cast: false });
      mesh.scale.x = d;
      hall.add(mesh);
    }

  await pause();
  const throne = buildThrone({
    actor, seat, art, high, floor: P, tz: -44, disc: drawDisc(art), gold, goldChased, goldScales, kit, lacquer, bronze, rug
  });
  hall.add(
    throne.group,
    fx.drift({
      count: high ? 320 : 130,
      box: [18, 8, 44],
      center: [0, P + 4.2, -23],
      velocity: [0.05, 0.09, 0.03],
      sway: 0.35,
      size: 0.045,
      color: [2.4, 1.5, 0.6],
      opacity: 0.85,
      sprite: glow
    })
  );

  return { group: hall, floor, throne };
}
