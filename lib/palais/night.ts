import type { Courtier } from './court';
import type { Steps } from './entrance';
import { TERRACE as P } from './rooms';
import { BLOCKS } from './stations';

/**
 * The audience at night. As the emperor sits down, the lanterns of the hall die
 * one after the other; when light comes back the hall has become a place under
 * the sky, and he is a giant. This is where everything stands in it, and what
 * happens when. No 3D in here.
 */

/** The hall under the sky: a mirror of black stone between two lanes, walls of cloth. */
export const NIGHT = {
  /** Foot of the giant's throne, and how much larger it is than in the hall. */
  throne: { y: P + 3.2, z: -60, scale: 3.5 },
  /** From the foot of the stairs to their top. */
  stairs: { from: -46, to: -51, half: 6.6, steps: 12 },
  /** Half widths: the carpet in the middle, the mirror, the lanes of the court, the line of the columns. */
  runner: 1.2,
  mirror: 3.2,
  lane: 8,
  columns: 9.7,
  /** Height of the lanes. */
  curb: 0.22,
  rows: [4.5, -3.5, -11.5, -19.5, -27.5, -35.5, -43.5],
  height: 23,
  /** Who comes before him, alone. */
  visitor: { x: -0.8, z: -17.2 }
} as const;

/** From there on, whoever is not watching the film stands in it, before the letter. */
export const NIGHT_FROM = BLOCKS.contact[0] - 0.3;

/** The court of the night: bowed from the first instant, in two files on each side. */
export const NIGHT_COURT: Courtier[] = Array.from({ length: 11 }, (_, i) => -15.4 - i * 2.75).flatMap((z, i) =>
  [4.55, 6.75].flatMap((x, file) =>
    [-1, 1].map((side) => ({
      x: side * (x + (i % 2) * 0.12),
      z: z - file * 1.2,
      y: NIGHT.curb,
      ry: Math.PI - side * 0.05,
      rank: file ? ('official' as const) : ('minister' as const),
      far: z - NIGHT.throne.z
    }))
  )
);

/** The night, instant by instant. */
export type Night = {
  /** The hall has given way to the night. */
  on: boolean;
  /** How far the dark has come from the gate, as the z of the last lantern it blew out. */
  out: number;
  /** 0..1: nothing at all is seen. */
  black: number;
  /** The sky behind the pavilion. */
  glow: number;
  /** How far the lamps at the foot of the cloths have caught, as a z. */
  foot: number;
  /** The light on him. */
  king: number;
  /** His dragon, as a shadow: how far along its flight, how whole. */
  head: number;
  whole: number;
  /** 0..1: the court is ash. */
  ash: number;
  /** Someone stands before him. */
  visitor: boolean;
};

const LIT = 100;
export const DAY: Night = { on: false, out: LIT, black: 0, glow: 0, foot: LIT, king: 0, head: 0, whole: 0, ash: 0, visitor: false };
/** Once the film is over, or for whoever comes straight to the letter. */
export const REST: Night = { on: true, out: LIT, black: 0, glow: 1, foot: -LIT, king: 1, head: 1, whole: 0, ash: 1, visitor: false };

/** Beyond this, one stands before the giant. */
export const NIGHT_LASTS = { lanterns: 3.1, reveal: 5, dragon: 3.8, ash: 3.1, walk: 3.9 };

/** When each part of the night begins, in his seconds. */
export function nightfall({ walk, pause, sitting }: Steps) {
  const lanterns = walk + pause + sitting + 1.1;
  const reveal = lanterns + NIGHT_LASTS.lanterns;
  const dragon = reveal + NIGHT_LASTS.reveal;
  const ash = dragon + NIGHT_LASTS.dragon;
  const steps = ash + NIGHT_LASTS.ash;
  return { lanterns, reveal, dragon, ash, steps, ends: steps + NIGHT_LASTS.walk };
}

const line = (e: number, a: number, b: number) => Math.min(1, Math.max(0, (e - a) / (b - a)));
const smooth = (e: number, a: number, b: number) => {
  const t = line(e, a, b);
  return t * t * (3 - 2 * t);
};

/** Where along its flight the dragon stops to look. */
export const STARES = 0.72;

/** @param e seconds since the emperor set off */
export function nightAt(e: number, steps: Steps): Night {
  const at = nightfall(steps);
  if (e < at.lanterns) return DAY;
  const snap = at.lanterns + 2.3;
  const on = e >= snap + 0.25;
  const wakes = at.reveal + 3.6;
  const stares = at.dragon + 1.3;
  const leaves = at.dragon + 2.6;
  return {
    on,
    out: on ? LIT : 2 - 50 * Math.pow(line(e, at.lanterns + 0.2, snap - 0.35), 0.9),
    black: e < at.reveal ? smooth(e, snap, snap + 0.1) : 1 - smooth(e, at.reveal, at.reveal + 0.5),
    glow: smooth(e, at.reveal, at.reveal + 1.7),
    foot: 6 - (6 + LIT) * line(e, at.reveal + 0.9, at.reveal + 4),
    king: smooth(e, at.reveal + 2.9, at.reveal + 3.35),
    head: STARES * (1 - Math.pow(1 - line(e, wakes, stares), 2)) + (1 - STARES) * Math.pow(line(e, leaves, leaves + 2.4), 1.7),
    whole: smooth(e, wakes, wakes + 0.4) * (1 - smooth(e, leaves - 0.1, at.ash)),
    ash: line(e, at.ash + 0.15, at.steps + 0.3),
    visitor: on && e < at.ends
  };
}

/** How much of someone is ash: it takes them from the throne to the gate. */
export function ashOf(ash: number, far: number): number {
  const first = (far / 48) * 0.6;
  return line(ash, first, first + 0.4);
}

/** What he says, and when. The words are in the messages. */
export type Line = 'who' | 'speak';
export function voiceAt(e: number, steps: Steps): { line: Line; force: number } | null {
  const at = nightfall(steps);
  for (const [line, from, to] of [['who', at.reveal + 3.5, at.dragon + 2.6], ['speak', at.steps + 0.5, at.ends - 0.7]] as const)
    if (e > from && e < to) return { line, force: smooth(e, from, from + 0.5) * (1 - smooth(e, to - 0.5, to)) };
  return null;
}
