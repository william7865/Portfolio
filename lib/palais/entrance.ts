/**
 * What the palace does when the emperor comes in, second by second. The hall
 * goes quiet and dark, light breaks from behind the screen, follows him, and
 * the golden disc and its dragon answer when he faces the visitor.
 */

export type Steps = { walk: number; pause: number; sitting: number };

export type Cues = {
  /** The hall holds its breath: every lamp but his goes down. */
  hush: number;
  /** Light behind the screen, before one sees him. */
  dawn: number;
  /** The light that walks with him. */
  follow: number;
  /** The disc behind the throne, the embers around him. */
  glory: number;
  /** The dragon of light: how far along its flight, and how whole. */
  head: number;
  whole: number;
  /** Seconds since he sat down, or -1. */
  sat: number;
};

export const CALM: Cues = { hush: 0, dawn: 0, follow: 0, glory: 0, head: 0, whole: 0, sat: -1 };

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where along its flight the dragon stops to look at the visitor. */
export const GAZE = 0.86;
/** Seconds before he stands still that it leaves the disc. */
const WAKES = 3.7;

/** @param e seconds since he set off, negative while he is away */
export function cuesAt(e: number, { walk, pause, sitting }: Steps): Cues {
  if (e < 0) return CALM;
  const stands = walk;
  const sits = walk + pause;
  const seated = sits + sitting;
  const wakes = stands - WAKES;
  // It flies out over the hall, comes back around him, slows down to look, and leaves as he sits
  const coming = GAZE * (1 - Math.pow(1 - Math.min(1, Math.max(0, (e - wakes) / (stands + 0.5 - wakes))), 1.7));
  const leaves = Math.min(1, Math.max(0, e - (sits + 0.35)) / (sitting + 0.7));
  return {
    hush: (0.6 * smooth(e, 0, 2.6) + 0.4 * smooth(e, 3.4, 5)) * (1 - 0.3 * smooth(e, seated, seated + 3)),
    dawn: smooth(e, 0.1, 1.2) * (1 - smooth(e, 3.4, 6)),
    follow: smooth(e, 1.2, 3.2),
    glory: smooth(e, stands - 2.4, stands + 0.5) * (1 - 0.5 * smooth(e, seated + 0.6, seated + 3.4)),
    head: coming + (1 - GAZE) * leaves * leaves * (1.5 - 0.5 * leaves),
    whole: smooth(e, wakes - 0.45, wakes + 0.65) * (1 - smooth(e, seated, seated + 1.3)),
    sat: e < seated ? -1 : e - seated
  };
}
