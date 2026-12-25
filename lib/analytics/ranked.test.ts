import { describe, expect, it } from 'vitest';
import { ranked } from './ranked';

const row = (label: string, visits: number) => ({ label, visits });

describe('ranked', () => {
  it('puts the most visits first, and names in order when equal', () => {
    expect(ranked([row('Google', 2), row('LinkedIn', 9), row('Baidu', 2)]).map((r) => r.label)).toEqual(['LinkedIn', 'Baidu', 'Google']);
  });
  it('adds up a source met under two addresses', () => {
    expect(ranked([row('LinkedIn', 9), row('LinkedIn', 3)])).toEqual([row('LinkedIn', 12)]);
  });
  it('gathers the last ones without losing a visit', () => {
    const list = ranked([row('a', 5), row('b', 4), row('c', 3), row('d', 2)], 3);
    expect(list).toEqual([row('a', 5), row('b', 4), row('Autres (2)', 5)]);
    expect(ranked([row('a', 5), row('b', 4), row('c', 3)], 3)).toHaveLength(3);
  });
});
