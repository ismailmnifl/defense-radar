/** localStorage helpers that never trust persisted shapes. */

export function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Read a persisted string list (watchlist, saved briefings), rejecting corruption. */
export function readStoredStrings(key: string, fallback: string[]): string[] {
  const value = readStoredJson<unknown>(key, fallback);
  return Array.isArray(value) &&
    value.every((entry) => typeof entry === 'string')
    ? value
    : fallback;
}

/** Read a persisted string map (e.g. per-briefing notes), rejecting corruption. */
export function readStoredStringRecord(
  key: string,
  fallback: Record<string, string>
): Record<string, string> {
  const value = readStoredJson<unknown>(key, fallback);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return fallback;
  }
  const entries = Object.entries(value as Record<string, unknown>).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string'
  );
  return Object.fromEntries(entries);
}
