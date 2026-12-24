import { describe, expect, it } from 'vitest';
import { stillAt, viewAt, viewOf } from './path';
import { GROUND, groundAt, standing, STAIR, TERRACE, TIERS } from './rooms';
import { PROJECTS, FAMILIES, pictureOf } from './content';
import { FILES } from './files';
import { existsSync } from 'node:fs';
import { anchorAt, BLOCK_IDS, BLOCKS, END, FROM, opening, scrollFor, shown, stationAt, STATIONS, TOTAL, unrolled, visitAt } from './stations';
import { PAINTINGS } from './rooms';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';

const every = (step: number, from = 0, to = END) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Tops of the sections for screens of `unit` px, one of them `extra` px taller than planned. */
const layout = (unit: number, tall = -1, extra = 0) => {
  let y = 0;
  return STATIONS.map((s, i) => {
    const top = y;
    y += s.screens * unit + (i === tall ? extra : 0);
    return top;
  });
};

describe('from the scroll to the visit', () => {
  it('stays a reasonable length', () => {
    expect(TOTAL).toBeCloseTo(17.8);
    expect(TOTAL).toBeLessThanOrEqual(18);
  });

  it('follows the sections, whatever their height', () => {
    for (const [unit, tops] of [[800, layout(800)], [640, layout(640, 4, 500)], [640, layout(640, 0, 90)]] as const) {
      expect(visitAt(0, tops, unit)).toBe(0);
      STATIONS.forEach((s, i) => expect(visitAt(tops[i]!, tops, unit)).toBeCloseTo(FROM[s.id]));
      let last = 0;
      for (let y = -50; y < 20000; y += 37) {
        const u = visitAt(y, tops, unit);
        expect(u).toBeGreaterThanOrEqual(last);
        expect(u).toBeLessThanOrEqual(END);
        last = u;
      }
      expect(last).toBe(END);
    }
  });

  it('goes back from a place to the scroll', () => {
    for (const [unit, tops] of [[800, layout(800)], [640, layout(640, 4, 500)]] as const)
      for (const u of every(0.3)) expect(visitAt(scrollFor(u, tops, unit), tops, unit)).toBeCloseTo(u);
  });

  it('shows a text in full where one stops, and never leaves the letter', () => {
    for (const id of BLOCK_IDS) for (const u of BLOCKS[id]) expect(shown(id, u), id).toBeCloseTo(1);
    expect(shown('project2', BLOCKS.project1[1])).toBe(0);
    expect(shown('title', 1)).toBe(0);
    expect(shown('contact', END + 3)).toBe(1);
  });

  it('unrolls the letter for good a little before its place, and not among the other words', () => {
    for (const u of every(0.01, BLOCKS.contact[0] - 0.19)) expect(unrolled(u)).toBe(true);
    for (const u of every(0.05, 0, FROM.throne + 0.5)) expect(unrolled(u)).toBe(false);
  });

  it('survives a page that is not laid out yet', () => {
    expect(visitAt(100, [], 800)).toBe(0);
    expect(visitAt(100, layout(800), 0)).toBe(0);
  });

  it('lands each link where its words are', () => {
    for (const s of STATIONS) {
      if (!s.anchor) continue;
      const u = FROM[s.id] + s.land!;
      const shown = BLOCK_IDS.filter((b) => u >= BLOCKS[b][0] - 1e-6 && u <= BLOCKS[b][1] + 1e-6);
      expect(shown, s.anchor).toHaveLength(1);
      expect(stationAt(BLOCKS[shown[0]!][0])).toBe(s.id);
      expect(anchorAt(u)).toBe(s.anchor);
    }
  });

  it('never shows two texts at once', () => {
    BLOCK_IDS.slice(1).forEach((id, i) => expect(BLOCKS[id][0] - BLOCKS[BLOCK_IDS[i]!][1]).toBeGreaterThanOrEqual(0.5));
  });
});

