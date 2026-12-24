import { describe, expect, it } from 'vitest';
import { LENGTH } from './film';
import { AFTER, ALONE, ASH, ashOf, DOUBLE, EVE, LOOKS_BACK, NIGHT, NIGHT_COURT, nightAt, STORM, track } from './night';

const every = (from = 0, to = LENGTH, dt = 1 / 30) => Array.from({ length: Math.ceil((to - from) / dt) }, (_, i) => from + i * dt);

describe('what happens in the great hall', () => {
  it('waits for the visitor', () => {
    expect(EVE).toMatchObject({ whole: 0, burst: -1, ash: -1, glow: 0, lines: 0, split: 0, bolt: -1, rests: 0, walked: 0 });
    expect(nightAt(-1)).toEqual(EVE);
  });

  it('comes to rest', () => {
    expect(AFTER).toMatchObject({ whole: 0, glow: 0, lines: 0, split: 0, bolt: -1, rests: 1 });
    expect(nightAt(LENGTH + 60).walked).toBeCloseTo(AFTER.walked);
    for (const c of NIGHT_COURT) expect(ashOf(AFTER.ash, c)).toBe(1);
  });

  it('happens in order: the dragon, the ash, the lightning, the walk', () => {
    const when = (k: (n: ReturnType<typeof nightAt>) => boolean) => every().find((e) => k(nightAt(e)))!;
    const order = [when((n) => n.whole > 0.5), when((n) => n.jaws > 0.45), when((n) => n.ash > 0), when((n) => n.burst > 0.3), when((n) => n.glow > 0.5), when((n) => n.split > 0.5), when((n) => n.walked > 0.1)];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('has a dragon that never turns back, and is gone for good', () => {
    let last = -Infinity;
    for (const e of every()) {
      const n = nightAt(e);
      expect(n.dragon).toBeGreaterThanOrEqual(last - 1e-9);
      last = n.dragon;
      if (e > 9) expect(n.whole).toBe(0);
    }
    expect(nightAt(5).whole).toBe(1);
  });

  it('turns the whole court to ash, the right side first, before the lightning', () => {
    for (const c of NIGHT_COURT) {
      expect(ashOf(nightAt(ASH.from - 0.05).ash, c)).toBe(0);
      expect(ashOf(nightAt(11.2).ash, c), `${c.x} ${c.z}`).toBe(1);
      let last = 0;
      for (const e of every(7, 12)) {
        const now = ashOf(nightAt(e).ash, c);
        expect(now).toBeGreaterThanOrEqual(last);
        last = now;
      }
    }
    const burnt = (side: number) => NIGHT_COURT.filter((c) => c.x * side > 0).reduce((s, c) => s + ashOf(nightAt(9).ash, c), 0);
    expect(burnt(1)).toBeGreaterThan(burnt(-1) * 1.2);
  });

  it('strikes for less than two seconds', () => {
    for (const e of every()) {
      const { glow, lines, split, bolt } = nightAt(e);
      if (e > STORM.from && e < STORM.to + 0.1) expect(bolt).toBeLessThanOrEqual(6);
      else expect([glow, lines, split, bolt]).toEqual([0, 0, 0, -1]);
    }
  });

  it('lets the visitor and the child walk without a jump, never into each other nor onto the old servant', () => {
    let last = nightAt(0);
    for (const e of every()) {
      const n = nightAt(e);
      expect(n.walked).toBeGreaterThanOrEqual(last.walked);
      expect(n.walked - last.walked).toBeLessThan(0.06);
      expect(Math.hypot(n.strays, n.leads), `at ${e.toFixed(2)}`).toBeGreaterThan(0.55);
      last = n;
    }
    expect(DOUBLE.z - last.walked - last.leads).toBeGreaterThan(ALONE.z + 6);
    expect(ALONE.z).toBeGreaterThan(NIGHT.lower.from + 2);
  });
});

describe('the child who goes ahead', () => {
  it('never goes back, and never faster than one walks', () => {
    let last = EVE.walked + EVE.leads;
    for (const e of every(0, LENGTH + 1)) {
      const { walked, leads, hurry } = nightAt(e);
      expect(walked + leads, `at ${e.toFixed(2)}`).toBeGreaterThanOrEqual(last - 1e-9);
      expect((walked + leads - last) * 30, `at ${e.toFixed(2)}`).toBeLessThan(1.45);
      expect(hurry).toBeGreaterThanOrEqual(0);
      expect(hurry).toBeLessThanOrEqual(1);
      last = walked + leads;
    }
  });

  it('stands still until the visitor sets off, and once the film is over', () => {
    for (const e of every(0, 14.7)) expect(nightAt(e)).toMatchObject({ hurry: 0, leads: EVE.leads, strays: EVE.strays, glance: 0, looks: 0 });
    expect(nightAt(17).hurry).toBe(1);
    expect(AFTER.hurry).toBe(0);
    const { hurry, leads, strays, glance, looks } = nightAt(LENGTH + 60);
    expect({ hurry, leads, strays, glance, looks }).toEqual({ hurry: 0, leads: AFTER.leads, strays: AFTER.strays, glance: 0, looks: AFTER.looks });
  });

  it('looks back at them once, then up at the giant', () => {
    const [glances, looks] = [every().map((e) => nightAt(e).glance), every().map((e) => nightAt(e).looks)];
    expect(Math.max(...glances)).toBeCloseTo(LOOKS_BACK ? 0.66 : 0);
    expect(Math.min(...glances)).toBe(0);
    for (const e of [17.6, 18.2, 20, 24]) expect(nightAt(e).glance).toBe(0);
    looks.forEach((v, i) => expect(v).toBeGreaterThanOrEqual((looks[i - 1] ?? 0) - 1e-9));
    expect(Math.max(...looks)).toBeCloseTo(LOOKS_BACK ? 0.19 : 0);
  });
});

describe('a track', () => {
  it('goes through its keys and never past them', () => {
    const t = track([[0, 0], [1, 2], [2, 2], [4, -1]]);
    expect([0, 1, 2, 4].map(t)).toEqual([0, 2, 2, -1]);
    expect(t(-3)).toBe(0);
    expect(t(9)).toBe(-1);
    for (let x = 0; x < 4; x += 0.05) {
      expect(t(x)).toBeLessThanOrEqual(2 + 1e-9);
      expect(t(x)).toBeGreaterThanOrEqual(-1 - 1e-9);
    }
  });
});
