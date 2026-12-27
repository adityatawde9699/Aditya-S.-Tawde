import { asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import type { FC, PropsWithChildren } from 'hono/jsx';

import { db } from '../db/client.js';
import { projectTechStacks, techStacks } from '../db/schema.js';
import {
  checkCredentials,
  clearAdminCookie,
  getAdminClaims,
  issueAdminCookie,
  loginLimiter,
  requireAdmin,
} from '../lib/auth.js';
import { clientIp } from '../lib/rateLimit.js';
import { cacheClear } from '../lib/cache.js';
import { publishNow, publishState, schedulePublish } from '../lib/publish.js';
import { adminUsers, contactSubmissions } from '../db/schema.js';
import { config } from '../config.js';
import { CATEGORY_LABELS } from '../lib/categories.js';
import { CMS_FAVICON_SVG, SITE_MARK_SVG } from './brand.js';
import { coerceField, formatRows, FieldError, RESOURCES, type Field, type Resource } from './resources.js';

/**
 * Server-rendered CMS (hono/jsx). Replaces the Django Unfold admin with a
 * lightweight, dependency-free UI for CRUD over portfolio content. Mutations
 * clear the read cache so changes appear on the site immediately.
 */
const cms = new Hono();

// ── Layout ─────────────────────────────────────────────────────────────────
// The portfolio's own world: black and white, Source Serif for headings,
// IBM Plex Mono for data, hairline rules, square corners.
const FONTS =
  'https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,500;8..60,600&family=IBM+Plex+Mono:wght@400;500&display=swap';
const STYLES = `
  :root { color-scheme: dark; --bg:#000; --raise:#0E0E0E; --raise-2:#161616; --line:#262626; --line-strong:#4A4A4A;
    --text:#ECECEC; --body:#C4C4C4; --muted:#9A9A9A; --serif:'Source Serif 4', Georgia, serif;
    --sans: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; --mono:'IBM Plex Mono', ui-monospace, monospace;
    --ease: cubic-bezier(.16, 1, .3, 1); }
  * { box-sizing:border-box; }
  html { scrollbar-color:#4A4A4A #000; }
  body { margin:0; font:15px/1.55 var(--sans); background:var(--bg); color:var(--text); -webkit-font-smoothing:antialiased; }
  ::selection { background:#ECECEC; color:#000; }
  :focus-visible { outline:2px solid #FFF; outline-offset:3px; }
  a { color:inherit; text-decoration:none; }
  h1 { font:500 clamp(28px, 3vw, 36px)/1.1 var(--serif); letter-spacing:-.015em; margin:0; }
  h2 { font:500 20px/1.2 var(--serif); margin:0 0 12px; }
  .top { position:sticky; top:0; z-index:5; display:flex; align-items:center; gap:24px; height:60px; padding:0 24px; background:var(--bg); border-bottom:1px solid var(--line); }
  .brand { display:flex; align-items:center; gap:10px; font:500 17px var(--serif); }
  .brand svg { width:26px; height:26px; display:block; }
  .brand small { font:400 13px var(--sans); color:var(--muted); }
  .top .spacer { flex:1; }
  .top .who { font:400 13px var(--mono); color:var(--muted); }
  .layout { display:grid; grid-template-columns:232px minmax(0, 1fr); min-height:calc(100vh - 60px); }
  .side { position:sticky; top:60px; align-self:start; height:calc(100vh - 60px); padding:20px 12px; border-right:1px solid var(--line); overflow:auto; }
  .side p { margin:16px 12px 6px; font-size:12px; color:var(--muted); }
  .side a { display:flex; justify-content:space-between; align-items:center; min-height:38px; padding:0 12px; color:var(--muted); border:1px solid transparent; transition:color .15s, background .15s; }
  .side a:hover { color:var(--text); background:var(--raise); }
  .side a[aria-current] { color:var(--text); background:var(--raise-2); border-color:var(--line); }
  .side a span { font:400 12px var(--mono); color:var(--muted); }
  main { min-width:0; padding:36px clamp(20px, 4vw, 48px) 80px; max-width:1180px; width:100%; }
  .head { display:flex; align-items:end; justify-content:space-between; gap:16px; flex-wrap:wrap; padding-bottom:24px; margin-bottom:24px; border-bottom:1px solid var(--line); }
  .head p { margin:8px 0 0; color:var(--muted); }
  .crumb { display:inline-block; margin-bottom:10px; font-size:13px; color:var(--muted); }
  .crumb:hover { color:var(--text); }
  .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:40px; padding:0 16px; border:1px solid #ECECEC; background:#ECECEC; color:#000; font:500 14px var(--sans); cursor:pointer; transition:background .15s, border-color .15s, transform .12s var(--ease); }
  .btn:hover { background:#FFF; border-color:#FFF; }
  .btn:active { transform:translateY(1px) scale(.985); }
  .btn.secondary { background:transparent; color:var(--text); border-color:var(--line-strong); }
  .btn.secondary:hover { background:var(--raise-2); border-color:var(--text); }
  .link { background:none; border:0; padding:0; color:var(--muted); font:inherit; font-size:14px; cursor:pointer; text-decoration:underline; text-decoration-color:var(--line-strong); text-underline-offset:4px; }
  .link:hover { color:var(--text); text-decoration-color:currentColor; }
  .stats { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); border-top:1px solid var(--line); border-left:1px solid var(--line); margin-bottom:40px; }
  .stats a { display:block; padding:18px 20px; border-right:1px solid var(--line); border-bottom:1px solid var(--line); transition:background .15s; }
  .stats a:hover { background:var(--raise); }
  .stats strong { display:block; font:500 32px/1 var(--serif); font-variant-numeric:tabular-nums; }
  .stats span { display:block; margin-top:8px; color:var(--muted); font-size:13px; }
  .note { padding:16px 20px; border:1px solid var(--line); color:var(--body); font-size:14px; }
  .note + .note { margin-top:12px; }
  .tools { display:flex; gap:12px; align-items:center; margin-bottom:16px; }
  .tools input { width:min(100%, 320px); }
  .tools small { color:var(--muted); font:400 12px var(--mono); }
  .table-wrap { position:relative; overflow-x:auto; }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  th { position:sticky; top:60px; background:var(--bg); text-align:left; padding:10px 12px; font-weight:500; font-size:12px; color:var(--muted); border-bottom:1px solid var(--line-strong); }
  td { padding:12px; border-bottom:1px solid var(--line); vertical-align:top; color:var(--body); }
  td:first-child a { color:var(--text); font-weight:500; }
  td:first-child a:hover { text-decoration:underline; text-underline-offset:4px; }
  tbody tr { transition:background .12s; }
  tbody tr:hover { background:var(--raise); }
  td.num { font-family:var(--mono); font-size:13px; font-variant-numeric:tabular-nums; }
  td.actions { white-space:nowrap; text-align:right; }
  td.actions form { display:inline; margin-left:16px; }
  .tag { display:inline-block; padding:1px 8px; border:1px solid var(--line-strong); font:400 12px var(--mono); color:var(--body); white-space:nowrap; }
  .tag.off { border-style:dashed; color:var(--muted); }
  .clip { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; max-width:46ch; }
  form.stack { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:20px 24px; }
  form.stack .wide { grid-column:1 / -1; }
  form.stack h2.wide { margin:28px 0 0; padding-top:24px; border-top:1px solid var(--line); }
  form.stack label { display:block; margin:0 0 6px; font-size:13px; font-weight:500; color:var(--body); }
  form.stack label i { font-style:normal; color:var(--muted); font-weight:400; }
  input[type=text], input[type=password], input[type=url], input[type=number], input[type=date], input[type=search], select, textarea {
    width:100%; min-height:40px; padding:9px 12px; border:1px solid var(--line-strong); border-radius:0; background:var(--raise); color:var(--text); font:14px var(--sans); transition:border-color .15s, background .15s; }
  input:hover, select:hover, textarea:hover { border-color:#707070; }
  input:focus, select:focus, textarea:focus { outline:none; border-color:#FFF; background:#000; }
  textarea { min-height:132px; resize:vertical; font:14px/1.65 var(--sans); }
  textarea.code { font:13px/1.6 var(--mono); }
  select { appearance:none; background-image:linear-gradient(45deg, transparent 50%, #9A9A9A 50%), linear-gradient(135deg, #9A9A9A 50%, transparent 50%); background-position:calc(100% - 17px) 50%, calc(100% - 12px) 50%; background-size:5px 5px; background-repeat:no-repeat; padding-right:32px; }
  input[type=checkbox] { width:18px; height:18px; accent-color:#ECECEC; vertical-align:middle; }
  .toggle { display:flex; align-items:center; gap:10px; min-height:40px; }
  .help { font-size:12.5px; color:var(--muted); margin-top:6px; }
  .checks { display:flex; flex-wrap:wrap; gap:6px; }
  .checks label { display:flex; align-items:center; gap:8px; padding:6px 10px; margin:0; border:1px solid var(--line); font-weight:400; }
  .savebar { position:sticky; bottom:0; grid-column:1 / -1; display:flex; gap:12px; align-items:center; padding:16px 0; margin-top:8px; background:linear-gradient(transparent, #000 30%); border-top:1px solid var(--line); }
  .flash { display:flex; align-items:center; gap:10px; padding:12px 16px; margin-bottom:24px; border:1px solid var(--line-strong); background:var(--raise); animation:flashIn .45s var(--ease) both; }
  .flash::before { content:''; width:6px; height:6px; border-radius:50%; background:#FFF; }
  .error { color:#FFF; }
  .error-box { padding:12px 16px; border:1px solid #FFF; margin:16px 0; }
  .msg { padding:20px 0; border-bottom:1px solid var(--line); }
  .msg header { display:flex; justify-content:space-between; gap:16px; flex-wrap:wrap; margin-bottom:8px; }
  .msg strong { font:500 16px var(--serif); }
  .msg time, .msg .mail { font:400 13px var(--mono); color:var(--muted); }
  .msg p { margin:0; white-space:pre-wrap; color:var(--body); max-width:72ch; }
  .empty { padding:40px 0; color:var(--muted); }
  .login { display:grid; place-items:center; min-height:100vh; padding:24px; }
  .login form { width:min(100%, 380px); }
  .login .mark svg { width:44px; height:44px; display:block; }
  .login h1 { margin:24px 0 6px; }
  .login p.sub { margin:0 0 28px; color:var(--muted); }
  .login label { display:block; margin:16px 0 6px; font-size:13px; font-weight:500; color:var(--body); }
  .login .btn { width:100%; margin-top:24px; }
  @keyframes flashIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:none; } }
  @keyframes pageIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }
  main, .login form { animation:pageIn .4s var(--ease) both; }
  @media (max-width: 800px) {
    .layout { grid-template-columns:minmax(0, 1fr); }
    .side { position:static; min-width:0; height:auto; display:flex; gap:4px; overflow-x:auto; padding:8px 12px; border-right:0; border-bottom:1px solid var(--line); }
    .side p { display:none; }
    .side a { flex:0 0 auto; }
    .side a span { display:none; }
    form.stack { grid-template-columns:1fr; }
    .top small, .top .who { display:none; }
    th { position:static; }
    td, th { padding:10px 8px; }
    .hide-sm { display:none; }
  }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation:none !important; transition:none !important; } }
`;

const Head: FC<{ title: string }> = ({ title }) => (
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="#000000" />
    <title>{title} · Portfolio CMS</title>
    <link rel="icon" type="image/svg+xml" href="/admin/favicon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
    <link rel="stylesheet" href={FONTS} />
    <style dangerouslySetInnerHTML={{ __html: STYLES }} />
  </head>
);

const Mark: FC = () => <span dangerouslySetInnerHTML={{ __html: SITE_MARK_SVG }} />;

const NAV: [string, string][] = [
  ['introduction', 'Introduction'],
  ['habits', 'How I work'],
  ['projects', 'Projects'],
  ['skills', 'Skills'],
  ['certifications', 'Certifications'],
  ['education', 'Education'],
  ['experiences', 'Activities'],
  ['current-work', 'Currently building'],
];

const Layout: FC<PropsWithChildren<{ title: string; active?: string; username?: string; flash?: string | null }>> = (props) => (
  <html lang="en">
    <Head title={props.title} />
    <body>
      <header class="top">
        <a class="brand" href="/admin"><Mark />Portfolio CMS</a>
        <span class="spacer" />
        {config.prodClientUrl ? <a class="link" href={config.prodClientUrl} target="_blank" rel="noopener noreferrer">View site ↗</a> : null}
        {props.username ? <span class="who">{props.username}</span> : null}
        <form method="post" action="/admin/logout">
          <button class="btn secondary" type="submit">Sign out</button>
        </form>
      </header>
      <div class="layout">
        <nav class="side" aria-label="Content sections">
          <a href="/admin" aria-current={props.active === 'dashboard' ? 'page' : undefined}>Overview</a>
          <p>Content</p>
          {NAV.filter(([slug]) => RESOURCES[slug]).map(([slug, label]) => (
            <a href={`/admin/${slug}`} aria-current={props.active === slug ? 'page' : undefined}>{label}</a>
          ))}
          <p>Inbox</p>
          <a href="/admin/contacts" aria-current={props.active === 'contacts' ? 'page' : undefined}>Messages</a>
        </nav>
        <main>
          {props.flash ? <div class="flash" role="status">{props.flash}</div> : null}
          {props.children}
        </main>
      </div>
    </body>
  </html>
);

const FLASH: Record<string, string> = { saved: 'Saved. The site shows the change within a minute.', created: 'Created. The site shows it within a minute.', deleted: 'Deleted.', published: 'Rebuild requested. Vercel publishes the new pages and sitemap in about two minutes.', 'publish-failed': 'The rebuild request failed. Check VERCEL_DEPLOY_HOOK_URL and try again.' };
const flashFrom = (c: any) => FLASH[c.req.query('done') ?? ''] ?? null;

/** A list cell: readable labels instead of raw database values. */
function cell(col: string, value: unknown) {
  if (typeof value === 'boolean') return value ? <span class="tag">Yes</span> : <span class="tag off">No</span>;
  if (col === 'status') return <span class={value === 'DRAFT' ? 'tag off' : 'tag'}>{value === 'DRAFT' ? 'Draft' : 'Published'}</span>;
  if (col === 'category' && typeof value === 'string' && CATEGORY_LABELS[value]) return CATEGORY_LABELS[value];
  if (typeof value === 'number') return value;
  if (Array.isArray(value)) return <span class="clip">{value.join(', ')}</span>;
  if (value instanceof Date) return value.toLocaleDateString('en-IN');
  return <span class="clip">{String(value ?? '')}</span>;
}
const COLUMN_NAMES: Record<string, string> = { isFeatured: 'Case study', isVisible: 'Shown', isProfessional: 'Professional', order: 'Order', category: 'Category', dateLabel: 'Date' };
const columnName = (col: string) => COLUMN_NAMES[col] ?? col.charAt(0).toUpperCase() + col.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase();

// ── Field rendering ──────────────────────────────────────────────────────────
const FieldInput: FC<{ field: Field; value: unknown }> = ({ field, value }) => {
  const v = value ?? '';
  if (field.type === 'textarea') {
    return <textarea id={`f-${field.key}`} name={field.key}>{String(v)}</textarea>;
  }
  if (field.type === 'lines') {
    return <textarea class="code" id={`f-${field.key}`} name={field.key}>{Array.isArray(v) ? v.join('\n') : String(v ?? '')}</textarea>;
  }
  if (field.type === 'rows') {
    return <textarea class="code" id={`f-${field.key}`} name={field.key}>{formatRows(field, v)}</textarea>;
  }
  if (field.type === 'code') {
    return <textarea class="code" id={`f-${field.key}`} name={field.key} spellcheck={false}>{'\n' + String(v)}</textarea>;
  }
  if (field.type === 'json') {
    const str = typeof v === 'string' ? v : JSON.stringify(v ?? [], null, 2);
    return <textarea class="code" id={`f-${field.key}`} name={field.key}>{str}</textarea>;
  }
  if (field.type === 'boolean') {
    return <label class="toggle"><input id={`f-${field.key}`} type="checkbox" name={field.key} checked={Boolean(v)} /> Yes</label>;
  }
  if (field.type === 'select') {
    return (
      <select id={`f-${field.key}`} name={field.key}>
        {(field.options ?? []).map((opt) => (
          <option value={opt} selected={String(v) === opt}>
            {field.optionLabels?.[opt] ?? opt}
          </option>
        ))}
      </select>
    );
  }
  const inputType = field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'url' ? 'url' : 'text';
  return <input id={`f-${field.key}`} type={inputType} name={field.key} value={String(v ?? '')} required={field.required} />;
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function resourceOr404(c: any, slug: string): Resource | null {
  const r = RESOURCES[slug];
  if (!r) {
    c.status(404);
    return null;
  }
  return r;
}

function buildValues(r: Resource, form: Record<string, any>): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of r.fields) {
    const raw = form[field.key];
    values[field.key] = coerceField(field, typeof raw === 'string' ? raw : undefined);
  }
  if (r.slug === 'projects') {
    // An explanation for a step that is not in the flow would never be shown.
    const field = r.fields.find((f) => f.key === 'flowDetails')!;
    const unknown = (values.flowDetails as { step: string }[]).find((row) => !(values.flow as string[]).includes(row.step));
    if (unknown) throw new FieldError(field, `“${unknown.step}” is not one of the system flow steps.`);
  }
  if (r.table === RESOURCES.experiences.table || r.table === RESOURCES.projects.table) {
    values.updatedAt = new Date();
  }
  return values;
}

