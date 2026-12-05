import { Hono } from 'hono';

import { db } from '../db/client.js';
import { contactSubmissions } from '../db/schema.js';
import { sendContactNotification } from '../lib/mailer.js';
import { clientIp, createRateLimiter } from '../lib/rateLimit.js';
import { containsHtml, sanitizeText } from '../lib/sanitize.js';

/**
 * Contact form endpoint. Ports the DRF ContactView + ContactSerializer +
 * ContactService: validation, HTML rejection/sanitization, persistence, and a
 * best-effort email notification. Rate limited to 5/hour/IP (matching the old
 * AnonRateThrottle 'contact' scope).
 */
const contact = new Hono();

const limiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });

type ContactInput = { name?: unknown; email?: unknown; message?: unknown };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(body: ContactInput): { errors: Record<string, string[]> } | { value: { name: string; email: string; message: string } } {
  const errors: Record<string, string[]> = {};

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (name.length < 2 || name.length > 100) {
    errors.name = ['Name must be between 2 and 100 characters.'];
  } else if (containsHtml(name)) {
    errors.name = ['Name contains invalid characters. HTML is not allowed.'];
  }

  if (!EMAIL_RE.test(email)) {
    errors.email = ['Enter a valid email address.'];
  }

  if (message.length < 10 || message.length > 5000) {
    errors.message = ['Message must be between 10 and 5000 characters.'];
  } else if (containsHtml(message)) {
    errors.message = ['Message contains invalid content. HTML is not allowed.'];
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    value: {
      name: sanitizeText(name),
      email,
      message: sanitizeText(message),
    },
  };
}

contact.post('/contact/', async (c) => {
  if (limiter.hit(clientIp(c))) {
    return c.json({ detail: 'Too many requests. Please wait a moment.' }, 429);
  }

  let body: ContactInput;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: { detail: ['Invalid JSON body.'] } }, 400);
  }

  const result = validate(body);
  if ('errors' in result) {
    return c.json({ error: result.errors }, 400);
  }

  const [submission] = await db
    .insert(contactSubmissions)
    .values(result.value)
    .returning();

  // Log the id only: names and messages are personal data and stay in the DB.
  console.log(`Contact submission persisted | id=${submission.id}`);

  // Fire-and-forget: never let email latency/failure block the response.
  void sendContactNotification(submission);

  return c.json({ message: 'Message sent successfully!' }, 201);
});

export default contact;