describe('the walk', () => {
  it('goes through doors, never through walls, columns or furniture', () => {
    const order: string[] = [];
    for (const u of every(0.005)) {
      const v = viewAt(u);
      const place = standing(v.x, v.z, 0.35);
      expect(place, `u ${u.toFixed(2)} at ${v.x.toFixed(1)}, ${v.z.toFixed(1)}`).not.toBeNull();
      if (order.at(-1) !== place) order.push(place!);
    }
    expect(order.filter((p) => p !== 'door')).toEqual(['court', 'hall', 'gallery', 'hall', 'study', 'hall']);
  });

  it('stays clear of the walls when an upright screen steps back', () => {
    for (const u of every(0.01)) {
      const v = viewAt(u);
      const [x, z] = [v.x + Math.sin(v.yaw) * v.back, v.z + Math.cos(v.yaw) * v.back];
      expect(standing(x, z, 0.25), `u ${u.toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`).not.toBeNull();
    }
  });

  it('never makes the head spin', () => {
    for (const u of every(0.02, 0, END - 0.6)) {
      const turn = Math.abs(viewAt(u + 0.6).yaw - viewAt(u).yaw) * (180 / Math.PI);
      expect(turn, `u ${u.toFixed(2)}`).toBeLessThanOrEqual(91);
    }
  });

  it('almost stops where there is something to read', () => {
    for (const id of BLOCK_IDS) {
      if (id === 'title') continue; // over the courtyard, one is already walking
      const [from, to] = BLOCKS[id];
      const a = viewAt(from);
      const b = viewAt(to);
      expect(Math.hypot(a.x - b.x, a.z - b.z), id).toBeLessThan(0.9);
      expect(Math.abs(a.yaw - b.yaw) * (180 / Math.PI), id).toBeLessThan(8);
      expect(a.aside, id).toBeGreaterThan(0.95);
    }
    for (const id of ['hall', 'project1', 'project2', 'project3', 'skills', 'path'] as const)
      expect(BLOCKS[id][1] - BLOCKS[id][0], id).toBeGreaterThanOrEqual(0.8 - 1e-9);
  });

  it('keeps the eyes at eye level', () => {
    for (const u of every(0.02)) {
      const v = viewAt(u);
      const eyes = v.y - groundAt(v.z);
      expect(eyes, `u ${u.toFixed(2)}`).toBeGreaterThan(1.65);
      expect(eyes, `u ${u.toFixed(2)}`).toBeLessThanOrEqual(3);
    }
  });

  it('climbs three flights of steps to the gate', () => {
    expect(groundAt(0)).toBe(TERRACE);
    expect(groundAt(40)).toBeCloseTo(GROUND);
    TIERS.forEach((t, i) => {
      expect(groundAt(t.front)).toBeCloseTo(t.y);
      const foot = t.front + STAIR.steps * STAIR.tread;
      expect(groundAt(foot)).toBeCloseTo(TIERS[i + 1]?.y ?? GROUND);
      expect(foot).toBeLessThan(TIERS[i + 1]?.front ?? 20);
    });
  });

  it('opens the gate before one goes through it', () => {
    expect(opening(1)).toBe(0);
    for (const u of every(0.02)) if (viewAt(u).z < 3.6) expect(opening(u), `u ${u.toFixed(2)}`).toBeGreaterThan(0.99);
  });

  it('without motion, holds one of the readable views', () => {
    expect(stillAt(0)).toBe(0);
    expect(stillAt(BLOCKS.project2[1] + 0.1)).toBe(BLOCKS.project2[0]);
    expect(stillAt(END)).toBe(BLOCKS.contact[0]);
  });
});

describe('what the rooms show', () => {
  it('has a painting for every project, the latest first', () => {
    expect(PROJECTS).toHaveLength(PAINTINGS.length);
    expect(PROJECTS.map((p) => p.title)).toEqual(['ForkMap', 'MatchFit', 'Restaurant SPA']);
  });

  it('has a shelf for every skill', () => {
    expect(FAMILIES.map((f) => f.skills.length)).toEqual([6, 6, 4, 4]);
  });

  it('speaks both languages', () => {
    const keys = (o: object, at = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${at}${k}.`) : [`${at}${k}`]));
    expect(keys(fr.palace)).toEqual(keys(en.palace));
  });

  it('has a picture for every project, and says as much in both languages', () => {
    for (const p of PROJECTS) {
      expect(existsSync(`public${pictureOf(p.slug).src.replace(FILES, '/palais/')}`), p.slug).toBe(true);
      expect(p.points?.fr.length).toBe(p.points?.en.length);
    }
  });

  it('has a picture of every stop, wide and upright, for whoever has no 3D', () => {
    for (const id of BLOCK_IDS) for (const shape of ['', '-tall']) expect(existsSync(`public/palais/stills/${id}${shape}.webp`), id + shape).toBe(true);
  });
  it('shows the picture that goes with the words', () => {
    for (const id of BLOCK_IDS) for (const u of BLOCKS[id]) expect(viewOf(u)).toBe(id);
  });
});
