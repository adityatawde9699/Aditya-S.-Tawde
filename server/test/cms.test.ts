import { sign } from 'hono/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Records what the CMS asks the database to do. `failNext` makes the next
// write throw, to exercise error handling.
const db = vi.hoisted(() => ({
  rows: [] as any[],
  writes: [] as { op: string; table: unknown; values?: any; where?: unknown }[],
  failNext: null as unknown,
}));

vi.mock('../src/db/client.js', () => {
  const query = (rows: () => unknown[]) => {
    const q: any = {
      from: () => q,
      where: () => q,
      orderBy: () => q,
      limit: () => Promise.resolve(rows()),
      then: (res: any, rej: any) => Promise.resolve(rows()).then(res, rej),
    };
    return q;
  };
  const write = (entry: { op: string; table: unknown; values?: any }) => {
    const settle = () => {
      if (db.failNext) {
        const err = db.failNext;
        db.failNext = null;
        return Promise.reject(err);
      }
      db.writes.push(entry);
      return Promise.resolve([{ id: 99, ...entry.values }]);
    };
    const w: any = {
      where: (cond: unknown) => {
        (entry as any).where = cond;
        return w;
      },
      returning: () => settle(),
      then: (res: any, rej: any) => settle().then(res, rej),
    };
    return w;
  };
  return {
    db: {
      select: () => query(() => db.rows),
      insert: (table: unknown) => ({ values: (values: any) => write({ op: 'insert', table, values }) }),
      update: (table: unknown) => ({ set: (values: any) => write({ op: 'update', table, values }) }),
      delete: (table: unknown) => write({ op: 'delete', table }),
      execute: () => Promise.resolve([]),
    },
    schema: {},
  };
});

const { default: app } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { cacheGet, cacheSet } = await import('../src/lib/cache.js');
const { projects, skills } = await import('../src/db/schema.js');

const HOST = 'cms.example.com';
const adminCookie = async () =>
  `admin_token=${await sign({ sub: 1, username: 'admin', exp: Math.floor(Date.now() / 1000) + 600 }, config.jwtSecret)}`;

async function post(path: string, fields: Record<string, string>, opts: { origin?: string; auth?: boolean } = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Origin: opts.origin ?? `https://${HOST}`,
    Host: HOST,
  };
  if (opts.auth !== false) headers.Cookie = await adminCookie();
  return app.request(`http://${HOST}${path}`, { method: 'POST', headers, body: new URLSearchParams(fields).toString() });
}

const get = async (path: string) =>
  app.request(`http://${HOST}${path}`, { headers: { Host: HOST, Cookie: await adminCookie() } });

const validProject = {
  title: 'Test system',
  slug: 'test-system',
  category: 'GENERATIVE_AI',
  status: 'PUBLISHED',
  isFeatured: 'on',
  order: '4',
  description: 'One sentence about it.',
  techList: 'Hono\n  TypeScript \n\n',
  githubLink: 'https://github.com/example/test',
};

beforeEach(() => {
  db.rows = [];
  db.writes = [];
  db.failNext = null;
});

describe('CMS access', () => {
  it('redirects signed-out visitors to the login page', async () => {
    const res = await app.request(`http://${HOST}/admin/projects`, { headers: { Host: HOST } });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin/login');
  });

  it('refuses writes without a session', async () => {
    const res = await post('/admin/projects', validProject, { auth: false });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin/login');
    expect(db.writes).toHaveLength(0);
  });

  it('refuses cross-site writes even with a session', async () => {
    const res = await post('/admin/projects', validProject, { origin: 'https://evil.test' });
    expect(res.status).toBe(403);
    expect(db.writes).toHaveLength(0);
  });

  it('returns 404 for an unknown section or a bad id', async () => {
    expect((await get('/admin/nonsense')).status).toBe(404);
    expect((await get('/admin/projects/abc/edit')).status).toBe(404);
    expect((await post('/admin/projects/0', validProject)).status).toBe(404);
    expect((await post('/admin/projects/-3/delete', {})).status).toBe(404);
  });

  it('lists entries', async () => {
    db.rows = [{ id: 1, title: 'Listed project', category: 'GENERATIVE_AI', isFeatured: true, status: 'DRAFT', order: 1 }];
    const res = await get('/admin/projects');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Listed project');
    expect(html).toContain('Draft');
  });

  it('escapes stored text in the list', async () => {
    db.rows = [{ id: 1, title: '<img src=x onerror=alert(1)>', category: 'GENERATIVE_AI', isFeatured: false, status: 'PUBLISHED', order: 1 }];
    const html = await (await get('/admin/projects')).text();
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });
});

