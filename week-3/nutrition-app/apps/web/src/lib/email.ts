/**
 * Email delivery for verification codes.
 *
 * Real transport: when SMTP_URL is set, sends via nodemailer (the URL is a
 * connection string, e.g. smtps://user:pass@smtp.host:465). The From address
 * comes from EMAIL_FROM, falling back to a sensible default.
 *
 * DEV transport (always runs as a fallback): logs the code + a verify link to
 * the server console so the flow is fully testable without an SMTP provider,
 * and is also the fallback if a real send fails. The signup API returns the
 * code to the client in non-production so the UI can display it.
 */

import nodemailer from "nodemailer";

/** The most recent verification code sent, exposed for dev/testing only. */
let lastCode: { email: string; code: string } | null = null;

export function devLastCode(): { email: string; code: string } | null {
  return lastCode;
}

const PRODUCT_NAME = "NutriTrack";
const DEFAULT_FROM = "NutriTrack <no-reply@nutritrack.app>";

export async function sendVerificationEmail(
  email: string,
  code: string
): Promise<void> {
  // Always record the latest code for dev/testing visibility.
  lastCode = { email, code };

  // Real transport: only when an SMTP connection URL is configured.
  if (process.env.SMTP_URL) {
    try {
      // A connection URL string is a valid argument to createTransport.
      const transport = nodemailer.createTransport(process.env.SMTP_URL);
      const from = process.env.EMAIL_FROM || DEFAULT_FROM;

      const text = `Your ${PRODUCT_NAME} verification code is ${code}.\n\nEnter this 6-digit code to verify your email. If you didn't request this, you can ignore this message.`;
      const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1f2937">
  <h1 style="font-size:20px;margin:0 0 16px">${PRODUCT_NAME}</h1>
  <p style="font-size:15px;line-height:1.5;margin:0 0 16px">Use the code below to verify your email address:</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:0 0 16px;color:#059669">${code}</p>
  <p style="font-size:13px;line-height:1.5;color:#6b7280;margin:0">If you didn't request this, you can safely ignore this email.</p>
</div>`;

      await transport.sendMail({
        from,
        to: email,
        subject: "Verify your email",
        text,
        html,
      });

      // Sent successfully — no need for the dev console fallback.
      return;
    } catch (err) {
      // Never throw: signup must not break if SMTP is misconfigured. Fall
      // through to the dev console transport below.
      // eslint-disable-next-line no-console
      console.error(
        `[email] Failed to send verification email to ${email} via SMTP_URL; falling back to dev log.`,
        err
      );
    }
  }

  // DEV transport (also the fallback when a real send fails).
  const link = `/?verify=${encodeURIComponent(email)}`;
  // eslint-disable-next-line no-console
  console.log(
    `\n[email] Verification code for ${email}: ${code}\n[email] Verify link: ${link}\n`
  );
}

/**
 * Send an arbitrary HTML email (used for reminder digests). Mirrors the
 * verification-email transport: sends via nodemailer when SMTP_URL is set,
 * otherwise (or on failure) logs to the server console for dev visibility.
 */
export async function sendDigestEmail(
  to: string,
  subject: string,
  html: string
): Promise<void> {
  if (process.env.SMTP_URL) {
    try {
      const transport = nodemailer.createTransport(process.env.SMTP_URL);
      const from = process.env.EMAIL_FROM || DEFAULT_FROM;
      await transport.sendMail({ from, to, subject, html });
      return;
    } catch (err) {
      // Never throw: a digest send must not break the request. Fall through.
      // eslint-disable-next-line no-console
      console.error(
        `[email] Failed to send digest to ${to} via SMTP_URL; falling back to dev log.`,
        err
      );
    }
  }

  // DEV transport (also the fallback when a real send fails).
  // eslint-disable-next-line no-console
  console.log(`\n[email] Digest for ${to}: ${subject}\n`);
}
