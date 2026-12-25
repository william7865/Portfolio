import { describe, expect, it } from 'vitest';
import { parisClock } from './paris';

describe('parisClock', () => {
  it('is one hour ahead of UTC in winter, two in summer', () => {
    expect(parisClock(new Date('2026-12-25T10:13:57Z')).toISOString()).toBe('2026-12-25T11:13:57.000Z');
    expect(parisClock(new Date('2026-07-09T14:26:18Z')).toISOString()).toBe('2026-07-09T16:26:18.000Z');
  });
  it('is already the next day after midnight in Paris', () => {
    expect(parisClock(new Date('2026-12-24T23:30:00Z')).toISOString()).toBe('2026-12-25T00:30:00.000Z');
  });
});
