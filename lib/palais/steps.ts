import { AFTER, EVE, type Night } from './night';

/**
 * How the child walks: a foot stays where he puts it until he lifts it again.
 * Everything comes from how far he has gone, never from the time, so his feet
 * never slide. Metres, radians; `along` is ahead of his body. No 3D in here.
 */

/** What his legs measure: from hip to knee, from knee to ankle, how high his hips and his ankles are when he stands. */
const LEG = { thigh: 0.345, shin: 0.35, hips: 0.712, ankle: 0.064 };
/** From the ankle to where the heel touches the ground, and to where the toes bend. */
const [HEEL, TOES] = [-0.05, 0.085];
/** How much of a turn a foot stays down, and how high it is carried when he hurries. */
const [DOWN, LIFT] = [0.58, 0.05];

const gone = (n: Pick<Night, 'walked' | 'leads'>) => n.walked + n.leads;
/**
 * Metres for two steps. A whole number of steps from where he waits to where he
 * arrives, so that he stands still at both ends; and as many as it takes for his
 * left foot to be ahead at 17.5 s, when his clothes were measured.
 */
export const TURN = (gone(AFTER) - gone(EVE)) / 11.5;
const REACH = (DOWN * TURN) / 2;
/** The most his ankles are apart: his clothes are then as they were made to fall on that stride (tools/palais/visitor/child.py). */
const STRIDE = 0.37;

export type Foot = {
  /** Where his ankle is, and how much higher than when he stands. */
  along: number;
  up: number;
  /** Toes up, then how much his shin leans forward. */
  pitch: number;
  leans: number;
};
export type Steps = {
  left: Foot;
  right: Foot;
  /** -1..1: from his right foot a whole stride ahead to his left one. */
  apart: number;
  /** Radians through a turn: 0 when his left foot is the furthest ahead. What hangs from him follows it, late. */
  phase: number;
  /** His body: how much it rises between two steps, how far it goes over the foot that carries it (to the right), how it turns to the left and rolls to the right. */
  rises: number;
  shifts: number;
  turns: number;
  rolls: number;
  /** 0..1: how far his coat swings open, once the visitor is behind him. */
  opens: number;
};

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One foot, `u` of the way through its turn: 0 as its heel comes down. */
function foot(u: number, hurry: number, hips: number): Foot {
  // Rolled over its heel, then over its toes
  const rolled = (pitch: number) => {
    const x = pitch > 0 ? HEEL : TOES;
    const [c, s] = [Math.cos(pitch), Math.sin(pitch)];
    return { along: x - x * c - LEG.ankle * s, up: LEG.ankle * c - x * s - LEG.ankle };
  };
  let [along, up, pitch] = [0, 0, 0];
  if (u < DOWN) {
    pitch = hurry * (0.24 * (1 - smooth(u, 0, 0.1)) - 0.58 * smooth(u, 0.36, DOWN));
    const r = rolled(pitch);
    along = REACH - u * TURN + r.along;
    up = r.up;
  } else {
    // In the air: it leaves and lands with the ground, without a jolt
    const s = (u - DOWN) / (1 - DOWN);
    const [a, b] = [rolled(-0.58 * hurry), rolled(0.24 * hurry)];
    const [from, to, slope] = [-REACH + a.along, REACH + b.along, -(1 - DOWN) * TURN];
    along = (2 * s ** 3 - 3 * s * s + 1) * from + (s ** 3 - 2 * s * s + s) * slope + (3 * s * s - 2 * s ** 3) * to + (s ** 3 - s * s) * slope;
    up = a.up + (b.up - a.up) * smooth(s, 0, 1) + LIFT * Math.sqrt(hurry) * Math.sin(Math.PI * s) ** 2;
    pitch = hurry * (-0.58 - 0.12 * Math.sin(Math.PI * Math.min(1, s * 2.5)) + 0.82 * smooth(s, 0.15, 0.95));
  }
  // The knee is where thigh and shin meet, on the side he goes
  const [x, y] = [-along, hips - LEG.ankle - up];
  const d = Math.min(Math.hypot(x, y), (LEG.thigh + LEG.shin) * 0.999);
  return { along, up, pitch, leans: Math.atan2(x, y) + Math.acos((LEG.shin ** 2 + d * d - LEG.thigh ** 2) / (2 * LEG.shin * d)) };
}

/** Where his feet are and how his body rides them. */
export function stepsAt(night: Pick<Night, 'walked' | 'leads' | 'hurry'>): Steps {
  const { hurry } = night;
  const turn = (gone(night) - gone(AFTER)) / TURN + 0.25;
  const u = turn - Math.floor(turn);
  // Highest when his legs are together
  const phase = 2 * Math.PI * (u - 0.04);
  const rises = 0.012 * Math.sin(phase) ** 2;
  const [left, right] = [u, (u + 0.5) % 1].map((v) => foot(v, hurry, LEG.hips + rises)) as [Foot, Foot];
  return {
    left,
    right,
    apart: (left.along - right.along) / STRIDE,
    phase,
    rises,
    shifts: -0.011 * Math.sin(phase),
    turns: -0.05 * hurry * Math.cos(phase - 0.6),
    rolls: 0.02 * hurry * Math.sin(phase),
    opens: smooth(gone(night), 3.7, 4.9)
  };
}
