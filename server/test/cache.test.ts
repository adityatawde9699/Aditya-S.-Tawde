import { describe, expect, it, vi } from 'vitest';

import { cacheClear, cached } from '../src/lib/cache.js';

describe('cached', () => {
  it('shares one producer call between concurrent misses', async () => {
    cacheClear();
    const producer = vi.fn(async () => 'value');
    const results = await Promise.all([cached('k', 60, producer), cached('k', 60, producer), cached('k', 60, producer)]);
    expect(results).toEqual(['value', 'value', 'value']);
    expect(producer).toHaveBeenCalledTimes(1);
  });

  it('does not store a value that finished after a clear', async () => {
    cacheClear();
    let resolve!: (v: string) => void;
    const slow = cached('k2', 60, () => new Promise<string>((r) => { resolve = r; }));
    cacheClear();
    resolve('stale');
    await slow;
    const fresh = vi.fn(async () => 'fresh');
    expect(await cached('k2', 60, fresh)).toBe('fresh');
  });
});