async function syncTechStack(projectId: number, selected: string[]): Promise<void> {
  await db.delete(projectTechStacks).where(eq(projectTechStacks.projectId, projectId));
  const ids = selected.map(Number).filter((n) => Number.isFinite(n));
  if (ids.length > 0) {
    await db.insert(projectTechStacks).values(ids.map((techStackId) => ({ projectId, techStackId })));
  }
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function invalidInput(c: any, r: Resource, err: FieldError) {
  return c.html(
    <Layout title={r.label} active={r.slug}>
      <div class="head"><div><h1>Could not save</h1></div></div>
      <div class="error-box" role="alert">{err.message}</div>
      <p>Use your browser's Back button to fix the value without losing your edits.</p>
      <p>
        <a class="btn secondary" href={`/admin/${r.slug}`}>Back to {r.label}</a>
      </p>
    </Layout>,
    400,
  );
}

// ── Auth pages ───────────────────────────────────────────────────────────────
cms.get('/login', async (c) => {
  if (await getAdminClaims(c)) return c.redirect('/admin');
  const error = c.req.query('error');
  return c.html(
    <html lang="en">
      <Head title="Sign in" />
      <body>
        <div class="login">
          <form method="post" action="/admin/login">
            <span class="mark"><Mark /></span>
            <h1>Portfolio CMS</h1>
            <p class="sub">Sign in to edit the content of your portfolio.</p>
            {error === 'rate' ? (
              <div class="error-box" role="alert">Too many attempts. Try again in 15 minutes.</div>
            ) : error ? (
              <div class="error-box" role="alert">That username and password don’t match. Check both and try again.</div>
            ) : null}
            <label for="username">Username</label>
            <input id="username" type="text" name="username" autocomplete="username" required autofocus />
            <label for="password">Password</label>
            <input id="password" type="password" name="password" autocomplete="current-password" required />
            <button class="btn" type="submit">Sign in</button>
          </form>
        </div>
      </body>
    </html>,
  );
});

cms.post('/login', async (c) => {
  const ip = clientIp(c);
  if (loginLimiter.hit(ip)) return c.redirect('/admin/login?error=rate');
  const form = await c.req.parseBody();
  const username = String(form.username ?? '');
  const password = String(form.password ?? '');
  const [found] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.username, username))
    .limit(1);
  const user = await checkCredentials(found, password);
  if (!user) {
    return c.redirect('/admin/login?error=1');
  }
  loginLimiter.reset(ip);
  await issueAdminCookie(c, user);
  return c.redirect('/admin');
});

