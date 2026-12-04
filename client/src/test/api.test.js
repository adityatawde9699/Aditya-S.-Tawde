import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('portfolio API behavior', () => {
  it('never requests the visitor’s localhost without a configured backend', async () => {
    vi.stubEnv('VITE_API_URL', '');
    const { default: api, getContent, sendContact } = await import('../services/api');
    const adapter = vi.fn();
    api.defaults.adapter = adapter;
    await expect(getContent()).rejects.toBeTruthy();
    await expect(sendContact({})).rejects.toHaveProperty('message', expect.stringContaining('email me directly'));
    expect(adapter).not.toHaveBeenCalled();
  });
  it('shares one content request between callers', async () => {
    vi.stubEnv('VITE_API_URL', 'https://example.com/api');
    const { default: api, getContent } = await import('../services/api');
    const adapter = vi.fn(async config => ({ data: { version: 1 }, status: 200, statusText: 'OK', headers: {}, config }));
    api.defaults.adapter = adapter;
    const [a, b] = await Promise.all([getContent(), getContent()]);
    expect(a).toEqual({ version: 1 });
    expect(b).toBe(a);
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(adapter.mock.calls[0][0].url).toBe('/portfolio/content/');
  });
  it('does not retry contact POSTs after a server failure', async () => {
    vi.stubEnv('VITE_API_URL', 'https://example.com/api');
    const { default: api, sendContact } = await import('../services/api');
    const adapter = vi.fn(async config => { throw { config, response: { status: 500, data: { detail: 'Unavailable' } } }; });
    api.defaults.adapter = adapter;
    await expect(sendContact({ name: 'Aditya' })).rejects.toHaveProperty('message', 'Unavailable');
    expect(adapter).toHaveBeenCalledTimes(1);
  });
  it('clears a failed content request so a later one can recover', async () => {
    vi.stubEnv('VITE_API_URL', 'https://example.com/api');
    const { default: api, getContent } = await import('../services/api');
    const adapter = vi.fn().mockImplementationOnce(async config => { throw { config, response: { status: 404, data: {} } }; })
      .mockImplementationOnce(async config => ({ data: { version: 1 }, status: 200, statusText: 'OK', headers: {}, config }));
    api.defaults.adapter = adapter;
    await expect(getContent()).rejects.toHaveProperty('status', 404);
    expect(await getContent()).toEqual({ version: 1 });
    expect(adapter).toHaveBeenCalledTimes(2);
  });
});
