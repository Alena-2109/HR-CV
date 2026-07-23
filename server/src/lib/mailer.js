import nodemailer from "nodemailer";

// Sends email via SMTP if configured; otherwise falls back to logging the link to the
// server console (and returning it) so email confirmation is testable without an SMTP server.
let transporter = null;
if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

export async function sendConfirmationEmail(to, link) {
  const subject = "Confirm your CV Management account";
  const text = `Welcome! Confirm your email by opening: ${link}`;
  if (transporter) {
    await transporter.sendMail({ from: process.env.SMTP_FROM || "no-reply@cv.local", to, subject, text });
    return { sent: true };
  }
  console.log(`[mailer] (no SMTP) confirmation link for ${to}: ${link}`);
  // In dev we return the link so the client can show it directly.
  return { sent: false, link: process.env.NODE_ENV === "production" ? undefined : link };
}
