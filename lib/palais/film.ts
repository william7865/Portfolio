import type { Steps } from './entrance';
import { NIGHT, nightfall, NIGHT_LASTS } from './night';
import { TERRACE as P } from './rooms';
import { FROM } from './stations';

/**
 * The entrance of the emperor, filmed: he walks in and sits down, the lanterns
 * die, and he comes back as a giant in the night. The last shot puts the visitor
 * down before him, where the letter waits. Seconds are his own: 0 is when he
 * sets off behind the screen. No 3D in here.
 */

type Point = readonly [x: number, y: number, z: number];

export type Frame = {
  pos: [number, number, number];
  look: [number, number, number];
  /** Degrees, from top to bottom of a wide screen. */
  fov: number;
  /** Degrees the camera leans. */
  roll: number;
  /** Metres to what is sharp, how deep that is, and how soft the rest. */
  focus: number;
  depth: number;
  soft: number;
  /** 0..1: he steps aside, for the letter. */
  aside: number;
  /** Metres the camera steps to the right on an upright screen, to keep both of them in it. */
  tall: number;
  /** Which shot. */
  shot: number;
};

type Pose = { pos: Point; look: Point; fov: number; roll?: number; aside?: number };
type Shot = {
  /** Seconds it lasts. */
  lasts: number;
  from: Pose;
  to: Pose;
  /** 0..1: how much the camera turns after him. */
  after?: number;
  tall?: number;
  soft: number;
  depth: number;
  /** Comes to rest at the end, instead of being cut in full movement. */
  rests?: boolean;
};

/** Where the visitor is granted to stand, at the foot of his stairs. One looks up at him. */
export const AUDIENCE: Pose = { pos: [0.5, P + 1.9, -33.6], look: [0, P + 8.3, NIGHT.throne.z], fov: 43, aside: 1 };

/** Where the visitor is when it starts: out of the study, in sight of the throne. */
export const FILM_FROM = FROM.throne + 0.5;

const shots = ({ walk, pause, sitting }: Steps): Shot[] => [
  // The hall holds its breath, and goes down on its knees, from the throne to the gate
  { lasts: 4, from: { pos: [0, P + 0.9, -9.6], look: [0, 4.4, -44], fov: 36 }, to: { pos: [0, P + 1.2, -14.6], look: [0, 4.7, -44], fov: 33 }, soft: 0.5, depth: 22 },
  // He comes out of the light, seen from below, over the bowed heads
  { lasts: 2.7, from: { pos: [-0.55, 2.8, -38.6], look: [-0.5, 4.5, -44], fov: 27, roll: -1.2 }, to: { pos: [-0.75, 2.65, -38.7], look: [-0.45, 4.72, -44], fov: 31, roll: 0.4 }, after: 0.75, soft: 2.4, depth: 3 },
  // Over his shoulder: the whole court, foreheads to the ground, and his dragon let loose above them
  { lasts: walk - 7.3, from: { pos: [0.75, 6.7, -46.35], look: [-0.25, 3.5, -34], fov: 50 }, to: { pos: [0.6, 6.3, -46.05], look: [-0.1, 3.1, -34], fov: 48 }, soft: 0.4, depth: 18 },
  // He faces the hall, his dragon back around him
  { lasts: pause + 1, from: { pos: [-0.7, 2.7, -37.6], look: [0, 5.1, -44], fov: 40, roll: 1.4 }, to: { pos: [-0.45, 2.75, -38.7], look: [0, 5.25, -44], fov: 37, roll: 0 }, soft: 1.2, depth: 4 },
  // He sits
  { lasts: sitting + 0.7, from: { pos: [1.7, 3.55, -39.0], look: [0.08, 4.86, -43.3], fov: 29 }, to: { pos: [1.25, 3.7, -39.4], look: [0.05, 4.0, -43.7], fov: 24.5 }, soft: 2, depth: 2.4 },
  // The lanterns die, from the gate to the throne; then him
  { lasts: NIGHT_LASTS.lanterns, from: { pos: [0, 2.5, -20.5], look: [0, 5.2, -44], fov: 40 }, to: { pos: [0, 2.6, -22.5], look: [0, 5.0, -44], fov: 37 }, soft: 0.5, depth: 14 },
  // Light comes back over someone's shoulder: the sky, the cloths, and a giant
  { lasts: NIGHT_LASTS.reveal, from: { pos: [0.15, P + 1.05, -12.9], look: [0.15, P + 8.2, -60], fov: 47 }, to: { pos: [0.05, P + 1.2, -13.4], look: [0.1, P + 10.6, -60], fov: 45 }, tall: -0.24, soft: 0.5, depth: 40 },
  // From the foot of the stairs, his dragon over the roof
  { lasts: NIGHT_LASTS.dragon, from: { pos: [2.5, P + 0.9, -25], look: [-1.2, P + 15.4, -58], fov: 58, roll: 2 }, to: { pos: [2.1, P + 1.1, -26.6], look: [-2, P + 17, -58], fov: 54, roll: 0.6 }, soft: 0.3, depth: 30 },
  // From above his shoulder: his court goes to ash, and leaves someone alone
  { lasts: NIGHT_LASTS.ash, from: { pos: [3.9, P + 13.6, -67.6], look: [-0.5, P + 1.4, -31], fov: 42, roll: -1 }, to: { pos: [3.1, P + 12.9, -66.9], look: [-0.7, P + 0.8, -27], fov: 38, roll: 0 }, tall: -2.1, soft: 0.3, depth: 30 },
  // Past them, and up to him
  { lasts: NIGHT_LASTS.walk, from: { pos: [0.55, P + 1.8, -15.4], look: [0, P + 7.6, -60], fov: 45 }, to: AUDIENCE, soft: 0.4, depth: 30, rests: true }
];

