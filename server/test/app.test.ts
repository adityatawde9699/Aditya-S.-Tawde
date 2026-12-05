import { randomUUID } from 'node:crypto';

import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── Fake database: just enough of the drizzle chain for these routes ────────
const state = vi.hoisted(() => ({
  users: [] as Array<{ id: number; username: string; passwordHash: string }>,
  inserted: [] as unknown[],
}));

vi.mock('../src/db/client.js', () => {
  const chain = (rows: () => unknown[]) => {
    const q: any = {
      from: () => q,
      where: () => q,
      orderBy: () => q,
      limit: () => Promise.resolve(rows()),
      then: (res: any, rej: any) => Promise.resolve(rows()).then(res, rej),
    };
    return q;
  };
  return {
    db: {
      select: () => chain(() => state.users),
      insert: () => ({
        values: (v: any) => ({
          returning: () => {
            const row = { id: state.inserted.length + 1, ...v };
            state.inserted.push(row);
            return Promise.resolve([row]);
          },
        }),
      }),
      execute: () => Promise.resolve([]),
    },
    schema: {},
  };
});
vi.mock('../src/lib/mailer.js', () => ({ sendContactNotification: vi.fn(async () => {}) }));

const { default: app } = await import('../src/app.js');

const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const validMessage = { name: 'Ada Lovelace', email: 'ada@example.com', message: 'Hello there, interesting problem!' };
let ipCounter = 0;
const freshIp = () => `10.0.0.${++ipCounter}`;

beforeEach(() => {
  state.users = [];
  state.inserted = [];
});

describe('health', () => {
  it('is a plain liveness check by default', async () => {
    const res = await app.request('/api/health/');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('checks the database when asked', async () => {
    const res = await app.request('/api/health/?db=1');
    expect(await res.json()).toEqual({ status: 'ok', db: 'ok' });
  });
});

describe('contact', () => {
  it('rejects invalid input with field errors', async () => {
    const res = await app.request('/api/contact/', json({ name: 'A', email: 'nope', message: 'short' }, { 'cf-connecting-ip': freshIp() }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Object.keys(body.error).sort()).toEqual(['email', 'message', 'name']);
    expect(state.inserted).toHaveLength(0);
  });

  it('rejects HTML in the message', async () => {
    const res = await app.request('/api/contact/', json({ ...validMessage, message: '<script>alert(1)</script> hi' }, { 'cf-connecting-ip': freshIp() }));
    expect(res.status).toBe(400);
  });

  it('stores a valid message', async () => {
    const res = await app.request('/api/contact/', json(validMessage, { 'cf-connecting-ip': freshIp() }));
    expect(res.status).toBe(201);
    expect(state.inserted).toHaveLength(1);
  });

  it('rate limits by proxy hop, ignoring a spoofed first X-Forwarded-For entry', async () => {
    const proxyHop = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await app.request('/api/contact/', json(validMessage, { 'x-forwarded-for': `1.2.3.${i}, ${proxyHop}` }));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201]);
    expect(statuses[5]).toBe(429);
  });

  it('silently drops a filled honeypot: same 201, nothing stored or emailed', async () => {
    const { sendContactNotification } = await import('../src/lib/mailer.js');
    vi.mocked(sendContactNotification).mockClear();
    const res = await app.request('/api/contact/', json({ ...validMessage, website: 'http://spam.test' }, { 'cf-connecting-ip': freshIp() }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ message: 'Message sent successfully!' });
    expect(state.inserted).toHaveLength(0);
    expect(sendContactNotification).not.toHaveBeenCalled();
  });

  it('silently drops a submit made faster than a person could type', async () => {
    for (const elapsed_ms of [0, 1200, 'abc']) {
      const res = await app.request('/api/contact/', json({ ...validMessage, elapsed_ms }, { 'cf-connecting-ip': freshIp() }));
      expect(res.status).toBe(201);
    }
    expect(state.inserted).toHaveLength(0);
  });

  it('accepts a normal-speed submit with an empty honeypot', async () => {
    const res = await app.request('/api/contact/', json({ ...validMessage, website: '', elapsed_ms: 15000 }, { 'cf-connecting-ip': freshIp() }));
    expect(res.status).toBe(201);
    expect(state.inserted).toHaveLength(1);
  });
});

describe('admin auth (CMS form login)', () => {
  // Generated per run: no credential-like literals in the repo.
  const testPassword = randomUUID();
  const wrongPassword = randomUUID();
  const login = (username: string, password: string, ip: string) =>
    app.request('http://api.example.com/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: 'https://api.example.com',
        Host: 'api.example.com',
        'cf-connecting-ip': ip,
      },
      body: new URLSearchParams({ username, password }).toString(),
    });

  it('logs in with the right password and sets a Strict cookie', async () => {
    state.users = [{ id: 1, username: 'admin', passwordHash: await bcrypt.hash(testPassword, 4) }];
    const res = await login('admin', testPassword, freshIp());
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin');
    expect(res.headers.get('set-cookie')).toMatch(/admin_token=.*SameSite=Strict/i);
  });

  it('rejects a wrong password and an unknown user the same way', async () => {
    state.users = [{ id: 1, username: 'admin', passwordHash: await bcrypt.hash(testPassword, 4) }];
    const wrong = await login('admin', wrongPassword, freshIp());
    state.users = [];
    const unknown = await login('ghost', wrongPassword, freshIp());
    expect(wrong.headers.get('location')).toBe('/admin/login?error=1');
    expect(unknown.headers.get('location')).toBe('/admin/login?error=1');
    expect(wrong.headers.get('set-cookie')).toBeNull();
  });

  it('locks out after 10 failed attempts from one IP', async () => {
    const ip = freshIp();
    let last: Response | undefined;
    for (let i = 0; i < 11; i++) last = await login('x', wrongPassword, ip);
    expect(last?.headers.get('location')).toBe('/admin/login?error=rate');
  });
});

