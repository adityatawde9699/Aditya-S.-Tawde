import { Hono } from 'hono';
import { etag } from 'hono/etag';

import { config } from '../config.js';
import { cached } from '../lib/cache.js';
import { getContent } from '../lib/content.js';

/**
 * Public read endpoint. The site loads everything it renders from `/content/`
 * in one request. The response is read-through cached (TTL from config) and
 * carries ETag + Cache-Control so browsers/CDN can return 304s.
 */
const portfolio = new Hono();

// ETag for conditional requests; Cache-Control for browser/CDN caching.
portfolio.use('*', etag());
portfolio.use('*', async (c, next) => {
  await next();
  if (c.req.method === 'GET' && c.res.ok) {
    // Short browser/CDN freshness so CMS edits show within a minute; the
    // in-memory cache (TTL) still shields the database.
    c.res.headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=600');
  }
});

/** Everything the site renders, in the site's own shape (see lib/content.ts). */
portfolio.get('/content/', async (c) =>
  c.json(await cached('content', config.cacheTtlSeconds, getContent)),
);

export default portfolio;
