import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AHEAD } from './ahead';

describe('what is fetched ahead', () => {
  it('exists, each file once', () => {
    for (const files of Object.values(AHEAD)) {
      expect(new Set(files).size).toBe(files.length);
      for (const f of files) expect(existsSync(`public/palais/${f}`), f).toBe(true);
    }
  });

  it('is what the palace is built from', () => {
    const code = ['world', 'emperor', 'court', 'bowed', 'sculpted', 'dragon', 'rooms/visitor', 'rooms/companions'].map((f) => readFileSync(`components/palais/${f}.ts`, 'utf8')).join('\n');
    // Their names without what the code adds to them: the light version, the kind of picture, the extension
    for (const f of [...AHEAD.high, ...AHEAD.low]) expect(code, f).toContain(f.replace(/(-low)?(-map|-n|-orm)?\.\w+$/, ''));
  });
});
