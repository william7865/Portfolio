import { createReadStream, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { PAINTING, PAINTINGS, ROOMS, type SideRoom } from './rooms';
import { unpack } from './unpack';

const open = (name: SideRoom) =>
  unpack(Readable.toWeb(createReadStream(`public/palais/rooms/${name}.bin`)) as unknown as ReadableStream<Uint8Array<ArrayBuffer>>);

describe('the packed furniture', () => {
  it.each(['gallery', 'study'] as const)('%s: whole, inside its walls, lit', async (name) => {
    const { meta, parts } = await open(name);
    const { x, z, height } = ROOMS[name];
    expect(Object.keys(parts)).toEqual(expect.arrayContaining(['wood', 'plain', 'props', 'cloth', 'braid', 'runner', 'floor']));
    expect(meta.light).toBeGreaterThan(0);
    // The columns of the great hall stand in it too, against its walls
    expect(meta.posts!.length).toBeGreaterThan(5);
    for (const [px, pz] of meta.posts!) expect(px > x[0] && px < x[1] && pz > z[0] && pz < z[1], `${px} ${pz}`).toBe(true);
    for (const [k, p] of Object.entries(parts)) {
      const n = p.position.length / 3;
      expect([p.normal.length / 3, p.uv.length / 2, p.light.length / 2], k).toEqual([n, n, n]);
      expect([...p.index].reduce((a, b) => Math.max(a, b), 0), k).toBe(n - 1);
      if (k === 'night' || k === 'garden' || (k === 'plain' && name === 'study')) continue; // out of the windows
      for (let i = 0; i < n; i += 7) {
        expect(p.position[i * 3]!, k).toBeGreaterThan(x[0] - 0.5);
        expect(p.position[i * 3]!, k).toBeLessThan(x[1] + 0.5);
        expect(p.position[i * 3 + 1]!, k).toBeLessThan(height + 0.1);
        expect(p.position[i * 3 + 2]!, k).toBeGreaterThan(z[0] - 0.5);
        expect(p.position[i * 3 + 2]!, k).toBeLessThan(z[1] + 0.5);
      }
    }
  });

  it('hangs each painting where its project is told', async () => {
    const { parts } = await open('gallery');
    PAINTINGS.forEach((at, i) => {
      const { position } = parts[`picture${i + 1}`]!;
      const middle = (k: number) => {
        const v = position.filter((_, j) => j % 3 === k);
        return (Math.min(...v) + Math.max(...v)) / 2;
      };
      expect(Math.hypot(middle(0) - at.x, middle(2) - at.z), `painting ${i + 1}`).toBeLessThan(0.1);
      expect(middle(1)).toBeCloseTo(PAINTING.y, 1);
    });
  });

  it('stays light enough to come down while one walks', () => {
    const weight = (['gallery', 'study'] as const).reduce((a, n) => a + readFileSync(`public/palais/rooms/${n}.bin`).length, 0);
    expect(weight / 1024).toBeLessThan(1500);
  });
});
