import { describe, expect, it } from 'vitest';
import { COURT } from './court';
import { AUDIENCE, bars, cuts, filmAt, filmLength, FILM_FROM, score } from './film';
import { NIGHT, NIGHT_COURT, nightAt, nightfall } from './night';
import { CANDLES, COLUMN_ROWS, NAVE, TERRACE } from './rooms';
import { BLOCKS, EMPEROR_FROM } from './stations';

const steps = { walk: 10.11, pause: 1.7, sitting: 2.2 };
const length = filmLength(steps);
/** Roughly his way: from behind the screen, forward, then across to his throne. */
const him = (e: number) => {
  const way: [number, number, number][] = [[0, -4.6, -48], [2, -3, -47.4], [4, -2.35, -45.2], [5.5, -2.15, -43.5], [7, -0.7, -42.75], [8.5, 0, -42.9], [10, 0, -43.16]];
  const i = Math.max(0, way.findLastIndex(([t]) => e >= t));
  const [a, b] = [way[i]!, way[Math.min(way.length - 1, i + 1)]!];
  const k = b[0] > a[0] ? Math.min(1, (e - a[0]) / (b[0] - a[0])) : 0;
  return { x: a[1] + (b[1] - a[1]) * k, y: 2.4, z: a[2] + (b[2] - a[2]) * k };
};
/** The hall gives way to the night at the end of this shot. */
const HALL = 5;
const every = (dt = 1 / 30) => Array.from({ length: Math.ceil(length / dt) + 1 }, (_, i) => i * dt);

