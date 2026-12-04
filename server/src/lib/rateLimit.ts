import type { Context } from 'hono';

/**
 * Small in-memory sliding-window rate limiter. Good enough for a single
 * Render instance; state resets on restart, which is acceptable here.
 */
export type RateLimiter = {
  /** Records a hit for `key`; returns true when the key is over the limit. */
  hit(key: string): boolean;
  /** Clears all state for a key (e.g. after a successful login). */
  reset(key: string): void;
  /** Number of tracked keys (exposed for tests). */
  size(): number;
};

export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }): RateLimiter {
  const hits = new Map<string, number[]>();
  let lastSweep = Date.now();

  // Drop keys whose newest hit is outside the window so the map stays bounded.
  function sweep(now: number) {
    if (now - lastSweep < windowMs) return;
    lastSweep = now;
    for (const [key, times] of hits) {
      if (!times.length || now - times[times.length - 1] >= windowMs) hits.delete(key);
    }
  }

  return {
    hit(key) {
      const now = Date.now();
      sweep(now);
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return true;
      }
      recent.push(now);
      hits.set(key, recent);
      return false;
    },
    reset(key) {
      hits.delete(key);
    },
    size() {
      return hits.size;
    },
  };
}

/**
 * Best-effort client IP. Proxy-set headers (Cloudflare / Render) are trusted
 * first. For X-Forwarded-For the *last* hop is the one appended by our own
 * proxy; the first entry is whatever the client chose to send, so it must not
 * be used as a rate-limit key.
 */
export function clientIp(c: Context): string {
  const direct = c.req.header('cf-connecting-ip') ?? c.req.header('true-client-ip');
  if (direct) return direct.trim();
  const fwd = c.req.header('x-forwarded-for');
  if (fwd) {
    const hops = fwd.split(',').map((h) => h.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return c.req.header('x-real-ip') ?? 'unknown';
}