describe('CMS dashboard', () => {
  it('explains how to turn on automatic rebuilds when no deploy hook is set', async () => {
    const res = await get('/admin');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('VERCEL_DEPLOY_HOOK_URL');
  });

  it('reports a failed manual rebuild without a hook', async () => {
    const res = await post('/admin/publish', {});
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin?done=publish-failed');
  });

  it('offers the optional blog link on the project form', async () => {
    const html = await (await get('/admin/projects/new')).text();
    expect(html).toContain('name="blogLink"');
    expect(html).toContain('Blog post link (optional)');
  });
});

describe('CMS create', () => {
  it('coerces form values, inserts the row and clears the read cache', async () => {
    cacheSet('content', { stale: true }, 600);
    const res = await post('/admin/projects', validProject);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin/projects?done=created');
    expect(db.writes).toHaveLength(1);
    const [write] = db.writes;
    expect(write.op).toBe('insert');
    expect(write.table).toBe(projects);
    expect(write.values).toMatchObject({
      title: 'Test system',
      slug: 'test-system',
      isFeatured: true,
      order: 4,
      techList: ['Hono', 'TypeScript'],
    });
    expect(write.values.updatedAt).toBeInstanceOf(Date);
    expect(cacheGet('content')).toBeUndefined();
  });

  it('stores an optional blog link, and empty as no link', async () => {
    await post('/admin/projects', { ...validProject, blogLink: 'https://coffeenme.vercel.app/posts/test' });
    expect(db.writes[0].values.blogLink).toBe('https://coffeenme.vercel.app/posts/test');
    db.writes = [];
    await post('/admin/projects', { ...validProject, blogLink: '' });
    expect(db.writes[0].values.blogLink).toBe('');
  });

  it('stores the role, screenshot and figure choice', async () => {
    const values = { liveAccess: 'sign-in', role: 'Solo project', figures: 'diagram', screenUrl: '/images/screens/test.webp', screenAlt: 'The main screen', screenCaption: 'Sample data.', visual: 'map' };
    await post('/admin/projects', { ...validProject, ...values });
    expect(db.writes[0].values).toMatchObject(values);
  });

  it('offers them on the form with the saved choice selected', async () => {
    db.rows = [{ id: 7, title: 'Existing', slug: 'existing', role: 'Team of 4', figures: 'diagram-only', screenUrl: '/images/a.webp', visual: 'map' }];
    const html = await (await get('/admin/projects/7/edit')).text();
    expect(html).toContain('Team of 4');
    expect(html).toMatch(/<option value="diagram-only" selected[^>]*>\s*Diagram only/);
    // A path on the site is not a valid value for type="url".
    expect(html).toMatch(/type="text" name="screenUrl" value="\/images\/a\.webp"/);
  });

  it('treats a missing checkbox as false', async () => {
    const { isFeatured: _omit, ...withoutFeatured } = validProject;
    await post('/admin/projects', withoutFeatured);
    expect(db.writes[0].values.isFeatured).toBe(false);
  });

  it.each([
    ['a missing required field', { title: '' }, 'Title'],
    ['a bad URL id', { slug: 'Bad Slug!' }, 'URL id'],
    ['an unknown category', { category: 'NOPE' }, 'Category'],
    ['a javascript: link', { githubLink: 'javascript:alert(1)' }, 'GitHub link'],
    ['a non-number order', { order: 'first' }, 'Order'],
    ['a javascript: screenshot', { screenUrl: 'javascript:alert(1)' }, 'screenshot'],
    ['an unknown live link choice', { liveAccess: 'maybe' }, 'Live link'],
    ['an unknown figure choice', { figures: 'video' }, 'figures'],
    ['a javascript: blog link', { blogLink: 'javascript:alert(1)' }, 'Blog post link'],
  ])('rejects %s without writing', async (_label, override, fieldLabel) => {
    cacheSet('content', { kept: true }, 600);
    const res = await post('/admin/projects', { ...validProject, ...override });
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain('Could not save');
    expect(html).toContain(fieldLabel);
    expect(db.writes).toHaveLength(0);
    expect(cacheGet('content')).toEqual({ kept: true });
  });

  it('reports a duplicate URL id as a form error, not a crash', async () => {
    db.failNext = Object.assign(new Error('duplicate key'), { code: '23505' });
    const res = await post('/admin/projects', validProject);
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('another entry already uses this value');
  });

  it('lets other database errors reach the error handler', async () => {
    db.failNext = new Error('connection reset');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await post('/admin/projects', validProject);
    spy.mockRestore();
    expect(res.status).toBe(500);
  });

  it('works for other sections too', async () => {
    const res = await post('/admin/skills', { name: 'Rust', category: 'Languages' });
    expect(res.status).toBe(302);
    expect(db.writes[0]).toMatchObject({ op: 'insert', table: skills, values: { name: 'Rust', category: 'Languages', order: 0 } });
  });
});

