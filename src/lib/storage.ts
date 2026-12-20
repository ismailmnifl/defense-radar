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
