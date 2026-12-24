import { AUDIENCE, OPENS, RESTS, type Frame } from './film';
import { BLOCK_IDS, BLOCKS, END, FROM, type BlockId } from './stations';

/** The walk: `u` (see stations.ts) → where the visitor stands and looks. */

export type View = {
  x: number;
  y: number;
  z: number;
  /** 0 looks toward the throne (-z), +π/2 to the left (-x). */
  yaw: number;
  pitch: number;
  /** 0..1: the subject steps aside, to leave room for the words. */
  aside: number;
  /** Metres to step back on an upright screen, which sees less from side to side. */
  back: number;
  /** Degrees the lens takes in, from top to bottom of a wide screen. */
  fov: number;
};
const PARTS = ['x', 'y', 'z', 'yaw', 'pitch', 'aside', 'back', 'fov'] as const;
/** The usual lens. */
const LENS = 43;

type Key = [u: number, view: View];

const deg = Math.PI / 180;
/** Looking at a point. */
const toward = (u: number, pos: [number, number, number], look: [number, number, number], aside = 0, fov = LENS): Key => {
  const [dx, dy, dz] = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]];
  return [
    u,
    { x: pos[0], y: pos[1], z: pos[2], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), aside, back: 0, fov }
  ];
};
/** What the film shows, at the moment it starts or stops. */
const framed = (u: number, { pos, look, fov }: Frame, aside = 0) => toward(u, pos, look, aside, fov);
/** Walking, looking `yaw` degrees to the left and `pitch` degrees up. */
const step = (u: number, x: number, z: number, yaw: number, { y = 3.45, pitch = 1, aside = 0, back = 0, fov = LENS } = {}): Key => [
  u,
  { x, y, z, yaw: yaw * deg, pitch: pitch * deg, aside, back, fov }
];

const { hall, gallery, crossing, study, throne } = FROM;
const KEYS: Key[] = [
  // The courtyard and the gate
  toward(0, [0, -0.1, 48], [0, 9.6, 0]),
  toward(0.72, [0, -0.4, 32], [0, 10.2, 0]),
  toward(1.24, [0, -0.35, 20], [0, 9.6, -2]),
  // Up the three flights of steps
  toward(1.56, [0, 0.55, 15], [0, 8.4, -4]),
  toward(1.94, [0, 1.95, 10.2], [0, 7.2, -8]),
  toward(2.34, [0, 3.05, 5.4], [0, 5.9, -14]),
  toward(hall - 0.28, [0, 3.1, 0.2], [0, 6.2, -14], 0, 50),
  // The great hall: in the middle of it, one follows someone who has come before the giant
  step(hall + 0.15, 0.2, -8.4, 0, { y: 3.2, pitch: 5, fov: 47.5 }),
  framed(hall + 0.6, OPENS),
  framed(hall + 0.9, RESTS, 1),
  framed(hall + 1.7, RESTS, 1),
  // Into the gallery, between the cloths on the left
  step(gallery, -1.0, -21.9, 40),
  step(gallery + 0.34, -5.9, -22.8, 84),
  step(gallery + 0.65, -11.8, -23, 90),
  step(gallery + 0.95, -13.0, -17.35, 90, { aside: 1 }),
  step(gallery + 1.75, -13.4, -17.45, 90, { aside: 1 }),
  step(gallery + 2.12, -13.5, -13.1, 118, { aside: 0.5 }),
  step(gallery + 2.55, -13.0, -8.3, 90, { aside: 1 }),
  step(gallery + 3.35, -13.4, -8.35, 90, { aside: 1 }),
  step(gallery + 3.75, -14.6, -12.6, 42, { aside: 0.5 }),
  step(gallery + 4.15, -15.9, -17.9, 0, { aside: 1 }),
  step(gallery + 4.95, -15.9, -18.4, 0, { aside: 1 }),
  // Out by the same way, across the hall: the giant passes by on the left
  step(gallery + 5.25, -15.0, -22.0, -48),
  step(crossing + 0.1, -12.3, -23, -84),
  step(crossing + 0.32, -8.6, -23, -76),
  step(crossing + 0.7, -1.2, -23, -46, { pitch: 5 }),
  step(crossing + 1.1, 6.2, -23, -72),
  step(study + 0.35, 12.0, -23, -90),
  // The study: the seals, then the writing table
  step(study + 0.75, 14.6, -23.15, -90, { aside: 1, back: 0.6 }),
  step(study + 1.65, 15.0, -23.2, -90, { aside: 1, back: 1 }),
  step(study + 2.25, 15.7, -26.2, 0, { y: 3.75, pitch: -12, aside: 1, back: 1.2 }),
  step(study + 3.25, 15.6, -26.55, 0, { y: 3.8, pitch: -14, aside: 1, back: 1.2 }),
  // Out again, and to the foot of the stairs
  step(throne - 0.45, 13.4, -29.0, 26, { pitch: -1 }),
  step(throne - 0.12, 12.7, -32.1, 66),
  step(throne + 0.15, 10.4, -33, 84),
  step(throne + 0.45, 5.2, -33, 62, { pitch: 4 }),
  step(throne + 0.72, 1.6, -33.5, 18, { y: 3.2, pitch: 10 }),
  framed(throne + 1, AUDIENCE, 1),
  framed(END, AUDIENCE, 1)
];

/** Monotone cubic (Fritsch–Carlson): it never swings past a key, so never through a wall. */
const SLOPES = PARTS.map((part) => {
  const v = KEYS.map(([, view]) => view[part]);
  const u = KEYS.map(([at]) => at);
  const d = v.slice(1).map((b, i) => (b - v[i]!) / (u[i + 1]! - u[i]!));
  const m = v.map((_, i) => {
    if (i === 0 || i === v.length - 1) return 0; // start and stop gently
    const [a, b] = [d[i - 1]!, d[i]!];
    if (a * b <= 0) return 0;
    const [ha, hb] = [u[i]! - u[i - 1]!, u[i + 1]! - u[i]!];
    return (3 * (ha + hb)) / ((2 * hb + ha) / a + (hb + 2 * ha) / b);
  });
  return m;
});

const blank = (): View => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, aside: 0, back: 0, fov: LENS });

export function viewAt(u: number, out: View = blank()): View {
  const at = Math.min(END, Math.max(0, u));
  let i = 0;
  while (i < KEYS.length - 2 && at > KEYS[i + 1]![0]) i++;
  const [ua, a] = KEYS[i]!;
  const [ub, b] = KEYS[i + 1]!;
  const h = ub - ua;
  const t = (at - ua) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  PARTS.forEach((part, k) => {
    out[part] =
      (2 * t3 - 3 * t2 + 1) * a[part] +
      (t3 - 2 * t2 + t) * h * SLOPES[k]![i]! +
      (3 * t2 - 2 * t3) * b[part] +
      (t3 - t2) * h * SLOPES[k]![i + 1]!;
  });
  return out;
}

/** Without motion, or without the 3D, the visitor goes from one view to the next: the one whose words come up. */
export function viewOf(u: number): BlockId {
  let best: BlockId = 'title';
  let near = Infinity;
  for (const id of BLOCK_IDS) {
    const [from, to] = BLOCKS[id];
    const away = u < from ? from - u : u > to ? u - to : 0;
    if (away < near) {
      near = away;
      best = id;
    }
  }
  return best;
}
export const stillAt = (u: number) => BLOCKS[viewOf(u)][0];
