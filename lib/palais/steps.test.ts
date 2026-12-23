import { describe, expect, it } from 'vitest';
import { LENGTH } from './film';
import { AFTER, EVE, nightAt } from './night';
import { stepsAt, TURN, type Foot } from './steps';

const every = (from = 0, to = LENGTH, dt = 1 / 60) => Array.from({ length: Math.ceil((to - from) / dt) }, (_, i) => from + i * dt);
/** The lowest points of a boot: its heel and where its toes bend, as [ahead, up]. */
const sole = ({ along, up, pitch }: Foot) => [-0.05, 0.085].map((x) => [along + x * Math.cos(pitch) + 0.064 * Math.sin(pitch), 0.064 + up + x * Math.sin(pitch) - 0.064 * Math.cos(pitch)] as const);
const down = (f: Foot) => Math.min(...sole(f).map(([, y]) => y)) < 0.002;

describe('the way the child walks', () => {
  it('always has a foot on the ground, and none under it', () => {
    for (const e of every()) {
      const { left, right } = stepsAt(nightAt(e));
      expect(down(left) || down(right), `at ${e.toFixed(2)}`).toBe(true);
      for (const f of [left, right]) for (const [, y] of sole(f)) expect(y, `at ${e.toFixed(2)}`).toBeGreaterThan(-0.004);
    }
  });

  it('leaves the foot that carries him where it was put', () => {
    let last = nightAt(16);
    for (const e of every(16, LENGTH)) {
      const now = nightAt(e);
      const slid = (['left', 'right'] as const).flatMap((side) => {
        const [a, b] = [stepsAt(last)[side], stepsAt(now)[side]];
        return !down(a) || !down(b) || a.pitch || b.pitch ? [] : [Math.abs(b.along + now.walked + now.leads - a.along - last.walked - last.leads)];
      });
      if (slid.length) expect(Math.min(...slid), `at ${e.toFixed(2)}`).toBeLessThan(1e-6);
      // Only at the very end does he draw the other one up to it
      if (e < 32.5) for (const s of slid) expect(s, `at ${e.toFixed(2)}`).toBeLessThan(1e-6);
      last = now;
    }
  });

  it('puts one foot before the other in the one second the film shows them best', () => {
    const apart = every(16.6, 17.6).map((e) => stepsAt(nightAt(e)).apart);
    expect(Math.max(...apart)).toBeGreaterThan(0.85);
    expect(Math.min(...apart)).toBeLessThan(-0.85);
    expect(TURN / 2).toBeGreaterThan(0.38);
    expect(TURN / 2).toBeLessThan(0.48);
    // His clothes were cut on the outline he has there: on his left foot
    expect(stepsAt(nightAt(17.5)).apart).toBeGreaterThan(0.85);
  });

  it('stands before he starts and once he has arrived, one foot a little ahead, his weight on it', () => {
    for (const n of [EVE, AFTER]) {
      expect(n.hurry).toBe(0);
      const { left, right, apart, shifts, turns } = stepsAt(n);
      for (const f of [left, right]) {
        expect(f.up).toBeCloseTo(0, 6);
        expect(f.pitch).toBeCloseTo(0, 6);
      }
      expect(Math.abs(apart)).toBeGreaterThan(0.1);
      expect(Math.abs(apart)).toBeLessThan(0.4);
      // Over the foot ahead: his left one is on the left
      expect(Math.sign(shifts)).toBe(-Math.sign(apart));
      expect(Math.abs(shifts)).toBeGreaterThan(0.008);
      expect(turns).toBeCloseTo(0, 6);
    }
  });

  it('opens his coat once he slows down, never on the outline it was cut on', () => {
    const opens = every().map((e) => stepsAt(nightAt(e)).opens);
    expect(stepsAt(nightAt(17.5)).opens).toBe(0);
    expect(stepsAt(nightAt(19.5)).opens).toBe(1);
    opens.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(opens[i - 1] ?? 0));
  });

  it('never jumps', () => {
    let last = stepsAt(nightAt(0));
    for (const e of every().slice(1)) {
      const now = stepsAt(nightAt(e));
      for (const side of ['left', 'right'] as const) for (const [k, most] of [['along', 0.06], ['up', 0.02], ['pitch', 0.17], ['leans', 0.17]] as const) expect(Math.abs(now[side][k] - last[side][k]), `${side} ${k} at ${e.toFixed(2)}`).toBeLessThan(most);
      last = now;
    }
  });
});