/** How long it lasts, in his seconds. */
export const filmLength = (steps: Steps) => shots(steps).reduce((a, s) => a + s.lasts, 0);
/** When each shot starts. */
export const cuts = (steps: Steps) => {
  let at = 0;
  return shots(steps).map((s) => (at += s.lasts) - s.lasts);
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

let known: { steps: Steps; list: Shot[] } | null = null;

/** What the camera sees `e` seconds after he set off. @param him his feet */
export function filmAt(e: number, steps: Steps, him: { x: number; y: number; z: number }): Frame {
  if (known?.steps !== steps) known = { steps, list: shots(steps) };
  const { list } = known;
  let i = 0;
  let t = Math.max(0, e);
  while (i < list.length - 1 && t >= list[i]!.lasts) t -= list[i++]!.lasts;
  const s = list[i]!;
  const t1 = Math.min(1, t / s.lasts);
  // Every shot moves, slowly; only the last one comes to rest
  const k = s.rests ? 1 - Math.pow(1 - t1, 2.6) * (1 + 1.6 * t1 * (1 - t1)) : t1 + 0.12 * Math.sin(t1 * Math.PI);
  const pos = [0, 1, 2].map((d) => mix(s.from.pos[d]!, s.to.pos[d]!, k)) as Frame['pos'];
  const look = [0, 1, 2].map((d) => mix(s.from.look[d]!, s.to.look[d]!, k)) as Frame['look'];
  if (s.after) {
    look[0] = mix(look[0], him.x, s.after);
    look[2] = mix(look[2], him.z, s.after);
  }
  return {
    pos,
    look,
    fov: mix(s.from.fov, s.to.fov, k),
    roll: mix(s.from.roll ?? 0, s.to.roll ?? 0, k),
    aside: mix(s.from.aside ?? 0, s.to.aside ?? 0, k * k),
    focus: Math.hypot(pos[0] - him.x, pos[1] - him.y - 2.2, pos[2] - him.z),
    depth: s.depth,
    tall: s.tall ?? 0,
    // Focus is given back to the whole hall as the last shot settles
    soft: s.soft * (s.rests ? 1 - k : 1),
    shot: i
  };
}

/** What one hears, and when: drums that land on the cuts, robes as the court goes down, the breath of the dragon. */
export type Sound = { at: number; kind: 'drum' | 'robes' | 'dragon' | 'wind' | 'hush' | 'giant' | 'ash' | 'rest'; force: number };
export function score(steps: Steps): Sound[] {
  const c = cuts(steps);
  const seated = steps.walk + steps.pause + steps.sitting;
  const night = nightfall(steps);
  const drum = (at: number, force: number): Sound => ({ at, kind: 'drum', force });
  const between = (from: number, to: number, n: number, force: number) =>
    Array.from({ length: n }, (_, i) => drum(from + ((to - from) * (i + 1)) / (n + 1), force));
  return [
    drum(0.05, 0.9),
    { at: 0.8, kind: 'robes' as const, force: 0.7 },
    ...between(0, c[1]!, 1, 0.5),
    drum(c[1]!, 0.7),
    ...between(c[1]!, c[2]!, 1, 0.5),
    drum(c[2]!, 1),
    { at: c[2]!, kind: 'dragon' as const, force: 1 },
    { at: c[2]! + 0.2, kind: 'robes' as const, force: 1 },
    // It hastens until he faces the hall
    ...between(c[2]!, c[3]!, 4, 0.6),
    drum(c[3]!, 1),
    drum(c[4]!, 0.6),
    drum(seated - 0.16, 0.8),
    drum(seated, 1),
    // The lanterns go, nearer and nearer to him
    drum(c[5]!, 0.7),
    { at: c[5]! + 0.1, kind: 'wind' as const, force: 1 },
    ...between(c[5]!, c[5]! + 2.3, 4, 0.55),
    drum(c[5]! + 2.3, 1),
    { at: c[5]! + 2.3, kind: 'hush' as const, force: 1 },
    drum(c[6]!, 0.5),
    { at: night.reveal + 0.9, kind: 'robes' as const, force: 0.8 },
    { at: night.reveal + 2.9, kind: 'giant' as const, force: 1 },
    drum(night.reveal + 2.9, 1),
    drum(night.reveal + 3.15, 0.8),
    drum(c[7]!, 1),
    { at: c[7]! + 0.1, kind: 'dragon' as const, force: 1.3 },
    drum(c[8]!, 0.9),
    { at: c[8]! + 0.1, kind: 'ash' as const, force: 1 },
    { at: c[9]! + 0.4, kind: 'rest' as const, force: 1 }
  ].sort((a, b) => a.at - b.at);
}

/**
 * How much of the height each bar hides for sure, once closed: a little less than
 * in palace.css, as the screen of a phone grows and shrinks with its address bar.
 */
export function behindBars(width: number, height: number): number {
  if (width <= height) return 0.085;
  return Math.min(0.2, Math.max(0.09, (1 - width / 2.39 / height) / 2)) - 0.012;
}

/** The black bars, 0..1: they close as it starts, and open as one is led to the throne. */
export function bars(e: number, steps: Steps): number {
  if (e < 0) return 0;
  const end = filmLength(steps);
  const smooth = (x: number, a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return smooth(e, 0, 0.7) * (1 - smooth(e, end - 2.4, end - 0.9));
}
