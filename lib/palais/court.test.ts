import { describe, expect, it } from 'vitest';
import { AVENUE, greeting } from './court';
import { FILM_FROM } from './film';
import { NIGHT, NIGHT_COURT } from './night';
import { viewAt } from './path';
import { TERRACE } from './rooms';
import { FROM } from './stations';

describe('those who serve him', () => {
  it('leave the avenue and the steps free', () => {
    for (let u = 0; u <= 3; u += 0.01) {
      const v = viewAt(u);
      for (const c of AVENUE) expect(Math.hypot(v.x - c.x, v.z - c.z), `u ${u.toFixed(2)}, ${c.x} ${c.z}`).toBeGreaterThan(2);
    }
  });

  it('greet the visitor who comes near, not the others', () => {
    expect(greeting(8)).toBe(0);
    expect(greeting(1.5)).toBeCloseTo(0.46);
  });
});

describe('the court of the great hall', () => {
  it('is bowed on its lanes, toward him, without a crush', () => {
    NIGHT_COURT.forEach((c, i) => {
      expect(Math.abs(c.x)).toBeGreaterThan(NIGHT.mirror + 0.9);
      expect(Math.abs(c.x)).toBeLessThan(NIGHT.lane - 0.8);
      expect(c.z, 'on the stairs').toBeGreaterThan(NIGHT.lower.from + 1.5);
      expect(Math.cos(c.ry)).toBeLessThan(0);
      for (const o of NIGHT_COURT.slice(i + 1)) expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(2.2);
    });
  });

  it('leaves the carpet to the visitor, until the film takes them along', () => {
    for (let u = FROM.hall - 0.4; u <= FILM_FROM; u += 0.01) {
      const v = viewAt(u);
      expect(Math.abs(v.x), `u ${u.toFixed(2)}`).toBeLessThan(NIGHT.mirror);
      expect(v.y).toBeGreaterThan(TERRACE + 1.4);
      for (const c of NIGHT_COURT) expect(Math.hypot(v.x - c.x, v.z - c.z), `u ${u.toFixed(2)}, ${c.x} ${c.z}`).toBeGreaterThan(2.4);
    }
  });
});
