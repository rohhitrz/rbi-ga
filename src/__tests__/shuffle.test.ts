import { describe, expect, it } from 'vitest';
import { mulberry32, seededShuffle } from '../lib/shuffle';

describe('seeded shuffle', () => {
  const items = Array.from({ length: 30 }, (_, i) => i);

  it('is deterministic for the same seed', () => {
    expect(seededShuffle(items, 12345)).toEqual(seededShuffle(items, 12345));
  });

  it('gives a different order for a different seed', () => {
    expect(seededShuffle(items, 1)).not.toEqual(seededShuffle(items, 2));
  });

  it('is a permutation and does not mutate the input', () => {
    const copy = items.slice();
    const out = seededShuffle(items, 99);
    expect(items).toEqual(copy);
    expect(out.slice().sort((a, b) => a - b)).toEqual(items);
    expect(out).not.toEqual(items);
  });

  it('handles empty and single-item lists', () => {
    expect(seededShuffle([], 5)).toEqual([]);
    expect(seededShuffle(['x'], 5)).toEqual(['x']);
  });

  it('PRNG stays in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