cms.post('/logout', async (c) => {
  clearAdminCookie(c);
  return c.redirect('/admin/login');
});

cms.get('/favicon.svg', (c) => {
  c.header('Content-Type', 'image/svg+xml');
  return c.body(CMS_FAVICON_SVG);
});

// Everything below requires auth (redirect to login when missing).
cms.use('*', requireAdmin({ redirect: true }));

// ── Dashboard ────────────────────────────────────────────────────────────────
cms.get('/', async (c) => {
  const claims = await getAdminClaims(c);
  const [projectRows, messageRows, ...others] = await Promise.all([
    db.select().from(RESOURCES.projects.table),
    db.select().from(contactSubmissions),
    ...['skills', 'certifications', 'education'].map((slug) => db.select().from(RESOURCES[slug].table)),
  ]);
  const published = projectRows.filter((p: any) => p.status === 'PUBLISHED');
  const stats: [string, number, string][] = [
    ['/admin/projects', published.filter((p: any) => p.isFeatured).length, 'Case studies'],
    ['/admin/projects', published.filter((p: any) => !p.isFeatured).length, 'Archive projects'],
    ['/admin/projects', projectRows.length - published.length, 'Drafts'],
    ['/admin/skills', others[0].length, 'Skills'],
    ['/admin/certifications', others[1].length, 'Certifications'],
    ['/admin/contacts', messageRows.length, 'Messages'],
  ];
  const latest = [...messageRows].sort((a: any, b: any) => +new Date(b.submittedAt) - +new Date(a.submittedAt)).slice(0, 3);
  return c.html(
    <Layout title="Overview" active="dashboard" username={claims?.username} flash={flashFrom(c)}>
      <div class="head">
        <div><h1>Overview</h1><p>What the portfolio shows right now.</p></div>
        <a class="btn" href="/admin/projects/new">New project</a>
      </div>
      <div class="stats">{stats.map(([href, n, label]) => <a href={href}><strong>{n}</strong><span>{label}</span></a>)}</div>
      <h2>Latest messages</h2>
      {latest.length ? latest.map((m: any) => <Message m={m} />) : <p class="empty">No messages yet.</p>}
      <h2 style="margin-top:40px">How changes reach the site</h2>
      <div class="note">Saved changes show on the site within about a minute, without a redeploy.</div>
      <PublishPanel />
    </Layout>,
  );
});

