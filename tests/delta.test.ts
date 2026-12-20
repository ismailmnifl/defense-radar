import { describe, expect, it } from 'vitest';
import {
  computeVisitDelta,
  createVisitSnapshot,
  readVisitSnapshot,
} from '../src/lib/delta';

describe('visit delta', () => {
  it('returns nothing on a first visit', () => {
    expect(computeVisitDelta(null, ['a'], ['d1'])).toEqual({
      newRadarIds: [],
      newDealIds: [],
    });
  });

  it('reports ids that appeared since the snapshot', () => {
    const snapshot = createVisitSnapshot(['a', 'b'], ['d1']);
    expect(computeVisitDelta(snapshot, ['a', 'b', 'c'], ['d1', 'd2'])).toEqual({
      newRadarIds: ['c'],
      newDealIds: ['d2'],
    });
  });

  it('rejects corrupted snapshots', () => {
    expect(readVisitSnapshot({ seenAt: 'x', radarIds: ['a'] })).toBeNull();
    expect(
      readVisitSnapshot({ seenAt: 'x', radarIds: ['a'], dealIds: [1] })
    ).toBeNull();
    expect(
      readVisitSnapshot({ seenAt: 'x', radarIds: ['a'], dealIds: [] })
    ).toEqual({ seenAt: 'x', radarIds: ['a'], dealIds: [] });
  });

  it('dedupes and caps snapshot lists', () => {
    const snapshot = createVisitSnapshot(
      ['a', 'a', 'b'],
      ['d1', 'd1'],
      new Date('2026-12-20T00:00:00Z')
    );
    expect(snapshot.radarIds).toEqual(['a', 'b']);
    expect(snapshot.dealIds).toEqual(['d1']);
    expect(snapshot.seenAt).toBe('2026-12-20T00:00:00.000Z');
  });
});
