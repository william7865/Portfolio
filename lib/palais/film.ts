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
};

/** Seconds it lasts. */
export const LENGTH = 33.4;
/** Where it starts: a few steps inside, behind the visitor's double. */
export const FILM_FROM = FROM.hall + 0.6;
/** Where the page is led meanwhile: to the words of the hall. */
export const FILM_LEADS = BLOCKS.hall[0] + 0.08;
export const LENS = 48.6;

/** The camera turns around whoever it follows: it goes down as it looks up, and to the right as it looks to the left. */
const pitch = track([[0, 2.7], [0.5, 6], [1, 11.3], [1.5, 13.9], [7, 13.9], [7.5, 11.3], [8, 5.2], [8.5, 1.3], [15, 1.3], [16, 1.1], [19, 1.5], [19.6, 3.2], [20.4, 5.7], [LENGTH, 5.7]]);
const height = track([[0, 1.85], [0.5, 1.74], [1, 1.57], [1.5, 1.49], [7, 1.49], [7.5, 1.57], [8, 1.77], [8.5, 1.89], [15, 1.89], [16.2, 1.85], [19, 1.83], [20.4, 1.7], [LENGTH, 1.7]]);
const yaw = track([[0, -3], [0.5, -3.1], [1, -0.2], [2, 3], [7.4, 3.4], [8.2, -1.4], [8.6, -3.3], [15, -3.1], [15.5, 5.6], [16, 19.3], [17.5, 23.2], [19, 8.9], [20, -1], [24, 0.4], [LENGTH, 0.8]]);
/** From the camera to them: how far ahead they are, and how far to the left. */
const AWAY = { ahead: 2.7, left: 0.37 };

/** What the camera sees `e` seconds after the film started. */
export function filmAt(e: number): Frame {
  const [up, left] = [(pitch(e) * Math.PI) / 180, (yaw(e) * Math.PI) / 180];
  const [s, c] = [Math.sin(left), Math.cos(left)];
  const pos: Frame['pos'] = [
    DOUBLE.x + AWAY.left * c + AWAY.ahead * s,
    P + height(e),
    DOUBLE.z - nightAt(e).walked + AWAY.ahead * c - AWAY.left * s
  ];
  const far = 20;
  return { pos, look: [pos[0] - s * Math.cos(up) * far, pos[1] + Math.sin(up) * far, pos[2] - c * Math.cos(up) * far], fov: LENS };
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
