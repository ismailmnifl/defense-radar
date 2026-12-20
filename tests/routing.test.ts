import { describe, expect, it } from 'vitest';
import { buildHash, parseHash } from '../src/lib/routing';

describe('hash routing', () => {
  it('parses a tab and country', () => {
    expect(parseHash('#/countries/mar')).toEqual({
      tab: 'countries',
      country: 'mar',
    });
  });

  it('accepts country ids case-insensitively', () => {
    expect(parseHash('#/countries/MAR')).toEqual({
      tab: 'countries',
      country: 'mar',
    });
  });

  it('drops unknown countries and tabs', () => {
    expect(parseHash('#/countries/xyz')).toEqual({
      tab: 'countries',
      country: undefined,
    });
    expect(parseHash('#/nonsense')).toEqual({
      tab: 'radar',
      country: undefined,
    });
    expect(parseHash('')).toEqual({ tab: 'radar', country: undefined });
  });

  it('builds canonical hashes', () => {
    expect(buildHash('countries', 'usa')).toBe('#/countries/usa');
    expect(buildHash('countries', 'usa', 'Navy')).toBe('#/countries/usa/navy');
    expect(buildHash('arsenal', undefined, 'f35a')).toBe('#/arsenal/f35a');
    // The country only belongs in the URL on the countries tab.
    expect(buildHash('radar', 'usa')).toBe('#/radar');
    expect(buildHash('compare')).toBe('#/compare');
  });

  it('parses an optional dossier section', () => {
    expect(parseHash('#/countries/mar/in-talks')).toEqual({
      tab: 'countries',
      country: 'mar',
      section: 'in-talks',
    });
    expect(parseHash('#/countries/mar/Deals').section).toBe('Deals');
    expect(parseHash('#/countries/mar').section).toBeUndefined();
  });
});
