import { describe, expect, it } from 'vitest';
import {
  applyWorkspaceBackup,
  createWorkspaceBackup,
  type StorageLike,
} from '../src/lib/workspace';

const memoryStorage = (initial: Record<string, string> = {}): StorageLike => {
  const data = { ...initial };
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
};

describe('workspace backup', () => {
  it('round-trips known keys and ignores junk', () => {
    const source = memoryStorage({
      'aegis-watchlist': '["mar"]',
      'aegis-theme': 'light',
      'unrelated-key': 'nope',
    });
    const backup = createWorkspaceBackup(
      source,
      new Date('2026-12-20T00:00:00Z')
    );
    expect(backup.data['unrelated-key']).toBeUndefined();
    expect(backup.exportedAt).toBe('2026-12-20T00:00:00.000Z');

    const target = memoryStorage();
    const result = applyWorkspaceBackup(JSON.stringify(backup), target);
    expect(result).toEqual({ restored: ['aegis-theme', 'aegis-watchlist'] });
    expect(target.getItem('aegis-watchlist')).toBe('["mar"]');
  });

  it('rejects invalid or foreign backups', () => {
    expect(applyWorkspaceBackup('{oops', memoryStorage())).toEqual({
      error: 'That is not valid JSON.',
    });
    expect(
      applyWorkspaceBackup(
        JSON.stringify({ app: 'other', version: 1 }),
        memoryStorage()
      )
    ).toEqual({
      error: 'Unrecognized workspace backup (expected AEGIS v1).',
    });
  });
});
