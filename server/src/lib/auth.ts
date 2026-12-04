import bcrypt from 'bcryptjs';
import type { Context, Next } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { sign, verify } from 'hono/jwt';

import { config } from '../config.js';
import { createRateLimiter } from './rateLimit.js';

/**
 * JWT-cookie auth, replacing Django's session-based admin auth.
 * The token is stored in an httpOnly cookie so the SPA / admin pages never
 * handle it directly.
 */

const COOKIE_NAME = 'admin_token';
const TOKEN_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export type AdminClaims = {
  sub: number;
  username: string;
  exp: number;
};

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// Hash of a random value, compared against when the username is unknown so a
// failed lookup takes as long as a wrong password (no username enumeration).
const DUMMY_HASH = bcrypt.hashSync(`dummy-${Math.random()}`, 10);

/** Constant-work credential check. Returns the user only when both match. */
export async function checkCredentials<U extends { passwordHash: string }>(
  user: U | undefined,
  password: string,
): Promise<U | null> {
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  return user && ok ? user : null;
}

/** Shared limiter for both login endpoints: 10 attempts / 15 min / IP. */
export const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

export async function issueAdminCookie(
  c: Context,
  user: { id: number; username: string },
): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const token = await sign({ sub: user.id, username: user.username, exp }, config.jwtSecret);
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProd,
    // The CMS is served from the backend's own origin, so the cookie never
    // needs to travel cross-site. Strict blocks CSRF from other websites.
    sameSite: 'Strict',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS,
  });
}

export function clearAdminCookie(c: Context): void {
  deleteCookie(c, COOKIE_NAME, { path: '/' });
}

export async function getAdminClaims(c: Context): Promise<AdminClaims | null> {
  const token = getCookie(c, COOKIE_NAME);
  if (!token) return null;
  try {
    return (await verify(token, config.jwtSecret, 'HS256')) as AdminClaims;
  } catch {
    return null;
  }
}

/**
 * Middleware guarding write/admin routes. On API routes returns 401 JSON;
 * on the server-rendered CMS pages it redirects to the login screen.
 */
export function requireAdmin(opts: { redirect?: boolean } = {}) {
  return async (c: Context, next: Next) => {
    const claims = await getAdminClaims(c);
    if (!claims) {
      if (opts.redirect) return c.redirect('/admin/login');
      return c.json({ detail: 'Authentication required.' }, 401);
    }
    c.set('admin', claims);
    return next();
  };
}
