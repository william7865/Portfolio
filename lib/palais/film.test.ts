import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import { filmAt, FILM_FROM, FILM_LEADS, grantedAt, LENGTH, LINES, OPENS, RESTS, SCORE, voiceAt, type Line } from './film';
import { DOUBLE, NIGHT, nightAt } from './night';
import { viewAt } from './path';
import { TERRACE as P } from './rooms';
import { BLOCKS, FROM } from './stations';

const every = (dt = 1 / 30) => Array.from({ length: Math.ceil(LENGTH / dt) + 1 }, (_, i) => Math.min(LENGTH, i * dt));
const deg = 180 / Math.PI;
/** Which way it looks: degrees to the left, degrees up. */
const way = ({ pos, look }: ReturnType<typeof filmAt>) => {
  const [x, y, z] = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]];
  return { left: Math.atan2(-x, -z) * deg, up: Math.atan2(y, Math.hypot(x, z)) * deg };
};

describe('the film of the great hall', () => {
  it('starts as one comes in, and ends where one can read', () => {
    expect(FILM_FROM).toBeGreaterThan(FROM.hall);
    expect(FILM_FROM).toBeLessThan(BLOCKS.hall[0]);
    expect(FILM_LEADS).toBeGreaterThan(BLOCKS.hall[0]);
    expect(FILM_LEADS).toBeLessThan(BLOCKS.hall[1]);
    expect(LENGTH).toBeLessThan(35);
  });

  it('is one single shot: it never jumps, nor turns too fast to follow', () => {
    let last = filmAt(0);
    for (const e of every().slice(1)) {
      const now = filmAt(e);
      now.pos.forEach((v, d) => expect(Math.abs(v - last.pos[d]!), `at ${e.toFixed(2)}`).toBeLessThan(0.08));
      const [a, b] = [way(last), way(now)];
      expect(Math.abs(a.left - b.left), `at ${e.toFixed(2)}`).toBeLessThan(1.3);
      expect(Math.abs(a.up - b.up), `at ${e.toFixed(2)}`).toBeLessThan(0.7);
      last = now;
    }
  });

  it('follows the visitor from behind, over the carpet', () => {
    for (const e of every()) {
      const { pos: [x, y, z] } = filmAt(e);
      const away = Math.hypot(x - DOUBLE.x, z - (DOUBLE.z - nightAt(e).walked));
      expect(away, `at ${e.toFixed(2)}`).toBeGreaterThan(2.4);
      expect(away, `at ${e.toFixed(2)}`).toBeLessThan(3);
      expect(Math.abs(x)).toBeLessThan(NIGHT.mirror - 1);
      expect(y - P).toBeGreaterThan(1.4);
      expect(y - P).toBeLessThan(2);
    }
  });

  it('never loses sight of the giant', () => {
    const chest = [0, NIGHT.throne.y + 6, NIGHT.throne.z] as [number, number, number];
    for (const e of every(0.1)) {
      const f = filmAt(e);
      const [seen, at] = [way(f), way({ ...f, look: chest })];
      // A wide screen takes in about 45° on either side, a square one 24°
      expect(Math.abs(seen.left - at.left), `at ${e.toFixed(1)}`).toBeLessThan(26);
      expect(Math.abs(seen.up - at.up), `at ${e.toFixed(1)}`).toBeLessThan(f.fov / 2 - 6);
    }
  });

  it('opens on what the visitor sees as they walk in, and leaves them where the walk goes on', () => {
    for (const [u, f] of [[FILM_FROM, OPENS], [FILM_LEADS, RESTS], [BLOCKS.hall[1], RESTS]] as const) {
      const v = viewAt(u);
      const { left, up } = way(f);
      expect(v.x).toBeCloseTo(f.pos[0]);
      expect(v.y).toBeCloseTo(f.pos[1]);
      expect(v.z).toBeCloseTo(f.pos[2]);
      expect(v.yaw * deg).toBeCloseTo(left);
      expect(v.pitch * deg).toBeCloseTo(up);
      expect(v.fov).toBeCloseTo(f.fov);
    }
  });
});

describe('what he says', () => {
  it('is heard one line at a time, long enough to be read', () => {
    const heard = every().map((e) => voiceAt(e));
    for (const line of Object.keys(LINES) as Line[]) {
      if (line === 'speak') continue;
      expect(heard.filter((v) => v?.line === line && v.force > 0.9).length / 30, line).toBeGreaterThan(0.6);
    }
    for (const v of heard) if (v) expect(v.force).toBeLessThanOrEqual(1);
    expect(voiceAt(-1)).toBeNull();
    expect(voiceAt(LENGTH)).toBeNull();
  });

  it('has a meaning in both languages', () => {
    for (const { palace } of [fr, en]) expect(Object.keys(palace.voice).sort()).toEqual(Object.keys(LINES).sort());
  });

  it('grants the visitor a word at the foot of the stairs, once', () => {
    expect(grantedAt(0)).toBeNull();
    expect(grantedAt(1)).toEqual({ line: 'speak', force: 1 });
    expect(grantedAt(3)).toBeNull();
  });

  it('plays every sound while the film lasts', () => {
    for (const { at, force } of SCORE) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(LENGTH);
      expect(force).toBeGreaterThan(0);
    }
    expect(SCORE.at(-1)!.kind).toBe('rest');
  });
});
