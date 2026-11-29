/**
 * Resilient `localStorage` wrapper (spec §5 resilience, user story 47).
 *
 * Every access is wrapped in try/catch with a silent in-memory fallback:
 * private browsing, disabled storage, quota errors, and corrupted JSON must
 * never crash the app (silent — no logging, no throwing). Malformed JSON and
 * unknown keys are ignored safely; readers fall back to clean defaults.
 *
 * Consistency model: writes are mirrored into the in-memory map, so if the
 * native store later starts throwing mid-session, reads still return the
 * latest values written during this session. Native reads always win when
 * the native store is readable.
 */

const memoryFallback = new Map<string, string>();

/** Returns the native `localStorage`, or `null` when unavailable. */
function getNativeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    // Accessing `window.localStorage` itself can throw (SecurityError in some
    // private-browsing modes / hardened browser settings).
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Read a raw string value. Returns `null` when absent or storage is unusable. */
export function readRaw(key: string): string | null {
  try {
    const storage = getNativeStorage();
    if (storage) return storage.getItem(key);
  } catch {
    // Fall through to the in-memory mirror.
  }
  return memoryFallback.get(key) ?? null;
}

/** Write a raw string value. Falls back silently to memory on failure. */
export function writeRaw(key: string, value: string): void {
  memoryFallback.set(key, value);
  try {
    const storage = getNativeStorage();
    storage?.setItem(key, value);
  } catch {
    // Quota exceeded / SecurityError: the in-memory mirror already holds the value.
  }
}

/** Remove a key from both the native store and the in-memory mirror. */
export function removeRaw(key: string): void {
  memoryFallback.delete(key);
  try {
    const storage = getNativeStorage();
    storage?.removeItem(key);
  } catch {
    // Ignore: nothing else to clean up.
  }
}

/**
 * Read and parse a JSON value validated by `isValid`.
 * Returns `null` for absent keys, malformed JSON, and failed shape validation —
 * callers respond with clean defaults.
 */
export function readJson<T>(
  key: string,
  isValid: (value: unknown) => value is T,
): T | null {
  const raw = readRaw(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : null;
  } catch {
    // Corrupted JSON is ignored safely.
    return null;
  }
}

/** Serialize `value` and write it as JSON. Silent on storage failure. */
export function writeJson(key: string, value: unknown): void {
  writeRaw(key, JSON.stringify(value));
}
