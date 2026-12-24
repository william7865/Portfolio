/**
 * How often the palace is drawn while nobody walks. A phone then draws half as
 * often, to stay cool; and where nothing moves at all, once a second is plenty.
 */

/** Seconds of calm before it slows down: longer than the sharpness takes to be judged, so that it is settled by then. */
const SETTLES = 2;

export type Rest = ReturnType<typeof createRest>;

/** @param every seconds between two pictures at rest; 0: never slows down */
export function createRest(every: number) {
  let since = 0;
  let drawn = -Infinity;
  let size = '';
  const rest = {
    /** Whether nobody walks and nothing is on its way. */
    calm: false,
    /** Whether it has slowed down. */
    slow: false,
    /** Whether this picture can be skipped: the last one stays on the screen. */
    skip: false,
    /**
     * @param t    seconds
     * @param calm nobody walks, no film plays, nothing is on its way
     * @param now  the size of the picture and its sharpness: a new one starts empty, and has to be drawn
     */
    next(t: number, calm: boolean, now: string) {
      if (!calm || now !== size) since = t;
      size = now;
      rest.calm = calm;
      rest.slow = every > 0 && t - since >= SETTLES;
      rest.skip = rest.slow && t - drawn < every;
      if (!rest.skip) drawn = t;
    }
  };
  return rest;
}
