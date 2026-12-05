import 'dotenv/config';

/**
 * Centralized, typed environment configuration. Production refuses to start
 * without DATABASE_URL, JWT_SECRET and ADMIN_PASSWORD. The variable names
 * (EMAIL_HOST_USER etc.) are kept from the earlier Django backend so existing
 * Render settings keep working.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} is required but not set.`);
  }
  return value;
}

const isProd = process.env.NODE_ENV === 'production';

export const config = {
  isProd,
  port: Number(process.env.PORT ?? 8000),

  // Database — reuse the existing Neon Postgres connection string.
  databaseUrl: isProd
    ? required('DATABASE_URL')
    : process.env.DATABASE_URL ?? '',

  // Auth / CMS
  jwtSecret: process.env.JWT_SECRET ?? (isProd ? required('JWT_SECRET') : 'dev-insecure-jwt-secret'),
  adminUsername: process.env.ADMIN_USERNAME ?? 'admin',
  adminPassword: process.env.ADMIN_PASSWORD ?? (isProd ? required('ADMIN_PASSWORD') : 'admin'),

  // Email. Render's free tier blocks outbound SMTP (ports 25/465/587), so in
  // production notifications go through Resend's HTTPS API when
  // RESEND_API_KEY is set. Gmail SMTP remains the fallback for local runs and
  // paid hosting.
  email: {
    resendApiKey: process.env.RESEND_API_KEY ?? '',
    // Without a verified domain Resend only sends from onboarding@resend.dev,
    // and only to the address the Resend account was created with.
    from: process.env.EMAIL_FROM ?? 'Portfolio <onboarding@resend.dev>',
    host: process.env.EMAIL_HOST ?? 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT ?? 587),
    user: process.env.EMAIL_HOST_USER ?? '',
    password: process.env.EMAIL_HOST_PASSWORD ?? '',
    recipient: process.env.RECIPIENT_EMAIL ?? '',
  },

  // CORS — allowed client origins
  prodClientUrl: process.env.PROD_CLIENT_URL ?? '',

  // Vercel deploy hook (Project → Settings → Git → Deploy Hooks). When set,
  // CMS edits trigger a site rebuild so pre-rendered pages and sitemap.xml
  // pick them up. Treat the URL as a secret: anyone with it can start builds.
  deployHookUrl: process.env.VERCEL_DEPLOY_HOOK_URL ?? '',
  // Wait this long after the last edit before rebuilding, so a burst of
  // saves costs one build.
  publishDelaySeconds: Number(process.env.PUBLISH_DELAY_SECONDS ?? 120),

  // Cache TTL for the content endpoint (seconds).
  cacheTtlSeconds: Number(process.env.CACHE_TTL_SECONDS ?? 60 * 60),
} as const;

/** Which transport sends contact notifications, or null when none is set up. */
export const emailTransport: 'resend' | 'smtp' | null = !config.email.recipient
  ? null
  : config.email.resendApiKey
    ? 'resend'
    : config.email.user && config.email.password
      ? 'smtp'
      : null;

export const emailConfigured = emailTransport !== null;

/** Origins permitted by CORS. Static vercel origin + prod client + local dev. */
export function allowedOrigins(): string[] {
  const origins = new Set<string>([
    'https://adityastawde.vercel.app',
  ]);
  if (config.prodClientUrl) {
    origins.add(config.prodClientUrl.replace(/\/$/, ''));
  }
  if (!isProd) {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  return [...origins];
}
