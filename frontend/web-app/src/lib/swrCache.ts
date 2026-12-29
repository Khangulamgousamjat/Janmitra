/**
 * Lightweight in-memory Stale-While-Revalidate (SWR) cache for GET API responses.
 *
 * Security invariants:
 * - Strictly JS module memory ONLY (ZERO localStorage / sessionStorage).
 * - Cleared automatically on login, logout, session switch, or any 401 response.
 * - Cleared automatically on successful mutating requests (POST/PUT/PATCH/DELETE)
 *   so dashboards always reflect fresh state after edits.
 */

interface CacheEntry {
  value: unknown;
  updatedAt: number;
}

const DEFAULT_MAX_ENTRIES = 80;
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

export function peekSwrCache<T>(key: string): T | undefined {
  const entry = cache.get(key);
  return entry ? (entry.value as T) : undefined;
}

export function isSwrFresh(key: string, maxAgeMs: number): boolean {
  const entry = cache.get(key);
  if (!entry) return false;
  return Date.now() - entry.updatedAt <= maxAgeMs;
}

export function setSwrCache(key: string, value: unknown): void {
  if (cache.size >= DEFAULT_MAX_ENTRIES && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, { value, updatedAt: Date.now() });
}

export function getInFlight<T>(key: string): Promise<T> | undefined {
  return inFlight.get(key) as Promise<T> | undefined;
}

export function setInFlight(key: string, promise: Promise<unknown>): void {
  inFlight.set(key, promise);
  void promise.finally(() => {
    if (inFlight.get(key) === promise) {
      inFlight.delete(key);
    }
  });
}

export function clearSwrCache(): void {
  cache.clear();
  inFlight.clear();
}

export function invalidateSwrByPrefix(prefixes: string[]): void {
  for (const key of Array.from(cache.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      cache.delete(key);
    }
  }
}
