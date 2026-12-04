import { eq } from 'drizzle-orm';
import { Hono } from 'hono';

import { db } from '../db/client.js';
import { adminUsers } from '../db/schema.js';
import {
  checkCredentials,
  clearAdminCookie,
  getAdminClaims,
  issueAdminCookie,
  loginLimiter,
} from '../lib/auth.js';
import { clientIp } from '../lib/rateLimit.js';

/**
 * Admin authentication API (JSON), replacing Django's session login views.
 * Paths preserved: POST /login/, POST /logout/, GET /status/.
 */
const admin = new Hono();

admin.post('/login/', async (c) => {
  const ip = clientIp(c);
  if (loginLimiter.hit(ip)) {
    return c.json({ detail: 'Too many login attempts. Try again later.' }, 429);
  }
  let body: { username?: string; password?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ detail: 'Invalid request body.' }, 400);
  }

  const { username, password } = body;
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return c.json({ detail: 'Username and password are required.' }, 400);
  }

  const [found] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.username, username))
    .limit(1);

  const user = await checkCredentials(found, password);
  if (!user) {
    return c.json({ detail: 'Invalid admin credentials.' }, 401);
  }
  loginLimiter.reset(ip);

  await issueAdminCookie(c, user);
  return c.json({ detail: 'Admin login successful.', username: user.username, is_staff: true });
});

admin.post('/logout/', async (c) => {
  clearAdminCookie(c);
  return c.json({ detail: 'Logged out successfully.' });
});

admin.get('/status/', async (c) => {
  const claims = await getAdminClaims(c);
  if (!claims) {
    return c.json({ detail: 'Authentication required.' }, 401);
  }
  return c.json({ is_authenticated: true, username: claims.username, is_staff: true });
});

export default admin;
