export const WORKSPACE_KEYS = [
  'aegis-theme',
  'aegis-watchlist',
  'aegis-saved-briefings',
  'aegis-briefing-notes',
  'aegis-coalition-a',
  'aegis-coalition-b',
  'aegis-recent-commands',
] as const;

export interface WorkspaceBackup {
  app: 'aegis';
  version: 1;
  exportedAt: string;
  data: Record<string, string>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Snapshot the locally stored workspace (watchlist, saved items, notes...). */
export function createWorkspaceBackup(
  storage: StorageLike,
  now: Date = new Date()
): WorkspaceBackup {
  const data: Record<string, string> = {};
  for (const key of WORKSPACE_KEYS) {
    const value = storage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return {
    app: 'aegis',
    version: 1,
    exportedAt: now.toISOString(),
    data,
  };
}

/** Restore a backup produced by createWorkspaceBackup. */
export function applyWorkspaceBackup(
  raw: string,
  storage: StorageLike
): { restored: string[] } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: 'That is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { error: 'A workspace backup must be a JSON object.' };
  }
  const backup = parsed as Partial<WorkspaceBackup>;
  if (
    backup.app !== 'aegis' ||
    backup.version !== 1 ||
    !backup.data ||
    typeof backup.data !== 'object'
  ) {
    return { error: 'Unrecognized workspace backup (expected AEGIS v1).' };
  }

  const restored: string[] = [];
  for (const key of WORKSPACE_KEYS) {
    const value = (backup.data as Record<string, unknown>)[key];
    if (typeof value === 'string') {
      storage.setItem(key, value);
      restored.push(key);
    }
  }
  return { restored };
}
