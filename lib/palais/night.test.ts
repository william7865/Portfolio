import { describe, expect, it } from 'vitest';
import { filmLength } from './film';
import { ashOf, DAY, NIGHT, NIGHT_COURT, NIGHT_FROM, nightAt, nightfall, REST, STARES, voiceAt, type Night } from './night';
import { BLOCKS } from './stations';

const steps = { walk: 10.11, pause: 1.7, sitting: 2.2 };
const at = nightfall(steps);
const every = (from: number, to: number, dt = 1 / 30) => Array.from({ length: Math.ceil((to - from) / dt) }, (_, i) => from + i * dt);

describe('the night', () => {
  it('leaves the hall alone until he is seated', () => {
    for (const e of [-1, 0, 5, 14, at.lanterns - 0.01]) expect(nightAt(e, steps)).toBe(DAY);
  });

  it('blows the lanterns out from the gate to the throne, his last', () => {
    let last = 100;
    for (const e of every(at.lanterns, at.reveal)) {
      const { out, on, black } = nightAt(e, steps);
      if (on) break;
      expect(out).toBeLessThanOrEqual(last);
      if (out < -47) expect(e).toBeGreaterThan(at.lanterns + 1.5);
      if (black > 0) expect(out).toBeLessThan(-47);
      last = out;
    }
  });

  it('brings light back in order: the sky, the cloths, him, his dragon', () => {
    const when = (k: (n: Night) => boolean) => every(at.reveal, at.ends).find((e) => k(nightAt(e, steps)))!;
    const [sky, cloths, king, dragon, ash] = [when((n) => n.glow > 0.5), when((n) => n.foot < -20), when((n) => n.king > 0.5), when((n) => n.whole > 0.5), when((n) => n.ash > 0)];
    expect(sky).toBeLessThan(cloths);
    expect(cloths).toBeLessThan(king);
    expect(king).toBeLessThan(dragon);
    expect(dragon).toBeLessThan(ash);
  });

  it('has a dragon that stops to look, then goes, and never turns back', () => {
    let last = 0;
    for (const e of every(at.reveal, at.ends)) {
      const { head } = nightAt(e, steps);
      expect(head).toBeGreaterThanOrEqual(last - 1e-9);
      last = head;
    }
    expect(nightAt(at.dragon + 2, steps).head).toBeCloseTo(STARES);
    expect(nightAt(at.dragon + 2, steps).whole).toBe(1);
    expect(nightAt(at.ash, steps).whole).toBe(0);
  });

  it('comes to rest exactly as whoever comes straight to the letter finds it', () => {
    const end = nightAt(filmLength(steps), steps);
    for (const k of Object.keys(REST) as (keyof Night)[]) {
      if (typeof REST[k] === 'number') expect(end[k] as number, k).toBeCloseTo(REST[k] as number);
      else expect(end[k], k).toBe(REST[k]);
    }
  });

  it('turns the whole court to ash, those nearest to him first', () => {
    for (const c of NIGHT_COURT) {
      expect(ashOf(0, c.far)).toBe(0);
      expect(ashOf(1, c.far)).toBe(1);
    }
    const [near, far] = [Math.min(...NIGHT_COURT.map((c) => c.far)), Math.max(...NIGHT_COURT.map((c) => c.far))];
    expect(ashOf(0.5, near)).toBeGreaterThan(ashOf(0.5, far));
  });

  it('seats its court on the lanes, facing him, without a crush', () => {
    NIGHT_COURT.forEach((c, i) => {
      expect(Math.abs(c.x)).toBeGreaterThan(NIGHT.mirror + 0.9);
      expect(Math.abs(c.x)).toBeLessThan(NIGHT.lane - 0.9);
      expect(c.z).toBeGreaterThan(NIGHT.stairs.from + 1.5);
      expect(Math.cos(c.ry)).toBeLessThan(0);
      for (const o of NIGHT_COURT.slice(i + 1)) expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(1.8);
    });
  });

  it('gives him two lines, long enough to be read, and never both at once', () => {
    const heard = every(0, at.ends).map((e) => voiceAt(e, steps));
    for (const line of ['who', 'speak'] as const) expect(heard.filter((v) => v?.line === line && v.force > 0.9).length / 30, line).toBeGreaterThan(1.4);
    expect(voiceAt(5, steps)).toBeNull();
    expect(voiceAt(at.ends, steps)).toBeNull();
  });

  it('is there before the letter is', () => {
    expect(NIGHT_FROM).toBeLessThan(BLOCKS.contact[0] - 0.12);
  });
});