const fmtTime = (d: Date) => d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

/** Rebuild status: search results, link previews, sitemap and new case-study pages need a Vercel build. */
const PublishPanel: FC = () => {
  const p = publishState();
  if (!p.enabled) {
    return <div class="note">Search results, link previews, sitemap.xml and a new case study’s own page update when the site is next built on Vercel. Set <code>VERCEL_DEPLOY_HOOK_URL</code> on the server to rebuild automatically after edits.</div>;
  }
  return (
    <div class="note">
      <p>
        {p.scheduledFor
          ? `Site rebuild scheduled for ${fmtTime(p.scheduledFor)} (waits ${Math.round((p.scheduledFor.getTime() - Date.now()) / 1000)} s after your last save).`
          : p.pendingSince
            ? 'Some edits have not been built into the static site yet.'
            : 'The static site (pages, sitemap.xml) is rebuilt automatically a couple of minutes after you save.'}
        {p.lastTriggeredAt ? ` Last rebuild requested ${fmtTime(p.lastTriggeredAt)}; Vercel takes about two minutes.` : ''}
      </p>
      {p.lastError ? <p class="error-box" role="alert">The last rebuild request failed: {p.lastError}</p> : null}
      <form method="post" action="/admin/publish" style="margin-top:12px">
        <button class="btn secondary" type="submit">Rebuild site now</button>
      </form>
    </div>
  );
};

