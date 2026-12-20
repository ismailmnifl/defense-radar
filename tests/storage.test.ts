import { afterEach, describe, expect, it, vi } from 'vitest';
import { readStoredJson, readStoredStrings } from '../src/lib/storage';

const stubStorage = (value: string | null) =>
  vi.stubGlobal('localStorage', { getItem: () => value });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('local storage readers', () => {
  it('falls back for corrupt JSON', () => {
    stubStorage('{not json');
    expect(readStoredJson('aegis-watchlist', ['mar'])).toEqual(['mar']);
  });

  it('rejects corrupted string lists', () => {
    stubStorage(JSON.stringify({ hacked: true }));
    expect(readStoredStrings('aegis-watchlist', ['mar'])).toEqual(['mar']);

    stubStorage(JSON.stringify(['mar', 42]));
    expect(readStoredStrings('aegis-watchlist', ['mar'])).toEqual(['mar']);
  });

  it('keeps valid persisted lists', () => {
    stubStorage(JSON.stringify(['usa', 'pol']));
    expect(readStoredStrings('aegis-watchlist', ['mar'])).toEqual([
      'usa',
      'pol',
    ]);
  });

  it('uses the fallback when nothing is stored', () => {
    stubStorage(null);
    expect(readStoredJson('missing', 7)).toBe(7);
    expect(readStoredStrings('missing', ['r1'])).toEqual(['r1']);
  });
});
