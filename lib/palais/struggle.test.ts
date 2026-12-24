import { describe, expect, it } from 'vitest';
import { createStruggle } from './struggle';

/** Seconds before it says something, or null after a minute. */
function said(fps: (t: number) => number) {
  const next = createStruggle();
  for (let t = 0; t < 60; ) {
    const dt = 1 / fps(t);
    t += dt;
    if (next(dt)) return t;
  }
  return null;
}

describe('a device that cannot follow', () => {
  it('is noticed after ten seconds, crawling or not', () => {
    expect(said(() => 14)).toBeCloseTo(10.4, 0);
    expect(said(() => 1.5)).toBeLessThan(13);
  });
  it('is told once', () => {
    const next = createStruggle();
    let times = 0;
    for (let i = 0; i < 900; i++) if (next(1 / 14)) times++;
    expect(times).toBe(1);
  });
  it('is left alone at 24 images a second, and after a moment of trouble', () => {
    expect(said(() => 24)).toBeNull();
    expect(said((t) => (t % 12 < 8 ? 10 : 60))).toBeNull();
  });
  it('is not mistaken for a tab one left', () => {
    const next = createStruggle();
    let any = false;
    for (let i = 0; i < 20; i++) {
      any ||= next(30);
      for (let k = 0; k < 30; k++) any ||= next(1 / 60);
    }
    expect(any).toBe(false);
  });
});
