/**
 * How sharp the 3D is drawn, in pixels per pixel of the page. It gives way when
 * the device struggles, and only for as long as that helps: a browser saving
 * the battery holds every page at 30 images a second, blurred or not.
 */

const STEP = 0.25;
/** Seconds of walking before each judgement. */
const WINDOW = 1.5;
const SLOW = 50;
const FULL = 58;
const HELPS = 1.15;

export function createSharpness(first: number, max: number, min = 0.75) {
  let value = first;
  let ceiling = max;
  let slow = SLOW;
  let frames = 0;
  let time = 0;
  /** How it was before giving way. */
  let before: { fps: number; value: number } | null = null;
  let raised = false;

  /** @param dt seconds since the last image  @returns the sharpness to draw with */
  return function next(dt: number): number {
    // A hidden tab, not a slow one
    if (dt > 0.25) {
      frames = time = 0;
      return value;
    }
    frames++;
    time += dt;
    if (time < WINDOW) return value;
    const fps = frames / time;
    frames = time = 0;

    if (fps < slow) {
      // One notch too many: it is not tried again
      if (raised) ceiling = Math.max(min, value - STEP);
      raised = false;
      if (value > min) {
        before ??= { fps, value };
        value = Math.max(min, value - STEP);
      } else if (before && fps < before.fps * HELPS) {
        value = Math.min(before.value, ceiling);
        slow = fps * 0.8;
        before = null;
      }
    } else if (fps >= FULL) {
      slow = SLOW;
      before = null;
      if (value < ceiling) {
        value = Math.min(ceiling, value + STEP);
        raised = true;
      }
    }
    return value;
  };
}
