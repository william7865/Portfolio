import type { Courtier } from './court';
import { COLUMNS, TERRACE as P } from './rooms';

/**
 * The great hall: a place under the sky, where the emperor is a giant. This is
 * where everything stands in it, and what happens there while the film plays
 * (see film.ts for its camera). Seconds are those of the film. No 3D in here.
 */

/** A mirror of black stone on either side of a carpet, two lanes for the court, walls of cloth. */
export const NIGHT = {
  /** Where the giant's feet are. */
  throne: { y: P + 3.2, z: -60 },
  /** Two flights: a wide one, a landing, a narrow one with a white dragon in its middle. */
  lower: { from: -46, to: -48, half: 6, steps: 4, rise: 1.1 },
  upper: { from: -48.7, to: -51.4, half: 3.6, steps: 8, slab: 1.35 },
  /** Half widths: the carpet, its golden border, the mirror, the lanes of the court, the line of the columns. */
  runner: 0.82,
  border: 0.26,
  mirror: 3.2,
  lane: 8,
  columns: COLUMNS.x,
  /** Heights: of the lanes, and of the step the cloths lie on. */
  curb: 0.35,
  ledge: 0.95,
  rows: COLUMNS.rows,
  height: 17.6,
  /** The walls behind the cloths. */
  wall: 11.45
} as const;

/** Where the visitor's double stands, and who waits alone at the foot of the stairs. */
export const DOUBLE = { x: 0.15, z: -18.95 } as const;
export const ALONE = { x: -0.1, z: -41 } as const;

/** The court, bowed from the first instant, in two files on each side, from the gate to the stairs. */
export const NIGHT_COURT: Courtier[] = Array.from({ length: 13 }, (_, i) => -10 - i * 2.75).flatMap((z, i) =>
  [4.35, 7].flatMap((x, file) =>
    [-1, 1].map((side) => ({
      x: side * (x + (i % 2) * 0.12),
      z: z - file * 1.2,
      y: NIGHT.curb,
      ry: Math.PI - side * 0.05,
      rank: file ? ('official' as const) : ('minister' as const)
    }))
  )
);

/** The hall, instant by instant. */
export type Night = {
  /** Seconds since the film started, 0 before it. */
  at: number;
  /** Metres its dragon has flown past the place where it first stops to look, and how open its jaws are. */
  dragon: number;
  jaws: number;
  /** Radians its head is raised. */
  rears: number;
  /** 0..1: how much of it is there; then seconds since it went to pieces, or -1. */
  whole: number;
  burst: number;
  /** How far the ash has come, in metres from the visitor, or -1 before it starts. */
  ash: number;
  /** The lightning: 0..1 the glow, the white lines along the cloak, the colours it leaves; and which bolts. */
  glow: number;
  lines: number;
  split: number;
  bolt: number;
  /** 0..1: the double lowers his hand. */
  rests: number;
  /** Metres the double has walked, how far ahead of them the child is, and how far to the right. */
  walked: number;
  leads: number;
  strays: number;
  /** 0..1: how briskly the child walks; radians he turns his head to his left, and up. */
  hurry: number;
  glance: number;
  looks: number;
};

const line = (e: number, a: number, b: number) => Math.min(1, Math.max(0, (e - a) / (b - a)));
const smooth = (e: number, a: number, b: number) => {
  const t = line(e, a, b);
  return t * t * (3 - 2 * t);
};

/** Values at given seconds, joined by curves that never overshoot. */
export function track(keys: readonly (readonly [number, number])[]) {
  const d = keys.slice(1).map(([t, v], i) => (v - keys[i]![1]) / (t - keys[i]![0]));
  const m = keys.map((_, i) => {
    const [a, b] = [d[i - 1], d[i]];
    if (a === undefined || b === undefined || a * b <= 0) return 0;
    return (2 * a * b) / (a + b);
  });
  return (e: number) => {
    let i = 0;
    while (i < keys.length - 2 && e > keys[i + 1]![0]) i++;
    const [ta, a] = keys[i]!;
    const [tb, b] = keys[i + 1]!;
    const h = tb - ta;
    const t = Math.min(1, Math.max(0, (e - ta) / h));
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m[i]! + (3 * t2 - 2 * t3) * b + (t3 - t2) * h * m[i + 1]!;
  };
}

