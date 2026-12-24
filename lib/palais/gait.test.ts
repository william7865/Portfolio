import { describe, expect, it } from 'vitest';
import { gaitAt, swing, type Hangs } from './gait';

const HANGING: Hangs[] = ['cloak', 'cord', 'hair', 'brush'];
const deg = (r: number) => (r * 180) / Math.PI;

describe('how whoever came before the giant moves', () => {
  it('never jerks: what hangs moves on from where it was', () => {
    for (const what of HANGING)
      for (let e = 0; e < 33.4; e += 1 / 60) {
        const [a, b] = [swing(what, e), swing(what, e + 1 / 60)];
        for (const k of [0, 1] as const) expect(Math.abs(deg(b[k] - a[k])), `${what} at ${e.toFixed(2)}`).toBeLessThan(what === 'brush' ? 5 : 2.2);
      }
  });

  it('stays close to the picture: a cloak that swings, not one that flies', () => {
    const most = (what: Hangs) => {
      let m = 0;
      for (let e = 0; e < 33.4; e += 0.02) for (const a of swing(what, e)) m = Math.max(m, Math.abs(deg(a)));
      return m;
    };
    expect(most('cloak')).toBeGreaterThan(4);
    expect(most('cloak')).toBeLessThan(9);
    expect(most('hair')).toBeLessThan(13);
    expect(most('cord')).toBeLessThan(10);
  });

  it('answers late: the hair before the cloak when the dragon bursts', () => {
    const peak = (what: Hangs) => {
      let [best, at] = [0, 0];
      for (let e = 8.4; e < 10; e += 0.01) if (swing(what, e)[1] > best) [best, at] = [swing(what, e)[1], e];
      return at;
    };
    expect(peak('hair')).toBeGreaterThan(8.6);
    expect(peak('cloak')).toBeGreaterThan(peak('hair') + 0.2);
  });

  it('leaves them still, on both feet, when the film ends', () => {
    for (const what of HANGING) for (const a of swing(what, 33.4)) expect(Math.abs(deg(a))).toBeLessThan(0.2);
    const end = gaitAt(33.4, null);
    expect(end.shifts).toBeCloseTo(0, 4);
    expect(end.rolls).toBeCloseTo(0, 4);
    expect(Math.abs(end.swings)).toBeLessThan(0.01);
    expect(end.upper).toBe(1);
    expect(end.fore).toBe(1);
  });

  it('does not move at all for whoever asked for less motion', () => {
    expect(gaitAt(33.4, null)).toEqual(gaitAt(33.4, null, 1));
    expect(gaitAt(33.4, 5).breath).not.toBe(gaitAt(33.4, null).breath);
  });

  it('rises and falls with each step, as heavily as in the film', () => {
    for (const [low, high] of [[20.08, 20.75], [22.45, 23], [26, 26.55], [30.7, 31.2]] as const) {
      expect(gaitAt(low, null).sinks, `at ${low}`).toBeGreaterThan(0.07);
      expect(gaitAt(high, null).sinks, `at ${high}`).toBeLessThan(0.02);
    }
  });

  it('sets off without a jump when the film starts', () => {
    const idle = (e: number) => 1 - Math.min(1, Math.max(0, e / 1.2)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, e / 1.2)));
    for (let e = -0.2; e < 1.5; e += 1 / 60) expect(Math.abs(gaitAt(e + 1 / 60, 40 + e, idle(e + 1 / 60)).shifts - gaitAt(e, 40 + e, idle(e)).shifts), `at ${e.toFixed(2)}`).toBeLessThan(0.001);
  });

  it('buckles under the lightning, and before they walk only then', () => {
    expect(gaitAt(12.2, null).sinks).toBeGreaterThan(0.06);
    expect(gaitAt(12.2, null).bows).toBeGreaterThan(0.2);
    for (const e of [3, 9, 14.5]) expect(gaitAt(e, null).sinks).toBe(0);
  });
});
