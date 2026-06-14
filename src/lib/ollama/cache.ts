/**
 * In-memory cache for frequent intent classifications.
 * Reduces latency for repeated or similar inputs.
 */

interface CacheEntry {
  result: unknown;
  timestamp: number;
}

const store = new Map<string, CacheEntry>();

const CACHE_TTL_MS = 5_000; // 5 seconds
const MAX_ENTRIES = 100;

/** Retrieve a cached result if it hasn't expired. */
export function getCachedIntent<T = unknown>(input: string): T | null {
  const entry = store.get(input);
  if (!entry) return null;

  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    store.delete(input);
    return null;
  }

  return entry.result as T;
}

/** Store a result in the cache (also prunes stale entries). */
export function setCachedIntent(input: string, result: unknown): void {
  store.set(input, { result, timestamp: Date.now() });

  // Prune if over capacity
  if (store.size > MAX_ENTRIES) {
    const now = Date.now();
    for (const [key, entry] of store) {
      if (now - entry.timestamp > CACHE_TTL_MS) {
        store.delete(key);
      }
    }
  }
}

/** Clear the entire cache (useful for testing). */
export function clearCache(): void {
  store.clear();
}