/** It comes over the cloths, stops to look, draws back, then opens its jaws on the hall and goes to pieces. */
const DRAGON = { comes: 2.9, stops: 4.2, gone: 8.4 };
const flight = track([[DRAGON.comes, -19], [3.6, -6.5], [DRAGON.stops, -0.6], [5.2, 0], [5.6, 0.1], [6.2, 0.6], [6.8, 1.2], [7.6, 3.2], [8.2, 4.6], [9.4, 5.6]]);
const jaws = track([[DRAGON.comes, 0.3], [5.2, 0.26], [6, 0], [6.4, 0.2], [6.8, 0.5], [7.2, 0.62], [8.1, 0.56], [9.4, 0.56]]);
const rears = track([[DRAGON.stops, 0], [5.3, 0], [6.2, -0.06], [6.8, -0.12], [7.4, -0.05], [8.2, -0.03], [9.4, 0]]);
const walk = track([[14.9, 0], [16, 0.75], [18.6, 2.5], [20, 3.55], [33.4, 5.3]]);
/**
 * The child waits a few steps ahead, sets off as the visitor comes near, then goes on alone toward the giant.
 * Measured on his outline in the film: how far to the right, and metres along the carpet from where the visitor first stands.
 */
const strays = track([[15.5, -0.09], [16, -0.08], [17.5, 0.034], [18.1, -0.09], [19.5, -0.02], [20.5, -0.01], [22, 0.01], [24, -0.16], [27, -0.2], [31, -0.255], [33.3, -0.26]]);
const gone = track([[15.5, 1.96], [16, 2.06], [17.5, 3.66], [19, 4.93], [20.5, 6], [22, 6.78], [24, 7.56], [27, 8.84], [31, 10.2], [33.3, 10.72]]);
/** He looks back once, to see whether they follow, and raises his head as the giant grows. The film never shows it: `false`, and he only looks ahead. */
export const LOOKS_BACK: boolean = false;
const glance = track([[18.3, 0], [18.75, 0.66], [19.3, 0.66], [19.9, 0]]);
const looks = track([[22.5, 0], [25, 0.12], [31, 0.19], [33, 0.19]]);

/** Seconds at which the court goes to ash, and at which the lightning strikes. */
export const ASH = { from: 7.65, to: 10, reach: 38 };
export const STORM = { from: 11.5, to: 13.15 };

/** @param e seconds since the film started, 0 before it */
export function nightAt(e: number): Night {
  const s = e - STORM.from;
  // It never burns evenly
  const flicker = 0.8 + 0.2 * Math.sin(s * 41) * Math.sin(s * 23 + 1);
  return {
    at: Math.max(0, e),
    dragon: flight(e),
    jaws: jaws(e),
    rears: rears(e),
    whole: smooth(e, DRAGON.comes, DRAGON.comes + 0.4) * (1 - smooth(e, DRAGON.gone - 0.15, DRAGON.gone + 0.3)),
    burst: e < DRAGON.gone - 0.2 ? -1 : e - DRAGON.gone + 0.2,
    // Past the last of them it goes on, for what still floats in the air
    ash: e < ASH.from ? -1 : Math.min(140, ASH.reach * line(e, ASH.from, ASH.to) + 40 * Math.max(0, e - ASH.to)),
    glow: smooth(s, 0.02, 0.3) * (1 - smooth(s, 1.0, 1.3)) * flicker,
    lines: smooth(s, 0, 0.25) * (1 - smooth(s, 1.5, 1.7)),
    split: smooth(s, 1.24, 1.42) * (1 - smooth(s, 1.54, 1.7)),
    // A new one every eighth of a second, sometimes none
    bolt: s < 0.05 || s > 0.91 ? -1 : Math.floor((s - 0.05) / 0.123),
    rests: smooth(s, 0.35, 0.85),
    walked: walk(e),
    leads: gone(e) - walk(e),
    strays: strays(e),
    hurry: line((gone(e + 0.1) - gone(e - 0.1)) / 0.2, 0.03, 0.55),
    glance: LOOKS_BACK ? glance(e) : 0,
    looks: LOOKS_BACK ? looks(e) : 0
  };
}

/** Before the film, and once it is over. */
export const EVE = nightAt(0);
export const AFTER = nightAt(33.4);

/** Where the ash has to come for someone to start burning: it takes on the right, a few steps ahead, and spreads from there, more or less. */
export const ashFrom = ({ x, z }: { x: number; z: number }) => (z > -25 ? 1.8 : 0.7) * Math.abs(z + 25) + (x < 0 ? 6 : 0) + 1.6 * (1 + Math.sin(z * 12.9 + x * 7.3));
/** How much of someone is ash. */
export const ashOf = (ash: number, who: { x: number; z: number }) => (ash < 0 ? 0 : line(ash, ashFrom(who), ashFrom(who) + 45));
