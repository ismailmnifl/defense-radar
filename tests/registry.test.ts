import { describe, expect, it } from 'vitest';
import {
  COUNTRY_REGISTRY,
  MAX_TRACKED_RANK,
  REGISTRY_BY_ID,
  TRACKED_COUNTRIES,
  flagEmoji,
} from '../src/data/countryRegistry';

describe('country registry', () => {
  it('tracks 56 countries up to Morocco', () => {
    expect(COUNTRY_REGISTRY).toHaveLength(56);
    expect(TRACKED_COUNTRIES).toHaveLength(MAX_TRACKED_RANK);
  });

  it('has unique ids, iso2 codes and ranks', () => {
    expect(new Set(COUNTRY_REGISTRY.map((c) => c.id)).size).toBe(56);
    expect(new Set(COUNTRY_REGISTRY.map((c) => c.iso2)).size).toBe(56);
    expect(new Set(COUNTRY_REGISTRY.map((c) => c.gfpRank)).size).toBe(56);
  });

  it('covers ranks 1 through 56 without gaps', () => {
    const ranks = COUNTRY_REGISTRY.map((c) => c.gfpRank).sort((a, b) => a - b);
    expect(ranks).toEqual(Array.from({ length: 56 }, (_, i) => i + 1));
  });

  it('places Morocco last and pins it', () => {
    const morocco = REGISTRY_BY_ID.mar;
    expect(morocco.gfpRank).toBe(56);
    expect(morocco.pinned).toBe(true);
    expect(morocco.name).toBe('Morocco');
  });

  it('uses two-letter ISO codes for every flag', () => {
    for (const country of COUNTRY_REGISTRY) {
      expect(country.iso2).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('converts ISO codes to flag emoji', () => {
    expect(flagEmoji('MA')).toBe('🇲🇦');
    expect(flagEmoji('US')).toBe('🇺🇸');
  });
});
