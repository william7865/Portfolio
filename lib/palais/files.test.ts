import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FILES } from './files';

/** The number in FILES, and what the files were when it was given. */
const GIVEN = ['1', '08ddeefc0394'];

describe('the files a browser keeps for good', () => {
  it('get a new address when one of them changes: a new number in files.ts and the .css files, then both values here', () => {
    const hash = createHash('sha256');
    const names = (readdirSync('public/palais', { recursive: true }) as string[]).filter((f) => !f.split('/').pop()!.startsWith('.') && statSync(`public/palais/${f}`).isFile());
    for (const f of names.sort()) hash.update(f).update(readFileSync(`public/palais/${f}`));
    expect([FILES.match(/\d+/)![0], hash.digest('hex').slice(0, 12)]).toEqual(GIVEN);
  });
  it('are named the same way everywhere', () => {
    for (const dir of ['components/palais', 'components/palais/rooms', 'components/dashboard', 'lib/palais', 'app/[lang]'])
      for (const f of readdirSync(dir).filter((f) => /\.(css|tsx?)$/.test(f) && !f.includes('.test.')))
        for (const [address] of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/(?<=['"`(])\/palais[^'"`)]*/g)) if (address !== '/palais') expect(address.startsWith(FILES), `${f}: ${address}`).toBe(true);
  });
});
