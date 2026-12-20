import { describe, expect, it } from 'vitest';
import { percentShares } from '../src/lib/shares';

describe('percentShares', () => {
  it('always sums to exactly 100', () => {
    const cases = [
      [1, 1, 1],
      [3, 3, 3],
      [1, 2, 3, 4],
      [0, 1],
      [7, 11, 13, 17, 19],
    ];
    for (const counts of cases) {
      expect(percentShares(counts).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });

  it('matches exact shares when they are integers', () => {
    expect(percentShares([2, 3, 5])).toEqual([20, 30, 50]);
  });

  it('handles empty and zero input', () => {
    expect(percentShares([])).toEqual([]);
    expect(percentShares([0, 0])).toEqual([0, 0]);
  });
});
