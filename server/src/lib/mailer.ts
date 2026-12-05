import nodemailer, { type Transporter } from 'nodemailer';

import { config, emailTransport } from '../config.js';
import type { ContactSubmission } from '../db/schema.js';

/**
 * Email notification for contact submissions. Failures are logged and
 * swallowed so a broken mail setup never fails the visitor's request (the
 * message is already saved and visible in the CMS inbox).
 *
 * Transport: Resend's HTTPS API when RESEND_API_KEY is set (works on Render's
 * free tier, which blocks outbound SMTP), otherwise SMTP via nodemailer.
 */

const RESEND_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 15_000;

type Mail = { subject: string; text: string; replyTo: string };

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.port === 465,
      requireTLS: config.email.port === 587,
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
      connectionTimeout: SEND_TIMEOUT_MS,
      greetingTimeout: SEND_TIMEOUT_MS,
    });
  }
  return transporter;
}

async function sendWithResend(mail: Mail): Promise<void> {
  const res = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.email.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.email.from,
      to: [config.email.recipient],
      reply_to: mail.replyTo,
      subject: mail.subject,
      text: mail.text,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) {
    // Resend explains the problem in the body (bad key, unverified sender…).
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`Resend responded ${res.status}: ${detail}`);
  }
}

async function sendWithSmtp(mail: Mail): Promise<void> {
  await getTransporter().sendMail({
    from: config.email.user,
    to: config.email.recipient,
    replyTo: mail.replyTo,
    subject: mail.subject,
    text: mail.text,
  });
}

export async function sendContactNotification(submission: ContactSubmission): Promise<void> {
  if (!emailTransport) {
    console.warn(
      `Email notification skipped for submission id=${submission.id}: set RECIPIENT_EMAIL and RESEND_API_KEY (or SMTP credentials).`,
    );
    return;
  }

  // Keep header fields single-line no matter what the visitor typed.
  const name = submission.name.replace(/[\r\n]+/g, ' ');
  const mail: Mail = {
    subject: `New Portfolio Contact: ${name}`,
    replyTo: submission.email,
    text:
      `You have a new message from your portfolio website.\n\n` +
      `Name:    ${name}\n` +
      `Email:   ${submission.email}\n\n` +
      `Message:\n${submission.message}\n\n` +
      `---\nSent automatically from your portfolio contact form.`,
  };

  try {
    if (emailTransport === 'resend') await sendWithResend(mail);
    else await sendWithSmtp(mail);
    console.log(`Email notification dispatched via ${emailTransport} | submission_id=${submission.id}`);
  } catch (err) {
    console.error(
      `Failed to dispatch email notification via ${emailTransport} | submission_id=${submission.id}:`,
      err instanceof Error ? err.message : err,
    );
  }
}