describe('the film of his entrance', () => {
  it('is short, and starts once the visitor is in the hall', () => {
    // Two scenes: he sits down, then the night. Whoever has seen enough can skip it
    expect(length).toBeLessThanOrEqual(35);
    expect(cuts(steps)[HALL]).toBeLessThanOrEqual(16);
    expect(FILM_FROM).toBeGreaterThan(EMPEROR_FROM);
    expect(FILM_FROM).toBeLessThan(BLOCKS.contact[0] - 0.4);
  });

  it('moves without a jump, but for its cuts', () => {
    const at = cuts(steps);
    expect(at).toHaveLength(10);
    let last = filmAt(0, steps, him(0));
    for (const e of every().slice(1)) {
      const now = filmAt(e, steps, him(e));
      if (now.shot === last.shot) {
        now.pos.forEach((v, d) => expect(Math.abs(v - last.pos[d]!), `at ${e.toFixed(2)}`).toBeLessThan(0.36));
        expect(Math.abs(now.fov - last.fov)).toBeLessThan(0.2);
      } else expect(at.some((c) => Math.abs(c - e) < 0.05), `a cut at ${e.toFixed(2)}`).toBe(true);
      last = now;
    }
  });

  it('never goes through a column, a candle stand or one of the court', () => {
    for (const e of every()) {
      const { pos: [x, y, z], shot } = filmAt(e, steps, him(e));
      expect(y).toBeGreaterThan(1.9);
      if (shot > HALL) continue;
      expect(z, 'behind the back wall').toBeGreaterThan(-48.5);
      for (const cz of COLUMN_ROWS) expect(Math.hypot(Math.abs(x) - NAVE.x, z - cz)).toBeGreaterThan(0.9);
      if (y > 4) continue;
      for (const [cx, cz] of CANDLES) expect(Math.hypot(x - cx, z - cz)).toBeGreaterThan(0.6);
      for (const c of COURT) expect(Math.hypot(x - c.x, z - c.z), `shot ${shot} at ${e.toFixed(2)}: ${c.x} ${c.z}`).toBeGreaterThan(0.9);
    }
  });

  it('stands clear of the cloths, the court and the visitor in the night', () => {
    for (const e of every()) {
      const { pos: [x, y, z], shot } = filmAt(e, steps, him(e));
      if (shot <= HALL) continue;
      expect(Math.abs(x), `shot ${shot}`).toBeLessThan(NIGHT.mirror + 1.4);
      expect(y).toBeGreaterThan(TERRACE + 0.6);
      if (y > 5) continue;
      expect(z, 'in the stairs').toBeGreaterThan(NIGHT.stairs.from + 2);
      expect(Math.hypot(x - NIGHT.visitor.x, z - NIGHT.visitor.z), `shot ${shot} at ${e.toFixed(2)}`).toBeGreaterThan(1.2);
      for (const c of NIGHT_COURT) expect(Math.hypot(x - c.x, z - c.z), `shot ${shot} at ${e.toFixed(2)}: ${c.x} ${c.z}`).toBeGreaterThan(1.4);
    }
  });

  it('changes place in the dark, and only then', () => {
    let on = false;
    for (const e of every()) {
      const night = nightAt(e, steps);
      const { shot } = filmAt(e, steps, him(e));
      expect(night.on && shot < HALL).toBe(false);
      if (shot > HALL) expect(night.on, `shot ${shot}`).toBe(true);
      if (night.on !== on) expect(night.black).toBe(1);
      on = night.on;
    }
    expect(nightfall(steps).ends).toBeCloseTo(length);
    expect(nightfall(steps).lanterns).toBeCloseTo(cuts(steps)[HALL]!);
  });

  it('keeps him in the picture from the moment he comes out', () => {
    for (const e of every(0.1).filter((t) => t > 3)) {
      const f = filmAt(e, steps, him(e));
      if (f.shot > HALL) continue; // the night has its own giant
      const { x, y, z } = him(e);
      const angle = (a: number[], b: number[]) => {
        const dot = a.reduce((s, v, i) => s + v * b[i]!, 0);
        return (Math.acos(dot / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI;
      };
      const off = angle([f.look[0] - f.pos[0], f.look[1] - f.pos[1], f.look[2] - f.pos[2]], [x - f.pos[0], y + 2.2 - f.pos[1], z - f.pos[2]]);
      // Half the width of a wide screen is about 0.8 times its lens
      expect(off, `shot ${f.shot} at ${e.toFixed(1)}`).toBeLessThan(f.fov * 0.8);
    }
  });

  it('keeps the giant in the picture, whichever way the screen is turned', () => {
    // Middle of his chest
    const chest = [0, NIGHT.throne.y + 5.4, NIGHT.throne.z];
    for (const e of every(0.1)) {
      const f = filmAt(e, steps, him(e));
      if (f.shot <= HALL || f.shot === 8) continue; // from behind him, one sees his shoulder
      const flat = (p: readonly number[]) => Math.atan2(p[0]! - f.pos[0], -(p[2]! - f.pos[2]));
      expect((Math.abs(flat(chest) - flat(f.look)) * 180) / Math.PI, `shot ${f.shot} at ${e.toFixed(1)}`).toBeLessThan(6);
    }
  });

  it('puts the visitor down exactly where the letter waits', () => {
    const f = filmAt(length, steps, him(length));
    AUDIENCE.pos.forEach((v, d) => expect(f.pos[d]).toBeCloseTo(v));
    AUDIENCE.look.forEach((v, d) => expect(f.look[d]).toBeCloseTo(v));
    expect(f.fov).toBeCloseTo(AUDIENCE.fov);
    expect(f.aside).toBeCloseTo(1);
    expect(f.soft).toBeCloseTo(0);
    expect(f.roll).toBeCloseTo(0);
  });

  it('beats a drum on every cut but the last, which is silent', () => {
    const drums = score(steps).filter((s) => s.kind === 'drum').map((s) => s.at);
    for (const c of cuts(steps).slice(1, 9)) expect(drums.some((d) => Math.abs(d - c) < 0.01), `cut at ${c}`).toBe(true);
    expect(Math.max(...drums)).toBeLessThan(cuts(steps)[9]!);
    drums.slice(1).forEach((d, i) => expect(d).toBeGreaterThan(drums[i]!));
  });

  it('opens and closes the bars', () => {
    expect(bars(-1, steps)).toBe(0);
    expect(bars(0, steps)).toBe(0);
    expect(bars(5, steps)).toBe(1);
    expect(bars(length, steps)).toBe(0);
  });
});