cms.post('/publish', async (c) => {
  const ok = await publishNow();
  return c.redirect(`/admin?done=${ok ? 'published' : 'publish-failed'}`);
});

const Message: FC<{ m: any }> = ({ m }) => (
  <article class="msg">
    <header>
      <strong>{m.name}</strong>
      <time datetime={new Date(m.submittedAt).toISOString()}>{new Date(m.submittedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time>
    </header>
    <a class="mail link" href={`mailto:${m.email}`}>{m.email}</a>
    <p style="margin-top:10px">{m.message}</p>
  </article>
);

// ── Contact inbox (read-only) ────────────────────────────────────────────────
cms.get('/contacts', async (c) => {
  const claims = await getAdminClaims(c);
  const rows = await db
    .select()
    .from(contactSubmissions)
    .orderBy(asc(contactSubmissions.id));
  return c.html(
    <Layout title="Messages" active="contacts" username={claims?.username}>
      <div class="head"><div><h1>Messages</h1><p>Sent through the contact form, newest first.</p></div></div>
      {rows.length ? [...rows].reverse().map((m) => <Message m={m} />) : <p class="empty">No messages yet.</p>}
    </Layout>,
  );
});

// ── Generic list ─────────────────────────────────────────────────────────────
cms.get('/:slug', async (c) => {
  const r = resourceOr404(c, c.req.param('slug'));
  if (!r) return c.text('Not found', 404);
  if (r.singleton) {
    // One form instead of a list; keep the "saved" message on the way there.
    const [only] = await db.select().from(r.table).orderBy(asc(r.table.id)).limit(1);
    const done = c.req.query('done');
    return c.redirect(only ? `/admin/${r.slug}/${only.id}/edit${done ? `?done=${encodeURIComponent(done)}` : ''}` : `/admin/${r.slug}/new`);
  }
  const claims = await getAdminClaims(c);
  const orderCol = r.orderBy ? r.table[r.orderBy] : r.table.id;
  const rows = await db.select().from(r.table).orderBy(asc(orderCol));
  return c.html(
    <Layout title={r.label} active={r.slug} username={claims?.username} flash={flashFrom(c)}>
      <div class="head">
        <div><h1>{r.label}</h1><p>{rows.length} {rows.length === 1 ? 'entry' : 'entries'}. Lower order numbers appear first on the site.</p></div>
        <a class="btn" href={`/admin/${r.slug}/new`}>New entry</a>
      </div>
      <div class="tools">
        <label for="filter" class="hide-sm" style="font-size:13px;color:#9A9A9A">Filter</label>
        <input id="filter" type="search" placeholder={`Filter ${r.label.toLowerCase()}`} oninput="var q=this.value.toLowerCase();document.querySelectorAll('tbody tr').forEach(function(t){t.hidden=q&&t.textContent.toLowerCase().indexOf(q)<0})" />
      </div>
      <div class="table-wrap">
      <table>
        <thead>
          <tr>
            {r.listColumns.map((col) => <th>{columnName(col)}</th>)}
            <th><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row: any) => (
            <tr>
              {r.listColumns.map((col, i) => (
                <td class={typeof row[col] === 'number' ? 'num' : ''}>
                  {i === 0 ? <a href={`/admin/${r.slug}/${row.id}/edit`}>{String(row[col] ?? 'Untitled')}</a> : cell(col, row[col])}
                </td>
              ))}
              <td class="actions">
                <a class="link" href={`/admin/${r.slug}/${row.id}/edit`}>Edit</a>
                <form method="post" action={`/admin/${r.slug}/${row.id}/delete`}>
                  <button class="link" type="submit" onclick="return confirm('Delete this entry? This cannot be undone.')">Delete</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {rows.length === 0 ? <p class="empty">Nothing here yet. Use “New entry” to add the first one.</p> : null}
    </Layout>,
  );
});

// ── New form ─────────────────────────────────────────────────────────────────
cms.get('/:slug/new', async (c) => {
  const r = resourceOr404(c, c.req.param('slug'));
  if (!r) return c.text('Not found', 404);
  const claims = await getAdminClaims(c);
  const allTech = r.hasTechStack ? await db.select().from(techStacks).orderBy(asc(techStacks.name)) : [];
  return c.html(
    <Layout title={`New ${r.label}`} active={r.slug} username={claims?.username}>
      <div class="head"><div><a class="crumb" href={`/admin/${r.slug}`}>← {r.label}</a><h1>New entry</h1></div></div>
      <RecordForm r={r} row={{ isVisible: true }} action={`/admin/${r.slug}`} allTech={allTech} selectedTech={[]} />
    </Layout>,
  );
});

// ── Edit form ────────────────────────────────────────────────────────────────
cms.get('/:slug/:id/edit', async (c) => {
  const r = resourceOr404(c, c.req.param('slug'));
  if (!r) return c.text('Not found', 404);
  const id = parseId(c.req.param('id'));
  if (id === null) return c.text('Not found', 404);
  const claims = await getAdminClaims(c);
  const [row] = await db.select().from(r.table).where(eq(r.table.id, id)).limit(1);
  if (!row) return c.text('Not found', 404);

  let allTech: any[] = [];
  let selectedTech: number[] = [];
  if (r.hasTechStack) {
    allTech = await db.select().from(techStacks).orderBy(asc(techStacks.name));
    const links = await db
      .select()
      .from(projectTechStacks)
      .where(eq(projectTechStacks.projectId, id));
    selectedTech = links.map((l) => l.techStackId);
  }
  return c.html(
    <Layout title={r.singleton ? r.label : `Edit ${r.label}`} active={r.slug} username={claims?.username} flash={flashFrom(c)}>
      <div class="head"><div>{r.singleton ? <h1>{r.label}</h1> : <><a class="crumb" href={`/admin/${r.slug}`}>← {r.label}</a><h1>{String(row[r.fields[0].key] ?? 'Edit entry')}</h1></>}</div></div>
      <RecordForm r={r} row={row} action={`/admin/${r.slug}/${id}`} allTech={allTech} selectedTech={selectedTech} />
    </Layout>,
  );
});

const RecordForm: FC<{ r: Resource; row: any; action: string; allTech: any[]; selectedTech: number[] }> = ({
  r,
  row,
  action,
  allTech,
  selectedTech,
}) => (
  <form class="stack" method="post" action={action}>
    {r.fields.map((field) => (<>
      {field.section ? <h2 class="wide">{field.section}</h2> : null}
      <div class={['textarea', 'lines', 'json', 'rows', 'code'].includes(field.type) || (field.help?.length ?? 0) > 90 ? 'wide' : ''}>
        <label for={`f-${field.key}`}>{field.label}{field.required ? null : <i> optional</i>}</label>
        <FieldInput field={field} value={row[field.key]} />
        {field.columns ? <div class="help">One per line: <code>{field.columns.map((column) => column.label + (column.required ? '' : ' (optional)')).join(' | ')}</code>{field.columns.filter((column) => column.options).map((column) => ` ${column.label[0].toUpperCase()}${column.label.slice(1)}: ${column.options!.map((value) => column.optionLabels?.[value] ?? value).join(', ')}.`)}</div> : null}
        {field.help ? <div class="help">{field.help}</div> : null}
      </div>
    </>))}
    {r.hasTechStack && allTech.length ? (
      <div class="wide">
        <label>Tech stack tags</label>
        <div class="checks">
          {allTech.map((t) => (
            <label>
              <input type="checkbox" name="tech_stack" value={String(t.id)} checked={selectedTech.includes(t.id)} />
              {t.name}
            </label>
          ))}
        </div>
      </div>
    ) : null}
    <div class="savebar">
      <button class="btn" type="submit">Save</button>
      <a class="btn secondary" href={`/admin/${r.slug}`}>Cancel</a>
    </div>
  </form>
);

// ── Create ───────────────────────────────────────────────────────────────────
cms.post('/:slug', async (c) => {
  const r = resourceOr404(c, c.req.param('slug'));
  if (!r) return c.text('Not found', 404);
  const form = await c.req.parseBody({ all: true });
  let values: Record<string, unknown>;
  try {
    values = buildValues(r, form);
  } catch (err) {
    if (err instanceof FieldError) return invalidInput(c, r, err);
    throw err;
  }
  if (r.singleton && (await db.select().from(r.table).limit(1)).length) return c.redirect(`/admin/${r.slug}`);
  let created: any;
  try {
    [created] = (await db.insert(r.table).values(values).returning()) as any[];
  } catch (err) {
    if (isDuplicate(err)) return invalidInput(c, r, duplicateError(r));
    throw err;
  }
  if (r.hasTechStack) {
    await syncTechStack(created.id, toArray(form.tech_stack));
  }
  contentChanged();
  return c.redirect(`/admin/${r.slug}?done=created`);
});

// ── Update ───────────────────────────────────────────────────────────────────
cms.post('/:slug/:id', async (c) => {
  const r = resourceOr404(c, c.req.param('slug'));
  if (!r) return c.text('Not found', 404);
  const id = parseId(c.req.param('id'));
  if (id === null) return c.text('Not found', 404);
  const form = await c.req.parseBody({ all: true });
  let values: Record<string, unknown>;
  try {
    values = buildValues(r, form);
  } catch (err) {
    if (err instanceof FieldError) return invalidInput(c, r, err);
    throw err;
  }
  try {
    await db.update(r.table).set(values).where(eq(r.table.id, id));
  } catch (err) {
    if (isDuplicate(err)) return invalidInput(c, r, duplicateError(r));
    throw err;
  }
  if (r.hasTechStack) {
    await syncTechStack(id, toArray(form.tech_stack));
  }
  contentChanged();
  return c.redirect(`/admin/${r.slug}?done=saved`);
});

// ── Delete ───────────────────────────────────────────────────────────────────
cms.post('/:slug/:id/delete', async (c) => {
  const r = resourceOr404(c, c.req.param('slug'));
  if (!r) return c.text('Not found', 404);
  const id = parseId(c.req.param('id'));
  if (id === null || r.singleton) return c.text('Not found', 404);
  await db.delete(r.table).where(eq(r.table.id, id));
  contentChanged();
  return c.redirect(`/admin/${r.slug}?done=deleted`);
});

/** Live content refreshes at once; the static site rebuilds shortly after. */
function contentChanged(): void {
  cacheClear();
  schedulePublish();
}

/** Postgres unique_violation, e.g. two projects with the same URL id. */
function isDuplicate(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === '23505' || e?.cause?.code === '23505';
}
function duplicateError(r: Resource): FieldError {
  const field = r.fields.find((f) => f.type === 'slug') ?? r.fields[0];
  return new FieldError(field, 'another entry already uses this value.');
}

function toArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (v === undefined || v === null || v === '') return [];
  return [String(v)];
}

export default cms;
