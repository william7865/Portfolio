import type { Steps } from './entrance';
import { CANDLES, groundAt, TERRACE, TIERS } from './rooms';

/**
 * The court: who waits in the great hall, where, and when each of them kneels.
 * No 3D in here.
 */

export type Rank = 'minister' | 'official' | 'servant';
export type Courtier = {
  x: number;
  z: number;
  /** Above the floor of the hall: 0, or on the dais. */
  y: number;
  /** 0 looks toward the gate, π toward the throne. */
  ry: number;
  rank: Rank;
  /** Metres from the throne: news of the emperor travels. */
  far: number;
};

const THRONE = -44;
export const DAIS = 1.2;
const facing = (x: number, z: number, toX: number, toZ: number) => Math.atan2(toX - x, toZ - z);

/** Two files on each side of the carpet, open where the visitor passes: the gallery, the study, the way to the throne. */
const FILE = { inner: 2.75, outer: 3.75 };
const INNER = [-11.9, -13.15, -14.4, -15.65, -16.9, -18.15, -19.4, -26.6, -27.85, -29.1, -30.35, -36.1, -37.35, -38.6, -39.85];
const OUTER = [-11.75, -14.25, -16.75, -19.25, -26.75, -29.25, -36.75, -39.25];

const file = (zs: number[], x: number, rank: Rank): Courtier[] =>
  zs.flatMap((z) =>
    [-1, 1].map((side) => ({ x: side * x, z, y: 0, rank, far: THRONE - z < 0 ? z - THRONE : 0, ry: facing(side * x, z, 0, z - x * 0.85) }))
  );

export const COURT: Courtier[] = [
  ...file(INNER, FILE.inner, 'minister'),
  ...file(OUTER, FILE.outer, 'official'),
  // Those who serve him, on either side of the throne
  ...[-1, 1].flatMap((side) =>
    [3.35, 4.6].map((x) => ({ x: side * x, z: THRONE + 1.02, y: DAIS, rank: 'servant' as const, far: 1, ry: facing(side * x, THRONE + 1.02, 0, THRONE) }))
  )
];

/** Those who light the way outside, lantern in hand: along the avenue, up the steps, at the gate. */
export const AVENUE: Courtier[] = [
  ...[43, 37.5, 32, 26.5, 21].map((z) => [3.7, z] as const),
  [5.75, TIERS[2]!.front - 0.95] as const,
  [5.75, TIERS[0]!.front - 0.95] as const
].flatMap(([x, z]) => [-1, 1].map((side) => ({ x: side * x, z, y: groundAt(z) - TERRACE, ry: facing(side * x, z, 0, z + 1.2), rank: 'servant' as const, far: 60 })));

/** Room one of them takes, bowed to the ground. */
export const ROOM = 0.45;
/** Whether someone may stand there: clear of the candles. */
export const clearOfCandles = (c: Courtier) => c.y > 0 || CANDLES.every(([x, z]) => Math.hypot(c.x - x, c.z - z) > ROOM + 0.4);

/** Seconds into their gesture (tools/palais/court): standing, on their knees, forehead to the ground. */
export const STANDS = 0;
export const KNEELS = 2;
export const BOWS = 4.2;

const line = (e: number, a: number, b: number, from: number, to: number) => from + (to - from) * Math.min(1, Math.max(0, (e - a) / (b - a)));

/**
 * How far into the gesture someone `far` metres from the throne is.
 *
 * @param e seconds since the emperor set off, negative while he is away
 */
export function gestureAt(e: number, far: number, { walk, pause, sitting }: Steps): number {
  if (e < 0) return STANDS;
  const seated = walk + pause + sitting;
  // The first to see him go down first, and the wave runs to the gate; so does the leave to rise
  const down = 0.7 + far * 0.075;
  const deep = Math.max(down + 2.2, walk - 4.3 + far * 0.05);
  const rise = seated + 0.9 + far * 0.06;
  if (e >= rise) return line(e, rise, rise + 2.4, BOWS, KNEELS);
  if (e >= deep) return line(e, deep, deep + 2.1, KNEELS, BOWS);
  return line(e, down, down + 1.9, STANDS, KNEELS);
}

/** How low they bend as the visitor walks by, `away` metres from them: radians. */
export function greeting(away: number): number {
  const k = Math.min(1, Math.max(0, (6 - away) / 3.6));
  return 0.46 * k * k * (3 - 2 * k);
}
