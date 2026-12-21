import "server-only";
import nodemailer from "nodemailer";
import { render } from "@react-email/render";
import type { ReactElement } from "react";

// SMTP settings come from the environment (see .env).
// Without SMTP_HOST in development, emails are not sent: their text (with the links) is printed to the terminal.
function createTransport() {
  const host = process.env.SMTP_HOST;
  if (!host) {
    if (process.env.NODE_ENV === "production")
      throw new Error("SMTP_HOST is not set");
    return null;
  }
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 587 upgrades to TLS with STARTTLS
    requireTLS: port !== 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD ?? process.env.SMTP_PASS,
    },
  });
}

let transport: ReturnType<typeof createTransport> | "console" | undefined;

// Renders a React Email template and sends it (HTML plus a plain-text version).
export async function sendEmail({
  to,
  subject,
  react,
}: {
  to: string;
  subject: string;
  react: ReactElement;
}): Promise<void> {
  transport ??= createTransport() ?? "console";
  const [html, text] = await Promise.all([
    render(react),
    render(react, { plainText: true }),
  ]);

  if (transport === "console") {
    console.log(
      `\n[email] (not sent, no SMTP_HOST) to: ${to}\n[email] subject: ${subject}\n${text}\n`,
    );
    return;
  }
  await transport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
    text,
  });
}