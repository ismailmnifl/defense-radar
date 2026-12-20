import { describe, expect, it } from 'vitest';
import { containsTerm, matchCountry } from '../scripts/pipeline/rss';

describe('news country matching', () => {
  it('matches terms that end in punctuation', () => {
    expect(containsTerm('the u.s. navy said', 'u.s.')).toBe(true);
    expect(containsTerm('a us navy ship', 'u.s.')).toBe(false);
  });

  it('prefers a country named in the title over the description', () => {
    const match = matchCountry(
      'Egypt received the ships. France built them.',
      'Egypt receives new warships'
    );
    expect(match?.id).toBe('egy');
  });

  it('falls back to the earliest mention when both are in the title', () => {
    const match = matchCountry(
      'France will sell Rafale jets to Egypt.',
      'France approves Rafale sale to Egypt'
    );
    expect(match?.id).toBe('fra');
  });

  it('returns null when no tracked country is mentioned', () => {
    expect(matchCountry('A local parade took place.', 'Parade')).toBeNull();
  });
});
