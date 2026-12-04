import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import cms from './admin/cms.js';
import { allowedOrigins, config } from './config.js';
import { db } from './db/client.js';
import adminRoutes from './routes/admin.js';
import contactRoutes from './routes/contact.js';
import portfolioRoutes from './routes/portfolio.js';

const app = new Hono();

// ── Global middleware ────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') app.use('*', logger());
app.use('*', compress()); // gzip/br — smaller payloads on every response
app.use(
  '*',
  secureHeaders({
    // The JSON API is read cross-origin by the portfolio, so keep CORP open;
    // the CMS below gets a strict CSP and cannot be framed.
    crossOriginResourcePolicy: 'cross-origin',
    strictTransportSecurity: config.isProd ? 'max-age=31536000; includeSubDomains' : false,
  }),
);

const origins = allowedOrigins();
app.use(
  '/api/*',
  cors({
    // Unknown origins get no CORS headers at all (null = header omitted).
    origin: (origin) => (origin && origins.includes(origin) ? origin : null),
    credentials: false,
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'X-Requested-With'],
    maxAge: 86400,
  }),
);

// ── CSRF: form posts to the CMS / admin API must come from this same host ──
// (compare hosts, not full origins: behind Render's TLS proxy the app sees
// http:// while the browser sends https://).
const sameHost = (origin: string, c: import('hono').Context) => {
  try {
    return new URL(origin).host === (c.req.header('x-forwarded-host') ?? c.req.header('host'));
  } catch {
    return false;
  }
};
app.use('/admin/*', csrf({ origin: sameHost }));
app.use('/api/admin/*', csrf({ origin: sameHost }));
app.use('/admin/*', async (c, next) => {
  await next();
  c.res.headers.set(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src-attr 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  c.res.headers.set('Cache-Control', 'no-store');
});

// ── Health (warmer + Render health check) ────────────────────────────────────
// Plain liveness by default: Render polls this every few seconds, and touching
// the database each time would keep Neon from ever suspending (burning
// free-tier compute hours). `?db=1` adds a database round-trip for diagnostics.
app.get('/api/health/', async (c) => {
  c.header('Cache-Control', 'no-store');
  if (c.req.query('db') !== '1') return c.json({ status: 'ok' });
  try {
    await db.execute(sql`select 1`);
    return c.json({ status: 'ok', db: 'ok' });
  } catch {
    return c.json({ status: 'degraded', db: 'down' }, 503);
  }
});

// ── API routes ───────────────────────────────────────────────────────────────
app.route('/api/portfolio', portfolioRoutes);
app.route('/api', contactRoutes);
app.route('/api/admin', adminRoutes);

// ── Server-rendered CMS ──────────────────────────────────────────────────────
app.route('/admin', cms);

app.get('/', (c) => c.json({ service: 'portfolio-backend', status: 'ok' }));

// ── Error handling ───────────────────────────────────────────────────────────
app.notFound((c) => c.json({ detail: 'Not found.' }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  console.error('Unhandled error:', err);
  return c.json({ detail: 'Internal server error.' }, 500);
});

export default app;
