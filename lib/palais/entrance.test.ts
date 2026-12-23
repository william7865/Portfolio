import { describe, expect, it } from 'vitest';
import { CALM, cuesAt, GAZE } from './entrance';

const steps = { walk: 10, pause: 1.6, sitting: 2.1 };
const seated = 13.7;

describe('the entrance of the emperor', () => {
  it('leaves the hall as it was while he is away', () => {
    expect(cuesAt(-1, steps)).toEqual(CALM);
  });

  it('starts from calm, without a jump', () => {
    const { sat, ...rest } = cuesAt(0, steps);
    expect(sat).toBe(-1);
    for (const v of Object.values(rest)) expect(v).toBe(0);
  });

  it('never jumps from one picture to the next', () => {
    let last = cuesAt(0, steps);
    for (let e = 1 / 30; e < 20; e += 1 / 30) {
      const now = cuesAt(e, steps);
      for (const k of ['hush', 'dawn', 'follow', 'glory', 'head', 'whole'] as const) {
        expect(Math.abs(now[k] - last[k]), `${k} at ${e.toFixed(2)}`).toBeLessThan(0.05);
        expect(now[k]).toBeGreaterThanOrEqual(0);
        expect(now[k]).toBeLessThanOrEqual(1);
      }
      expect(now.head).toBeGreaterThanOrEqual(last.head - 1e-9);
      last = now;
    }
  });

  it('has the dragon whole, eyes on the visitor, while he stands before them', () => {
    const now = cuesAt(steps.walk + steps.pause * 0.6, steps);
    expect(now.whole).toBe(1);
    expect(now.head).toBeCloseTo(GAZE, 2);
    expect(now.glory).toBe(1);
  });

  it('settles once he is seated: the dragon is gone, his light stays', () => {
    const now = cuesAt(60, steps);
    expect(now.whole).toBe(0);
    expect(now.dawn).toBe(0);
    expect(now.follow).toBe(1);
    expect(now.glory).toBeCloseTo(0.5);
    expect(now.sat).toBeCloseTo(60 - seated);
  });
});
