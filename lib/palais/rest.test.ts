import { describe, expect, it } from 'vitest';
import { createRest } from './rest';
import { createSharpness } from './sharpness';

/** Pictures drawn out of 60 a second, from `from` to `to` seconds. */
function drawn(rest: ReturnType<typeof createRest>, from: number, to: number, calm: boolean, size = '390 760') {
  let n = 0;
  for (let i = Math.round(from * 60); i < Math.round(to * 60); i++) {
    rest.next(i / 60, calm, size);
    if (!rest.skip) n++;
  }
  return n;
}

describe('the palace at rest', () => {
  it('draws everything while one walks, half of it two seconds after one stops', () => {
    const rest = createRest(1 / 32);
    expect(drawn(rest, 0, 3, false)).toBe(180);
    expect(drawn(rest, 3, 4.9, true)).toBe(114);
    expect(drawn(rest, 6, 7, true)).toBe(30);
  });

  it('is there again at the first step', () => {
    const rest = createRest(1 / 32);
    drawn(rest, 0, 4, true);
    expect(drawn(rest, 4, 5, false)).toBe(60);
  });

  it('draws at once in a new size', () => {
    const rest = createRest(1);
    drawn(rest, 0, 3.5, true);
    expect(rest.skip).toBe(true);
    rest.next(3.5, true, '760 390');
    expect(rest.skip).toBe(false);
  });

  it('waits for the picture to be as sharp as it gets', () => {
    const rest = createRest(1 / 32);
    const sharpness = createSharpness(1, 1.5);
    let sharp = 1;
    for (let i = 0; i < 60 * 8; i++) {
      if (!rest.slow) sharp = sharpness(1 / 60);
      rest.next(i / 60, true, `390 760 ${sharp}`);
    }
    expect(sharp).toBe(1.5);
    expect(rest.slow).toBe(true);
  });

  it('hardly draws where nothing moves, and never slows down where it should not', () => {
    const still = createRest(1);
    drawn(still, 0, 3, true);
    expect(drawn(still, 3, 7, true)).toBeLessThanOrEqual(5);
    expect(drawn(createRest(0), 0, 5, true)).toBe(300);
  });
});
