/**
 * Tiny in-memory TTL cache for read endpoints. Replaces Django's
 * cache_page(60*60). Cleared wholesale on any CMS write so edits show up
 * immediately.
 */

type Entry = { value: unknown; expiresAt: number };

const store = new Map<string, Entry>();

export function cacheGet<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function cacheSet(key: string, value: unknown, ttlSeconds: number): void {
  store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

const inflight = new Map<string, Promise<unknown>>();
let generation = 0;

/**
 * Wrap an async producer with read-through caching. Concurrent misses for the
 * same key share one producer call, so a burst of visitors after a cold start
 * triggers one set of DB queries rather than one per request.
 */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  producer: () => Promise<T>,
): Promise<T> {
  const hit = cacheGet<T>(key);
  if (hit !== undefined) return hit;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const startedAt = generation;
  const promise = producer()
    .then((value) => {
      // Don't store a value computed before a cacheClear() (stale write).
      if (startedAt === generation) cacheSet(key, value, ttlSeconds);
      return value;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

/** Invalidate the entire read cache (called after any content mutation). */
export function cacheClear(): void {
  generation += 1;
  store.clear();
  inflight.clear();
}
