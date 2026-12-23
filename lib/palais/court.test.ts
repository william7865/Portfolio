import { describe, expect, it } from 'vitest';
import { AVENUE, BOWS, clearOfCandles, COURT, gestureAt, greeting, KNEELS, ROOM, STANDS } from './court';
import { viewAt } from './path';
import { COLUMN_ROWS } from './rooms';
import { END } from './stations';

const steps = { walk: 10, pause: 1.7, sitting: 2.2 };

describe('the court', () => {
  it('leaves the way free', () => {
    for (let u = 2.6; u <= END; u += 0.01) {
      const v = viewAt(u);
      for (const c of COURT) {
        if (c.y) continue;
        // Forehead to the ground, one reaches a metre further
        for (const reach of [0, 0.5, 1]) {
          const [x, z] = [c.x + Math.sin(c.ry) * reach, c.z + Math.cos(c.ry) * reach];
          expect(Math.hypot(v.x - x, v.z - z), `u ${u.toFixed(2)}, ${c.x} ${c.z}`).toBeGreaterThan(ROOM + 0.35);
        }
      }
    }
  });

  it('leaves the avenue and the steps free too', () => {
    for (let u = 0; u <= 3; u += 0.01) {
      const v = viewAt(u);
      for (const c of AVENUE) expect(Math.hypot(v.x - c.x, v.z - c.z), `u ${u.toFixed(2)}, ${c.x} ${c.z}`).toBeGreaterThan(2);
    }
  });

  it('stands clear of columns, candles and one another', () => {
    COURT.forEach((c, i) => {
      expect(clearOfCandles(c), `${c.x} ${c.z}`).toBe(true);
      if (!c.y) for (const z of COLUMN_ROWS) expect(Math.hypot(Math.abs(c.x) - 4.6, c.z - z)).toBeGreaterThan(ROOM + 0.62);
      for (const o of COURT.slice(i + 1)) expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(0.98);
    });
  });

  it('looks toward the throne', () => {
    for (const c of COURT) {
      expect(Math.cos(c.ry), `${c.x} ${c.z}`).toBeLessThan(0);
      expect(Math.sin(c.ry) * c.x).toBeLessThan(0);
    }
  });

  it('kneels, bows, and rises to its knees once he is seated, without a jump', () => {
    for (const far of [1, 10, 32]) {
      expect(gestureAt(-1, far, steps)).toBe(STANDS);
      let last = gestureAt(0, far, steps);
      expect(last).toBe(STANDS);
      let deepest = 0;
      for (let e = 0; e < 40; e += 1 / 30) {
        const now = gestureAt(e, far, steps);
        expect(Math.abs(now - last)).toBeLessThan(0.05);
        deepest = Math.max(deepest, now);
        last = now;
      }
      expect(deepest).toBe(BOWS);
      expect(last).toBe(KNEELS);
      // Everyone has their forehead to the ground when he faces the hall
      expect(gestureAt(steps.walk, far, steps)).toBeCloseTo(BOWS);
    }
  });

  it('greets the visitor who comes near, not the others', () => {
    expect(greeting(8)).toBe(0);
    expect(greeting(1.5)).toBeCloseTo(0.46);
  });
});
