import { describe, expect, it } from 'vitest';
import { createSharpness } from './sharpness';

/** Draws for some seconds, on a device whose pace depends on the sharpness. */
function draw(next: (dt: number) => number, seconds: number, pace: (sharpness: number) => number, from: number) {
  const seen = [from];
  for (let t = 0; t < seconds; ) {
    const dt = 1 / pace(seen.at(-1)!);
    t += dt;
    const s = next(dt);
    if (s !== seen.at(-1)) seen.push(s);
  }
  return seen;
}

describe('sharpness', () => {
  it('stays where it is on a device that keeps up', () => {
    expect(draw(createSharpness(1.5, 1.5), 30, () => 60, 1.5)).toEqual([1.5]);
    expect(draw(createSharpness(1.25, 1.4), 30, () => 60, 1.25)).toEqual([1.25, 1.4]);
  });

  it('gives way on a device that struggles, and stays there', () => {
    const pace = (s: number) => Math.min(60, 54 / (s * s));
    expect(draw(createSharpness(1.5, 1.5), 40, pace, 1.5)).toEqual([1.5, 1.25, 1]);
  });

  it('comes back when giving way changes nothing, as under a battery saver', () => {
    const next = createSharpness(1.5, 1.5);
    expect(draw(next, 40, () => 30, 1.5)).toEqual([1.5, 1.25, 1, 0.75, 1.5]);
    // Plugged in, then a real struggle: it gives way again
    expect(draw(next, 5, () => 60, 1.5)).toEqual([1.5]);
    expect(draw(next, 4, () => 40, 1.5)[1]).toBe(1.25);
  });

  it('does not go back and forth', () => {
    const pace = (s: number) => (s > 1.1 ? 40 : 60);
    const seen = draw(createSharpness(1.5, 1.5), 120, pace, 1.5);
    expect(seen).toEqual([1.5, 1.25, 1, 1.25, 1]);
  });

  it('does not take a hidden tab for a slow one', () => {
    const next = createSharpness(1.5, 1.5);
    for (let i = 0; i < 20; i++) expect(next(2)).toBe(1.5);
  });
});
