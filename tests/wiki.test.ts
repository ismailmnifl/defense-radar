import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWikiSummary } from '../src/lib/wiki';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('wiki summary cache', () => {
  it('caches successful lookups', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ extract: 'A tank.' }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const first = await getWikiSummary('Cache Test Tank');
    const second = await getWikiSummary('Cache Test Tank');

    expect(first.data?.extract).toBe('A tank.');
    expect(second.data?.extract).toBe('A tank.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not cache network failures', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('offline');
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await getWikiSummary('Offline Test Jet');
    expect(first.offline).toBe(true);

    await getWikiSummary('Offline Test Jet');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
