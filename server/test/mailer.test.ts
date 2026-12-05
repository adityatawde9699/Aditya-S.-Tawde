import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendMail = vi.fn(async () => ({}));
vi.mock('nodemailer', () => ({ default: { createTransport: vi.fn(() => ({ sendMail })) } }));
// dotenv must not pull real credentials from a local .env into these tests.
vi.mock('dotenv/config', () => ({}));

const submission = {
  id: 7,
  name: 'Ada\r\nBcc: victim@example.com',
  email: 'ada@example.com',
  message: 'Hello there, interesting problem!',
  createdAt: new Date(),
} as any;

const EMAIL_VARS = ['RESEND_API_KEY', 'EMAIL_FROM', 'EMAIL_HOST_USER', 'EMAIL_HOST_PASSWORD', 'RECIPIENT_EMAIL'];

async function loadMailer(env: Record<string, string>) {
  vi.resetModules();
  for (const key of EMAIL_VARS) delete process.env[key];
  Object.assign(process.env, env);
  return import('../src/lib/mailer.js');
}

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  sendMail.mockClear();
  fetchMock = vi.fn(async () => new Response('{"id":"x"}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const key of EMAIL_VARS) delete process.env[key];
});

describe('contact notification email', () => {
  it('uses the Resend HTTPS API when RESEND_API_KEY is set (no SMTP)', async () => {
    const { sendContactNotification } = await loadMailer({ RESEND_API_KEY: 're_test', RECIPIENT_EMAIL: 'owner@example.com' });
    await sendContactNotification(submission);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.Authorization).toBe('Bearer re_test');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      from: 'Portfolio <onboarding@resend.dev>',
      to: ['owner@example.com'],
      reply_to: 'ada@example.com',
    });
    expect(body.subject).not.toMatch(/[\r\n]/);
    expect(body.text).toContain('Hello there, interesting problem!');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('logs Resend errors without throwing', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"message":"API key is invalid"}', { status: 401 }));
    const { sendContactNotification } = await loadMailer({ RESEND_API_KEY: 're_bad', RECIPIENT_EMAIL: 'owner@example.com' });
    await expect(sendContactNotification(submission)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('via resend'), expect.stringContaining('API key is invalid'));
  });

  it('falls back to SMTP when only SMTP credentials are set', async () => {
    const { sendContactNotification } = await loadMailer({
      EMAIL_HOST_USER: 'me@gmail.com', EMAIL_HOST_PASSWORD: 'app-password', RECIPIENT_EMAIL: 'owner@example.com',
    });
    await sendContactNotification(submission);
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'owner@example.com', replyTo: 'ada@example.com' }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips with a warning when no recipient or transport is configured', async () => {
    const { sendContactNotification } = await loadMailer({ RESEND_API_KEY: 're_test' });
    await sendContactNotification(submission);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('RESEND_API_KEY'));
  });
});
