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
/** A film is heavier than a walk: a device that has already struggled starts it no sharper than this. */
const FILM = 1;

/** As light as the picture gets. */
export const LOWEST = 0.75;

export function createSharpness(first: number, max: number, min = LOWEST) {
  let value = first;
  let ceiling = max;
  let slow = SLOW;
  let frames = 0;
  let time = 0;
  /** How it was before giving way. */
  let before: { fps: number; value: number } | null = null;
  let raised = false;
  let struggled = false;
  let filming = false;
  /** What proved too much. The page freezes for a moment when it gives way, so it is only tried again standing still. */
  let heavy = Infinity;
  let stood = true;

  /**
   * @param dt seconds since the last image
   * @param film the film is playing: nothing is tried that could make it stutter
   * @param calm the visitor stands still
   * @returns the sharpness to draw with
   */
  return function next(dt: number, film = false, calm = true): number {
    if (film !== filming) {
      filming = film;
      frames = time = 0;
      if (film && struggled) value = Math.max(min, Math.min(value, FILM));
    }
    // A hidden tab, not a slow one
    if (dt > 0.25) {
      frames = time = 0;
      return value;
    }
    frames++;
    time += dt;
    stood &&= calm;
    if (time < WINDOW) return value;
    const fps = frames / time;
    const rested = stood;
    frames = time = 0;
    stood = true;

    if (fps < slow) {
      struggled = true;
      // One notch too many: it is not tried again
      if (raised) ceiling = Math.max(min, value - STEP);
      raised = false;
      if (value > min) {
        before ??= { fps, value };
        heavy = value;
        value = Math.max(min, value - STEP);
      } else if (before && fps < before.fps * HELPS) {
        value = Math.min(before.value, ceiling);
        slow = fps * 0.8;
        before = null;
        heavy = Infinity;
      }
    } else if (fps >= FULL) {
      slow = SLOW;
      before = null;
      if (value === max) struggled = false; // it was only getting ready
      if (value < ceiling && !film && (rested || value + STEP < heavy)) {
        value = Math.min(ceiling, value + STEP);
        raised = true;
      }
    }
    return value;
  };
}
