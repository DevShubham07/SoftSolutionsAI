import nodemailer, { type Transporter } from "nodemailer";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  messageId: string;
  previewUrl: string | null;
}

function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || "";
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_PASS || "";
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE.toLowerCase() === "true"
      : port === 465;
  const from =
    process.env.SMTP_FROM?.trim() ||
    (user ? `SoftSolutionsAI <${user}>` : "SoftSolutionsAI <no-reply@softsolutions.ai>");

  return { host, port, user, pass, secure, from };
}

export function isSmtpConfigured(): boolean {
  const cfg = smtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

let cachedTransporter: Transporter | null = null;
let cachedKey = "";

function getTransporter(): { transporter: Transporter; from: string } {
  const cfg = smtpConfig();
  if (!cfg.host || !cfg.user || !cfg.pass) {
    throw new Error("SMTP is not configured (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS).");
  }
  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.pass}`;
  if (!cachedTransporter || cachedKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
    });
    cachedKey = key;
  }
  return { transporter: cachedTransporter, from: cfg.from };
}

export async function verifySmtpConnection(): Promise<void> {
  const { transporter } = getTransporter();
  await transporter.verify();
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const { transporter, from } = getTransporter();
  const info = await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
  const preview = nodemailer.getTestMessageUrl(info);
  const previewUrl = typeof preview === "string" ? preview : null;
  if (previewUrl) {
    console.info("[mailer] Ethereal preview URL:", previewUrl);
  }
  return { messageId: info.messageId, previewUrl };
}
