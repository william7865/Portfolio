import { nightAt, track } from './night';

/**
 * How whoever came before the giant moves, second by second of the film: their
 * breath, their steps, the blow of the lightning, and what hangs from them and
 * comes late. Like night.ts, everything is a function of the second alone: any
 * instant can be looked at again, on a slow machine as on a fast one. No 3D in here.
 *
 * Radians and metres; x to their right, z toward whoever follows them.
 */

const smooth = (e: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (e - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Something that comes fast and leaves slowly. */
const pulse = (e: number, start: number, up: number, down: number) => (e < start ? 0 : (1 - Math.exp(-(e - start) / up)) * Math.exp(-(e - start) / down));

/** Steps taken: a whole number has both feet down, and that is when they are lowest, as measured on the film. It ends on one. */
const steps = track([[14.9, 0], [16.28, 1], [17, 2], [17.9, 3], [19.25, 4], [20.08, 5], [21.38, 6], [22.45, 7], [23.6, 8], [24.8, 9], [26, 10], [27.08, 11], [28.35, 12], [29.25, 13], [30.7, 14], [31.65, 15], [32.8, 16], [33.4, 16]]);
/** A heavy walk: metres they go down between two steps, their knees giving way. */
const heaves = track([[14.9, 0], [16.3, 0.03], [17.9, 0.07], [19, 0.08], [32, 0.08], [33.4, 0]]);
const stride = track([[14.9, 0], [15.6, 1], [19.3, 1], [20.2, 0.55], [26, 0.5], [31, 0.35], [33.4, 0]]);
/** The air of the dragon that goes to pieces, then that of the ash, then the lightning. */
const gust = (e: number) => pulse(e, 8.55, 0.12, 0.75);
const wake = (e: number) => 0.35 * pulse(e, 9.7, 0.3, 0.8);
const blast = (e: number) => pulse(e, 11.55, 0.1, 0.9);

const sinks = track([[8.6, 0], [9.8, 0], [10.6, 0.045], [11.45, 0], [11.6, 0], [11.9, 0.025], [12.2, 0.065], [12.5, 0.03], [13, 0]]);
const bows = track([[10, 0], [10.6, 0.05], [11.45, -0.01], [11.6, -0.03], [11.9, 0.1], [12.2, 0.24], [12.5, 0.14], [13, -0.02], [14, 0]]);
const leans = track([[11.6, 0], [12, 0], [12.2, 0.05], [12.5, 0.12], [13, 0.06], [14.2, 0]]);
/** They look up at the dragon, flinch, turn to the child, come back, look up at the giant. */
const yaw = track([[0, 0], [2.9, 0], [3.8, 0.06], [6.6, 0.1], [8.3, 0.1], [8.7, -0.05], [10, 0], [14.9, 0], [16.5, -0.27], [18.5, -0.27], [20, 0], [29.4, 0], [30.2, 0.14], [33.4, 0.1]]);
const nod = track([[0, 0], [1, -0.05], [2.8, -0.05], [3.6, -0.1], [6.6, -0.12], [8.35, -0.1], [8.6, 0.12], [9.6, 0.04], [11.5, 0], [12.2, 0.15], [12.8, 0], [15.4, 0], [16.2, 0.12], [18.2, 0.12], [19.4, 0.02], [21, -0.05], [22, -0.08], [27, -0.02], [29.5, -0.02], [30.6, -0.12], [33.4, -0.1]]);
const tilts = (e: number) => 0.04 * smooth(e, 16, 16.4) * (1 - smooth(e, 18.2, 18.7));
/** Breaths taken on top of the quiet ones, and how deep they are. */
const gasps = track([[12.3, 0], [13.2, 1], [15.2, 3], [17, 4]]);
const depth = track([[0, 1], [11.4, 1], [12.4, 0.3], [12.9, 2.4], [15, 2], [18, 1]]);
/** How close to their body the arm hangs: from 22 seconds on, it must not hide the child. */
const close = track([[12.3, 0.07], [13, 0.07], [16, 0], [20, 0], [23.5, 0.14], [33.4, 0.14]]);
/** From one foot to the other, while they stand. */
const weight = track([[0, 0], [2, -0.012], [4.6, 0.01], [6.8, -0.006], [8.4, 0.004], [9.3, -0.014], [10.6, 0.014], [11.5, 0]]);

/** What hangs: how fast it swings, how soon it stops, and what steps, speed and wind do to it. */
const HANGS = {
  cloak: { w: 3.1, calm: 0.35, step: 0.045, rush: 0.55, wind: 0.2, drag: 0.09 },
  cord: { w: 6.4, calm: 0.12, step: 0.05, rush: 0.35, wind: 0.1, drag: 0.05 },
  hair: { w: 9, calm: 0.3, step: 0.03, rush: 0.5, wind: 0.2, drag: 0.05 },
  brush: { w: 14, calm: 0.22, step: 0.048, rush: 0.8, wind: 0.32, drag: 0.08 }
} as const;
export type Hangs = keyof typeof HANGS;
const NAMES = Object.keys(HANGS) as Hangs[];
/** Rows a second, and what each holds: two angles for each thing that hangs, then the seconds the wind adds to the folds. */
const RATE = 120;
const WIDE = NAMES.length * 2 + 1;
const LAST = 33.4;

/** Swung once and for all, when first asked for. */
let table: Float32Array | null = null;
function swung() {
  if (table) return table;
  const rows = Math.round(LAST * RATE) + 1;
  const out = new Float32Array(rows * WIDE);
  const s = NAMES.map(() => ({ x: 0, vx: 0, z: 0, vz: 0 }));
  const h = 0.5 / RATE;
  let blown = 0;
  const walked = (e: number) => nightAt(e).walked;
  for (let i = 0; i < rows; i++) {
    for (let half = 0; half < 2; half++) {
      const e = i / RATE + half * h;
      const [a, b, c] = [walked(e - 0.06), walked(e), walked(e + 0.06)];
      const [speed, rush] = [(c - a) / 0.12, (a - 2 * b + c) / 0.0036];
      const [n, k, g, l, v] = [steps(e) * Math.PI, stride(e), gust(e), blast(e), wake(e)];
      if (!half) {
        s.forEach((q, j) => out.set([q.x, q.z], i * WIDE + j * 2));
        out[i * WIDE + WIDE - 1] = blown;
      }
      blown += (g + l) * h;
      NAMES.forEach((name, j) => {
        const { w, calm, step, rush: late, wind, drag } = HANGS[name];
        const q = s[j]!;
        const tx = -step * k * Math.sin(n) - wind * (0.35 * g + 0.55 * l + v);
        const tz = (rush / 9.81) * late + drag * speed + 0.5 * step * k * Math.cos(2 * n) + wind * (g + 0.6 * l + 0.2 * v);
        // What is left to swing dies with the film: the walk goes on from there without a jump
        const end = 1 - smooth(e, LAST - 3.2, LAST - 1.2);
        q.vx += (w * w * (tx * end - q.x) - 2 * calm * w * q.vx) * h;
        q.x += q.vx * h;
        q.vz += (w * w * (tz * end - q.z) - 2 * calm * w * q.vz) * h;
        q.z += q.vz * h;
      });
    }
  }
  return (table = out);
}
function read(e: number, column: number) {
  const t = swung();
  const at = Math.min(LAST, Math.max(0, e)) * RATE;
  const i = Math.min(Math.floor(at), t.length / WIDE - 2);
  const [a, b] = [t[i * WIDE + column]!, t[(i + 1) * WIDE + column]!];
  return a + (b - a) * (at - i);
}

/** How far something that hangs has swung: to their right, then toward whoever follows. */
export const swing = (what: Hangs, e: number): [x: number, z: number] => {
  const j = NAMES.indexOf(what) * 2;
  return [read(e, j), read(e, j + 1)];
};

export type Gait = {
  /** Their feet: to the right, and up. */
  shifts: number;
  rises: number;
  /** All of them, to their left. */
  rolls: number;
  /** Above the knees: down in metres, forward and to their left in radians; hips against shoulders. */
  sinks: number;
  bows: number;
  leans: number;
  twists: number;
  /** The head: to their left, down, toward their left shoulder. */
  yaw: number;
  nod: number;
  tilt: number;
  /** Chest: 0..1, how full, times how deep they breathe. */
  breath: number;
  /** The folds of the cloak: how far the wave has run, and how wide it is (1 at rest). */
  runs: number;
  waves: number;
  /** Their heels, against its hem: which one pushes, right to left (1..-1), and how long the steps are. */
  heels: number;
  strides: number;
  /** The right arm: 0 raised to the chin .. 1 lowered, for its upper half, then for the forearm; then as it walks: forward, against the body, bent. */
  upper: number;
  fore: number;
  swings: number;
  late: number;
  close: number;
  folds: number;
};

/**
 * @param e seconds since the film started
 * @param t seconds since the page opened, for what never stops: `null` for whoever wants nothing to move
 * @param idle 0..1: the film has not begun
 */
export function gaitAt(e: number, t: number | null, idle = 0): Gait {
  const live = t === null ? 0 : 1;
  const now = t ?? 12.4;
  const [k, n] = [stride(e), Math.PI * steps(e)];
  const walked = (d: number) => nightAt(e + d).walked;
  const rush = Math.max(-1, Math.min(1, (walked(-0.06) - 2 * walked(0) + walked(0.06)) / 0.0036));
  // Each bolt shakes them once
  let shakes = 0;
  for (let b = 0; b < 7; b++) {
    const since = e - 11.55 - 0.123 * b;
    if (since > 0) shakes += (b % 2 ? -1 : 1) * 0.01 * Math.exp(-since / 0.05);
  }
  const stands = weight(e) + live * idle * (0.009 * Math.sin(0.37 * now) + 0.005 * Math.sin(0.23 * now + 2));
  const b = live * 2 * Math.PI * (now / 4.2 + gasps(e));
  const arm = (at: number) => 0.2 * stride(at) * Math.cos(Math.PI * steps(at) - 0.5) + (at > 12.3 ? 0.1 * Math.exp(-5 * (at - 12.3)) * Math.sin(9 * (at - 12.3)) : 0);
  // The slower the steps, the longer they rest on each foot
  const side = Math.sin(n - 0.3 * Math.sin(2 * n) * (1 - smooth(k, 0.55, 0.9)));
  const down = Math.cos(n) ** 2;
  return {
    shifts: 0.016 * k * side + stands,
    rises: -0.028 * k * down - 0.004 * Math.abs(stands / 0.014),
    rolls: -0.014 * k * side,
    sinks: sinks(e) + heaves(e) * down,
    bows: bows(e) + 0.4 * heaves(e) * down + 0.035 * gust(e) + 0.05 * rush,
    leans: leans(e) + shakes - 0.5 * stands,
    twists: 0.045 * k * Math.cos(n) - 0.05 * yaw(e - 0.25),
    yaw: yaw(e) + live * 0.008 * Math.sin(0.7 * now),
    nod: nod(e) + live * 0.005 * Math.sin(1.1 * now + 1),
    tilt: tilts(e),
    breath: live * depth(e) * (0.5 - 0.5 * Math.cos(b + 0.35 * Math.sin(b))),
    runs: now + 1.4 * read(e, WIDE - 1),
    waves: 1 + 1.6 * k + 2.5 * gust(e) + 2 * blast(e),
    heels: Math.sin(n),
    strides: k,
    upper: smooth(e, 11.72, 12.1),
    fore: smooth(e, 11.88, 12.3),
    swings: arm(e),
    late: arm(e - 0.09),
    close: close(e),
    folds: 0.12 * smooth(e, 12, 13) + 0.1 * Math.max(0, arm(e) / 0.2) + 0.1 * smooth(e, 29.4, 29.9)
  };
}
