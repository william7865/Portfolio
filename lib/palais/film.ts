import { ASH, DOUBLE, NIGHT, nightAt, STORM, track } from './night';
import { TERRACE as P } from './rooms';
import { BLOCKS, FROM } from './stations';

/**
 * What one sees on entering the hall: a single shot of half a minute, behind
 * someone who has come before the giant. It leaves the visitor exactly where
 * the walk goes on. No 3D in here.
 */

export type Frame = {
  pos: [number, number, number];
  look: [number, number, number];
  /** Degrees, from top to bottom of the screen. */
  fov: number;
  /** What one sees is further up than where the camera looks, as a tangent: what stands upright stays upright. */
  rise?: number;
};

/** Seconds it lasts. */
export const LENGTH = 33.4;
/** Where it starts: a few steps inside, behind the visitor's double. */
export const FILM_FROM = FROM.hall + 0.6;
/** Where the page is led meanwhile: to the words of the hall. */
export const FILM_LEADS = BLOCKS.hall[0] + 0.08;
export const LENS = 48.6;

/**
 * The camera turns around whoever it follows, the lower the more it looks up. Degrees up, then degrees to the left,
 * where the lap of the giant in the video tells they are, picture by picture.
 */
const pitch = track([[0, 2.75], [0.45, 2.95], [0.6, 4.4], [1, 8.9], [1.4, 13.3], [1.56, 14.5], [7.46, 14.6], [7.62, 12.9], [8, 7.7], [8.38, 2.2], [8.54, 0.95], [15, 0.9], [16.3, 1.15], [18.5, 1.2], [18.68, 1.6], [18.8, 2.3], [19, 3.6], [19.25, 4.75], [19.6, 5.5], [20, 6.6], [20.4, 6.7], [22, 6.5], [24, 6.25], [26, 5.9], [28, 5.6], [31, 5.25], [LENGTH, 4.6]]);
const height = (e: number) => 1.895 - 0.0297 * pitch(e);
/** The columns of the video hardly lean, however high it looks: the camera itself turns up by a few degrees, its lens does the rest. */
const tilt = (e: number) => {
  const [p, t] = [pitch(e), Math.min(1, Math.max(0, (e - 31) / (LENGTH - 31)))];
  return p < 3 ? p : p - 0.92 * (p - 3) * (1 - t * t * (3 - 2 * t));
};
const yaw = track([[0, -3.5], [0.5, -3.5], [0.75, -1.8], [1, -0.5], [1.52, 2.9], [7.5, 2.9], [7.75, 1.4], [8, -0.2], [8.54, -3.8], [15.14, -3.7], [15.3, 1], [15.5, 7], [15.8, 15.6], [16.1, 22.3], [16.24, 23.4], [18.56, 23.1], [18.72, 20.3], [18.94, 12.6], [19.1, 7.4], [19.25, 4.8], [19.5, 3.1], [19.7, 1.2], [19.9, -1.1], [20.08, -2.1], [20.4, -2.2], [21, -0.3], [21.6, 0.5], [24, 0.3], [26, 0.6], [LENGTH, 0.4]]);
/** From the camera to them: how far ahead they are, and how far to the left. */
const AWAY = { ahead: 2.7, left: 0.37 };

/** What the camera sees `e` seconds after the film started. */
export function filmAt(e: number): Frame {
  const [up, left] = [(tilt(e) * Math.PI) / 180, (yaw(e) * Math.PI) / 180];
  const [s, c] = [Math.sin(left), Math.cos(left)];
  const pos: Frame['pos'] = [
    DOUBLE.x + AWAY.left * c + AWAY.ahead * s,
    P + height(e),
    DOUBLE.z - nightAt(e).walked + AWAY.ahead * c - AWAY.left * s
  ];
  const far = 20;
  return { pos, look: [pos[0] - s * Math.cos(up) * far, pos[1] + Math.sin(up) * far, pos[2] - c * Math.cos(up) * far], fov: LENS, rise: Math.tan(((pitch(e) - tilt(e)) * Math.PI) / 180) };
}

/** Its first image, and the one it leaves the visitor with. */
export const OPENS = filmAt(0);
export const RESTS = filmAt(LENGTH);

/** Where the visitor is granted to stand, at the foot of the stairs. One looks up at him. */
export const AUDIENCE: Frame = { pos: [0.5, P + 1.9, -33.6], look: [0, P + 8.3, NIGHT.throne.z], fov: 43 };

/**
 * What the emperor says, and when. What it means is in the messages, but for
 * his laugh. The last line is for whoever comes to write to him.
 */
export const LINES = {
  edicts: '朕的圣旨下了三道',
  absent: '却未见应召之臣',
  laughs: '呵呵呵',
  silent: '林卿不应召',
  wants: '其意',
  revolt: '叛乎',
  speak: '准你进言'
} as const;
export type Line = keyof typeof LINES;
export type Words = { line: Line; force: number };

const SAID: readonly [Line, number, number][] = [
  ['edicts', 0.15, 3],
  ['absent', 3.05, 5.7],
  ['laughs', 16, 17.9],
  ['silent', 18.5, 19.9],
  ['wants', 21, 21.95],
  ['revolt', 22, 23],
  ['wants', 27.5, 28.5],
  ['revolt', 29.5, 30.5],
  ['revolt', 30.6, 32.9]
];
export function voiceAt(e: number): Words | null {
  for (const [line, from, to] of SAID) if (e > from && e < to) return { line, force: Math.min(1, (e - from) / 0.12, (to - e) / 0.2) };
  return null;
}

/** What he says to whoever stands at his feet. @param heard seconds since they do */
export function grantedAt(heard: number): Words | null {
  return heard > 0 && heard < 3 ? { line: 'speak', force: Math.min(1, heard / 0.15, (3 - heard) / 0.4) } : null;
}

/** What one hears, and when: a held note, a slow song above it, and what the hall does. */
export type Sound = { at: number; kind: 'drone' | 'song' | 'giant' | 'dragon' | 'shards' | 'ash' | 'thunder' | 'rest'; force: number };
export const SCORE: readonly Sound[] = [
  { at: 0, kind: 'drone', force: 1 },
  { at: 0.15, kind: 'giant', force: 0.7 },
  { at: 3.05, kind: 'giant', force: 0.5 },
  { at: 3, kind: 'dragon', force: 0.8 },
  { at: 5.5, kind: 'song', force: 1 },
  { at: 6.6, kind: 'dragon', force: 1.3 },
  { at: 8.3, kind: 'shards', force: 1 },
  { at: ASH.from, kind: 'ash', force: 1 },
  { at: STORM.from, kind: 'thunder', force: 1 },
  { at: 16, kind: 'giant', force: 0.8 },
  { at: 18.5, kind: 'giant', force: 0.5 },
  { at: 22, kind: 'giant', force: 0.6 },
  { at: 29.5, kind: 'giant', force: 0.7 },
  { at: 30.6, kind: 'giant', force: 1 },
  { at: LENGTH - 0.6, kind: 'rest', force: 1 }
];
