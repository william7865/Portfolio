import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';
import { filmAt, FILM_FROM, FILM_LEADS, grantedAt, LENGTH, LINES, OPENS, RESTS, SCORE, voiceAt, type Line } from './film';
import { DOUBLE, NIGHT, nightAt } from './night';
import { viewAt } from './path';
import { TERRACE as P } from './rooms';
import { BLOCKS, FROM } from './stations';
import { stepsAt } from './steps';

const every = (dt = 1 / 30) => Array.from({ length: Math.ceil(LENGTH / dt) + 1 }, (_, i) => Math.min(LENGTH, i * dt));
const deg = 180 / Math.PI;
/** Which way it looks: degrees to the left, degrees up. */
const way = ({ pos, look }: ReturnType<typeof filmAt>) => {
  const [x, y, z] = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]];
  return { left: Math.atan2(-x, -z) * deg, up: Math.atan2(y, Math.hypot(x, z)) * deg };
};

/** Where a point falls in the picture of the film, 1572 by 720. */
const seen = (e: number, [px, py, pz]: [number, number, number]): [x: number, y: number] => {
  const f = filmAt(e);
  const { left, up } = way(f);
  const [s, c, t, k] = [Math.sin(left / deg), Math.cos(left / deg), Math.sin(up / deg), Math.cos(up / deg)];
  const [x, y, z] = [px - f.pos[0], py - f.pos[1], pz - f.pos[2]];
  const far = -s * k * x + t * y - c * k * z;
  const focal = 360 / Math.tan(f.fov / 2 / deg);
  const scale = focal / far;
  return [786 + scale * (c * x - s * z), 360 + focal * (f.rise ?? 0) - scale * (s * t * x + k * y + c * t * z)];
};
/** The child, `up` metres above the carpet and `ahead` of their own middle. */
const child = (e: number, up: number, ahead = 0, right = 0) => {
  const n = nightAt(e);
  return seen(e, [DOUBLE.x + n.strays + right, P + 0.03 + up, DOUBLE.z - n.walked - n.leads - ahead]);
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

  it('has the child where the film has them, and as tall', () => {
    // The top of their hair, across and down, then how far under it the right corner of their coat is
    for (const [e, x, y, tall] of [[17.5, 861, 446, 209], [18, 846, 444, 203], [19, null, null, 188], [19.5, 739, null, 188], [24, 716, 476, 154], [27, 723, 469, 135], [31, 725, 466, 118], [33, 728, 457, 112]] as const) {
      const [top, corner] = [child(e, 1.46), child(e, 0.34, 0, 0.23)];
      expect((corner[1] - top[1]) / tall, `at ${e}`).toBeGreaterThan(0.95);
      expect((corner[1] - top[1]) / tall, `at ${e}`).toBeLessThan(1.05);
      // (from 18.5 to 20 s the film cuts to its last view, where this one is still turning)
      if (x) expect(Math.abs(top[0] - x), `at ${e}`).toBeLessThan(8);
      if (y) expect(Math.abs(top[1] - y), `at ${e}`).toBeLessThan(9);
    }
    // On the ground, a little above the lower edge
    expect(Math.abs(child(17.5, 0)[1] - 710)).toBeLessThan(8);
  });

  it('has both their boots in the picture at 17.5 s, with some carpet under them', () => {
    const { left, right } = stepsAt(nightAt(17.5));
    for (const [f, side] of [[left, -0.064], [right, 0.064]] as const) {
      // Their heel, then the tip of their toes
      for (const x of [-0.05, 0.13]) {
        const [, y] = child(17.5, 0.064 + f.up + x * Math.sin(f.pitch) - 0.064 * Math.cos(f.pitch), f.along + x * Math.cos(f.pitch) + 0.064 * Math.sin(f.pitch), side);
        expect(y).toBeGreaterThan(660);
        expect(y).toBeLessThan(717);
      }
    }
  });

  it('keeps upright what stands upright, however high it looks', () => {
    for (const e of every(0.1)) expect(way(filmAt(e)).up, `at ${e.toFixed(1)}`).toBeLessThan(4.7);
  });

  it('never loses sight of the giant', () => {
    const chest = [0, NIGHT.throne.y + 6, NIGHT.throne.z] as [number, number, number];
    for (const e of every(0.1)) {
      const f = filmAt(e);
      // A wide screen takes in about 45° on either side, a square one 24°
      expect(Math.abs(way(f).left - way({ ...f, look: chest }).left), `at ${e.toFixed(1)}`).toBeLessThan(26);
      expect(Math.abs(seen(e, chest)[1] - 360), `at ${e.toFixed(1)}`).toBeLessThan(270);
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
