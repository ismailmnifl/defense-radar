import { describe, expect, it } from 'vitest';
import { buildCompareHash, parseCompareHash } from '../src/lib/compareRoute';

describe('compare deep links', () => {
  it('round-trips country matchups', () => {
    const hash = buildCompareHash({ mode: 'countries', a: 'usa', b: 'rus' });
    expect(hash).toBe('#/compare/countries/usa/rus');
    expect(parseCompareHash(hash)).toEqual({
      mode: 'countries',
      a: 'usa',
      b: 'rus',
    });
  });

  it('round-trips coalitions', () => {
    const hash = buildCompareHash({
      mode: 'coalition',
      listA: ['mar', 'fra'],
      listB: ['pol', 'kor'],
    });
    expect(hash).toBe('#/compare/coalition/mar,fra/pol,kor');
    expect(parseCompareHash(hash)).toEqual({
      mode: 'coalition',
      listA: ['mar', 'fra'],
      listB: ['pol', 'kor'],
    });
  });

  it('round-trips rankings', () => {
    expect(buildCompareHash({ mode: 'rankings', domain: 'air' })).toBe(
      '#/compare/rankings/air'
    );
    expect(parseCompareHash('#/compare/rankings/air')).toEqual({
      mode: 'rankings',
      domain: 'air',
    });
    expect(buildCompareHash({ mode: 'rankings', domain: 'overall' })).toBe(
      '#/compare/rankings'
    );
  });

  it('ignores other tabs and unknown segments', () => {
    expect(parseCompareHash('#/radar')).toBeNull();
    expect(parseCompareHash('#/compare')).toEqual({ mode: 'countries' });
    expect(parseCompareHash('#/compare/rankings/nope')).toEqual({
      mode: 'rankings',
      domain: 'overall',
    });
  });
});
