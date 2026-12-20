import { describe, expect, it } from 'vitest';
import { radarTime, sortRadarItems } from '../src/lib/radar';

const now = Date.parse('2026-12-20T12:00:00Z');

describe('radarTime', () => {
  it('computes relative time from the real publish date', () => {
    expect(
      radarTime(
        { publishedAt: '2026-12-20T09:00:00Z', timestamp: 'stale' },
        now
      )
    ).toBe('3h ago');
    expect(
      radarTime(
        { publishedAt: '2026-12-20T11:30:00Z', timestamp: 'stale' },
        now
      )
    ).toBe('30m ago');
    expect(
      radarTime(
        { publishedAt: '2026-12-18T12:00:00Z', timestamp: 'stale' },
        now
      )
    ).toBe('2d ago');
  });

  it('falls back to the stored label for undated items', () => {
    expect(radarTime({ timestamp: '2h ago' }, now)).toBe('2h ago');
  });

  it('never shows negative times for future dates', () => {
    expect(
      radarTime({ publishedAt: '2026-12-20T13:00:00Z', timestamp: 'x' }, now)
    ).toBe('just now');
  });
});

describe('sortRadarItems', () => {
  it('orders dated items newest first and keeps undated ones last in order', () => {
    const sorted = sortRadarItems([
      { id: 'curated-1' },
      { id: 'old', publishedAt: '2026-01-01T00:00:00Z' },
      { id: 'curated-2' },
      { id: 'new', publishedAt: '2026-06-01T00:00:00Z' },
    ]);
    expect(sorted.map((item) => item.id)).toEqual([
      'new',
      'old',
      'curated-1',
      'curated-2',
    ]);
  });
});
