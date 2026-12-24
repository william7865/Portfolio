/** Fewer images a second than this is no walk any more. */
const SLOW = 20;
/** For that many seconds on end: about five for the picture to get as light as it can (sharpness.ts), then five more. */
const SECONDS = 10;

/** Notices, once, that the device cannot follow. */
export function createStruggle() {
  let frames = 0;
  let time = 0;
  let slow = 0;
  let told = false;
  /** @param dt seconds since the last image */
  return function next(dt: number): boolean {
    if (told) return false;
    // One comes back to the tab, or the device wakes up
    if (dt > 2) {
      frames = time = slow = 0;
      return false;
    }
    frames++;
    time += dt;
    if (time < 1) return false;
    slow = frames / time < SLOW ? slow + time : 0;
    frames = time = 0;
    return (told = slow >= SECONDS);
  };
}