describe('CMS case study fields', () => {
  it('saves the lists as typed and explains their format in the form', async () => {
    await post('/admin/projects', { ...validProject, flow: 'Document\nPlan', flowDetails: 'Plan | Plans the words.', features: 'Reader | Built', accent: 'sage' });
    expect(db.writes[0].values).toMatchObject({ flowDetails: [{ step: 'Plan', text: 'Plans the words.' }], features: [{ text: 'Reader', state: 'built' }], accent: 'sage', gallery: [], results: [] });
    db.rows = [{ id: 7, ...validProject, features: [{ text: 'Reader <b>', state: 'progress' }], codeSnippet: '  a < b' }];
    const html = await (await get('/admin/projects/7/edit')).text();
    expect(html).toContain('Reader &lt;b&gt; | In progress');
    expect(html).toContain('  a &lt; b');
    expect(html).toContain('State (optional)'.toLowerCase());
  });
  it('refuses an explanation for a step that is not in the flow', async () => {
    const res = await post('/admin/projects', { ...validProject, flow: 'Document', flowDetails: 'Dokument | Typo' });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('“Dokument” is not one of the system flow steps.');
    expect(db.writes).toHaveLength(0);
  });
});

describe('CMS introduction', () => {
  const intro = { hero: 'Hello', focus: 'RAG\n\nNLP', workStatement: 'One line.', workSubtitle: 'Habits' };
  it('opens the one form, keeping the saved message', async () => {
    db.rows = [{ id: 3, hero: 'Hello there', focus: ['RAG', 'NLP'] }];
    const res = await get('/admin/introduction?done=saved');
    expect(res.headers.get('location')).toBe('/admin/introduction/3/edit?done=saved');
    const html = await (await get('/admin/introduction/3/edit?done=saved')).text();
    expect(html).toContain('Hello there');
    expect(html).toContain('role="status"');
    db.rows = [];
    expect((await get('/admin/introduction')).headers.get('location')).toBe('/admin/introduction/new');
  });
  it('saves it, and never creates a second one or deletes it', async () => {
    await post('/admin/introduction/3', intro);
    expect(db.writes[0]).toMatchObject({ op: 'update', values: { hero: 'Hello', focus: ['RAG', 'NLP'], workStatement: 'One line.' } });
    db.writes = [];
    db.rows = [{ id: 3 }];
    await post('/admin/introduction', intro);
    expect((await post('/admin/introduction/3/delete', {})).status).toBe(404);
    expect(db.writes).toHaveLength(0);
  });
  it('adds a habit', async () => {
    expect(await (await get('/admin/habits/new')).text()).toMatch(/type="checkbox" name="isVisible" checked/);
    await post('/admin/habits', { title: 'Build systems', detail: 'Think in data flows.', order: '1', isVisible: 'on' });
    expect(db.writes[0]).toMatchObject({ op: 'insert', values: { title: 'Build systems', order: 1, isVisible: true } });
  });
});

describe('CMS update and delete', () => {
  it('updates the row by id and clears the cache', async () => {
    cacheSet('content', { stale: true }, 600);
    const res = await post('/admin/projects/7', { ...validProject, title: 'Renamed' });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin/projects?done=saved');
    expect(db.writes).toHaveLength(1);
    expect(db.writes[0]).toMatchObject({ op: 'update', table: projects, values: { title: 'Renamed' } });
    expect(db.writes[0].where).toBeDefined();
    expect(cacheGet('content')).toBeUndefined();
  });

  it('validates updates the same way as creates', async () => {
    const res = await post('/admin/projects/7', { ...validProject, slug: 'NOT OK' });
    expect(res.status).toBe(400);
    expect(db.writes).toHaveLength(0);
  });

  it('deletes by id and clears the cache', async () => {
    cacheSet('content', { stale: true }, 600);
    const res = await post('/admin/projects/7/delete', {});
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/admin/projects?done=deleted');
    expect(db.writes).toEqual([expect.objectContaining({ op: 'delete', table: projects })]);
    expect(cacheGet('content')).toBeUndefined();
  });

  it('shows the edit form for an existing row and 404s for a missing one', async () => {
    db.rows = [{ id: 7, title: 'Existing', slug: 'existing', category: 'GENERATIVE_AI', status: 'PUBLISHED', techList: [] }];
    const ok = await get('/admin/projects/7/edit');
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain('value="Existing"');
    db.rows = [];
    expect((await get('/admin/projects/7/edit')).status).toBe(404);
  });
});
