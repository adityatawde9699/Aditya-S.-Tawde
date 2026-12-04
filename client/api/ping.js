// api/ping.js — Vercel serverless function that wakes the Render backend.
// VITE_API_URL ends in `/api` (e.g. https://host/api); API_ORIGIN, if set, is
// the bare origin. Both are normalised to `<origin>/api/health/`.
const DEFAULT_ORIGIN = 'https://portfolio-backend-jblq.onrender.com';

export function healthUrl(env = process.env) {
  const raw = (env.API_ORIGIN || env.VITE_API_URL || DEFAULT_ORIGIN).trim();
  const origin = raw.replace(/\/+$/, '').replace(/\/api$/, '');
  return `${origin}/api/health/`;
}

export default async function handler(req, res) {
  const url = healthUrl();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(50000) });
    const backend = await response.json().catch(() => null);
    res.setHeader('Cache-Control', 'no-store');
    res.status(response.ok ? 200 : 502).json({ pinged: response.ok, status: response.status, backend });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(504).json({ pinged: false, error: err.message });
  }
}