describe('removed endpoints', () => {
  it.each([
    ['GET', '/api/portfolio/all/'],
    ['GET', '/api/portfolio/projects/'],
    ['GET', '/api/portfolio/skills/'],
    ['GET', '/api/portfolio/tech-stack/'],
    ['GET', '/api/portfolio/education/'],
    ['GET', '/api/portfolio/certifications/'],
    ['GET', '/api/portfolio/experience/'],
    ['POST', '/api/admin/login/'],
    ['POST', '/api/admin/logout/'],
    ['GET', '/api/admin/status/'],
  ])('%s %s returns 404', async (method, path) => {
    const res = await app.request(path, { method });
    expect(res.status).toBe(404);
  });
});

describe('CMS CSRF protection', () => {
  const form = (origin: string) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin, Host: 'api.example.com', 'cf-connecting-ip': freshIp() },
    body: `username=admin&password=${encodeURIComponent(randomUUID())}`,
  });

  it('blocks cross-site form posts', async () => {
    const res = await app.request('http://api.example.com/admin/login', form('https://evil.test'));
    expect(res.status).toBe(403);
  });

  it('allows same-host form posts (even when the proxy terminates TLS)', async () => {
    const res = await app.request('http://api.example.com/admin/login', form('https://api.example.com'));
    expect(res.status).toBe(302);
  });

  it('sends a strict CSP and no-store on CMS pages', async () => {
    const res = await app.request('/admin/login');
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('does not offer logout over GET', async () => {
    const res = await app.request('/admin/logout');
    expect(res.status).not.toBe(200);
    expect(res.headers.get('set-cookie') ?? '').not.toMatch(/admin_token=;/);
  });
});

describe('CORS', () => {
  it('omits CORS headers for unknown origins', async () => {
    const res = await app.request('/api/health/', { headers: { Origin: 'https://evil.test' } });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('allows the portfolio origin without credentials', async () => {
    const res = await app.request('/api/health/', { headers: { Origin: 'https://adityastawde.vercel.app' } });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://adityastawde.vercel.app');
    expect(res.headers.get('access-control-allow-credentials')).toBeNull();
  });
});
