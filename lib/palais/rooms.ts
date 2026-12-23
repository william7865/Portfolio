/** The floor plan, in metres. The visitor walks toward -z; the gate is at z = 0. */

/** Height of the terrace, and of every floor inside. */
export const TERRACE = 1.2;

/** The courtyard, and the three terraces one climbs to the gate: how far each one comes forward, and its height. */
export const GROUND = -2.6;
const RISE = (TERRACE - GROUND) / 3;
export const TIERS = [
  { front: 5.2, half: 27.5, y: TERRACE },
  { front: 9.8, half: 31.5, y: TERRACE - RISE },
  { front: 14.4, half: 35.5, y: TERRACE - 2 * RISE }
];
/** A flight of steps: their number, how deep each one is, and how wide they all are. */
export const STAIR = { steps: 7, tread: 0.4, wide: 9.4 };
/** Height of the ground at `z`, on the way to the gate. */
export function groundAt(z: number): number {
  let y = TERRACE;
  for (const t of TIERS) if (z > t.front) y -= RISE * Math.min(1, (z - t.front) / (STAIR.steps * STAIR.tread));
  return y;
}

type Room = { x: [number, number]; z: [number, number]; height: number };

export const ROOMS = {
  hall: { x: [-11.45, 11.45], z: [-49, 0], height: 19 },
  gallery: { x: [-19.9, -11.9], z: [-25, -6], height: 8.6 },
  study: { x: [11.9, 19.9], z: [-34.5, -21.5], height: 8.6 }
} satisfies Record<string, Room>;

export type SideRoom = 'gallery' | 'study';

/** Openings behind the cloths of the hall, each between two columns. */
export const DOORS: { room: SideRoom; side: -1 | 1; z: number }[] = [
  { room: 'gallery', side: -1, z: -23 },
  { room: 'study', side: 1, z: -23 },
  { room: 'study', side: 1, z: -33 }
];
export const DOOR = { w: 2.4, h: 3.9 };

/** The three paintings: each one is met face to face. `ry` turns them toward the visitor. */
export const PAINTINGS = [
  { x: -19.54, z: -17.4, ry: Math.PI / 2 },
  { x: -19.54, z: -8.3, ry: Math.PI / 2 },
  { x: -15.9, z: -24.64, ry: 0 }
];
/** Middle of the picture above the floor, and size of the picture itself. */
export const PAINTING = { y: 2.55, w: 3.2, h: 2 };

/** The cabinet of seals, against the far wall of the study, facing its first door. */
export const RACK = { x: 19.62, z: -23.2, w: 3.3 };
/** The writing table, long side toward the visitor. */
export const DESK = { x: 15.9, z: -29.6, w: 3.4, d: 1.3, y: 0.95 };

/** The columns of the hall: a line on each side, before its cloths. */
export const COLUMNS = { x: 9.7, rows: [-3.5, -11.5, -19.5, -27.5, -35.5, -43.5, -51.5] };

/** The screen of cracked ice across the study, and the round gate in it: its width where one's feet pass. */
const SCREEN = { z: -28, x: 14.8, w: 3 };
/** What stands on the floor of the side rooms (tools/palais/rooms), seen from above: middle, then size. */
const FURNITURE: [x: number, z: number, w: number, d: number][] = [
  // Gallery: tables under the paintings, vases and incense before the windows (the step along the walls is behind them)
  [-19.25, -8.3, 1.3, 2.2], [-19.25, -17.4, 1.3, 2.2], [-15.9, -24.35, 5.6, 1.3], [-19.15, -12.6, 1.5, 2.4], [-19.2, -22.3, 1.4, 2.6],
  // Study: cabinets, tea table and stools, writing table and its chair, bookshelves, vase
  [RACK.x, RACK.z, 0.65, RACK.w], [19.35, -26.4, 1.1, 2.9], [17.7, -26.55, 1.7, 2],
  [DESK.x, DESK.z, DESK.w, DESK.d], [16, -30.82, 0.8, 0.7], [19.65, -31.35, 0.5, 5.4], [18.75, -33.45, 0.5, 0.5]
];

export type Place = 'court' | 'hall' | 'gallery' | 'study' | 'door';

/** Where a person `margin` metres wide around (x, z) stands; null inside a wall or a piece of furniture. */
export function standing(x: number, z: number, margin = 0): Place | null {
  // The gate: a doorway 5.6 m wide in a wall half a metre thick
  if (z > 0.6) return 'court';
  if (z > -0.6) return Math.abs(x) < 2.8 - margin ? 'hall' : null;

  for (const d of DOORS) {
    const [a, b] = d.side < 0 ? [ROOMS.gallery.x[1], ROOMS.hall.x[0]] : [ROOMS.hall.x[1], ROOMS.study.x[0]];
    if (x > a - margin && x < b + margin) return doorway(x, z, margin);
  }
  const inside = (r: Room) => x >= r.x[0] + margin && x <= r.x[1] - margin && z >= r.z[0] + margin && z <= r.z[1] - margin;
  if (inside(ROOMS.hall)) {
    for (const cz of COLUMNS.rows) if (Math.hypot(Math.abs(x) - COLUMNS.x, z - cz) < 0.9 + margin) return null;
    return 'hall';
  }
  if (FURNITURE.some(([fx, fz, w, d]) => Math.abs(x - fx) < w / 2 + margin && Math.abs(z - fz) < d / 2 + margin)) return null;
  if (inside(ROOMS.gallery)) return 'gallery';
  if (inside(ROOMS.study)) return Math.abs(z - SCREEN.z) < 0.1 + margin && Math.abs(x - SCREEN.x) > SCREEN.w / 2 - margin ? null : 'study';
  return null;
}

function doorway(x: number, z: number, margin: number): Place | null {
  const side = Math.sign(x);
  return DOORS.some((d) => d.side === side && Math.abs(z - d.z) < DOOR.w / 2 - margin) ? 'door' : null;
}
