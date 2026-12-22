import { createReadStream, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { ROOMS } from './rooms';
import { unpack, type PackName } from './unpack';

const open = (name: PackName) =>
  unpack(Readable.toWeb(createReadStream(`public/palais/rooms/${name}.bin`)) as unknown as ReadableStream<Uint8Array<ArrayBuffer>>);

describe('the packed furniture', () => {
  it.each(['gallery', 'study'] as const)('%s: whole, inside its walls, lit', async (name) => {
    const { meta, parts } = await open(name);
    const { x, z, height } = ROOMS[name];
    expect(Object.keys(parts)).toEqual(expect.arrayContaining(['wood', 'plain', 'props', 'painted', 'chased']));
    expect(meta.light).toBeGreaterThan(0);
    expect(meta.lanterns!.length).toBeGreaterThan(3);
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

  it('stays light enough to come down while one walks', () => {
    const weight = (['gallery', 'study', 'lantern'] as const).reduce((a, n) => a + readFileSync(`public/palais/rooms/${n}.bin`).length, 0);
    expect(weight / 1024).toBeLessThan(1500);
  });
});
