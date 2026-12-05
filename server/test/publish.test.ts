import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('dotenv/config', () => ({}));

async function load(env: Record<string, string>) {
  vi.resetModules();
  delete process.env.VERCEL_DEPLOY_HOOK_URL;
  delete process.env.PUBLISH_DELAY_SECONDS;
  Object.assign(process.env, env);
  return import('../src/lib/publish.js');
}

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  fetchMock = vi.fn(async () => new Response('{}', { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.VERCEL_DEPLOY_HOOK_URL;
  delete process.env.PUBLISH_DELAY_SECONDS;
});

const HOOK = 'https://api.vercel.com/v1/integrations/deploy/prj_x/abc';

describe('site rebuild after CMS edits', () => {
  it('does nothing without a deploy hook', async () => {
    const p = await load({});
    p.schedulePublish();
    await vi.runAllTimersAsync();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(p.publishState().enabled).toBe(false);
  });

  it('debounces a burst of saves into one build', async () => {
    const p = await load({ VERCEL_DEPLOY_HOOK_URL: HOOK, PUBLISH_DELAY_SECONDS: '120' });
    p.schedulePublish();
    await vi.advanceTimersByTimeAsync(60_000);
    p.schedulePublish();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).not.toHaveBeenCalled(); // timer restarted by the second save
    expect(p.publishState().pendingSince).not.toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(HOOK, expect.objectContaining({ method: 'POST' }));
    const s = p.publishState();
    expect(s.pendingSince).toBeNull();
    expect(s.lastTriggeredAt).not.toBeNull();
  });

  it('publishNow cancels the countdown and records failures', async () => {
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 404 }));
    const p = await load({ VERCEL_DEPLOY_HOOK_URL: HOOK });
    p.schedulePublish();
    expect(await p.publishNow()).toBe(false);
    expect(p.publishState().lastError).toContain('404');
    expect(p.publishState().pendingSince).not.toBeNull(); // still unbuilt
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledTimes(1); // the countdown was cancelled
  });
});
