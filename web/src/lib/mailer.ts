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

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One comment can email many people at once, but providers cap the rate (Resend: 10 a second for the
 * whole account). Starting at most 5 a second leaves room for other server instances.
 */
const SEND_GAP_MS = 200;
let nextSendAt = 0;

async function waitForTurn(): Promise<void> {
  const now = Date.now();
  const at = Math.max(now, nextSendAt);
  nextSendAt = at + SEND_GAP_MS;
  if (at > now) await wait(at - now);
}

/** "Try again later" (a 4xx SMTP reply): the email was not accepted, so sending again can't duplicate it. */
function isTemporaryRefusal(err: unknown): boolean {
  const code = (err as { responseCode?: number } | null)?.responseCode ?? 0;
  return code >= 400 && code < 500;
}

const RETRY_AFTER_MS = [1000, 3000];

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const { transporter, from } = getTransporter();
  const send = async () => {
    await waitForTurn();
    return transporter.sendMail({ from, to: input.to, subject: input.subject, text: input.text, html: input.html });
  };
  let info = null;
  for (const delay of RETRY_AFTER_MS) {
    try {
      info = await send();
      break;
    } catch (err) {
      if (!isTemporaryRefusal(err)) throw err;
      await wait(delay);
    }
  }
  info ??= await send();
  const preview = nodemailer.getTestMessageUrl(info);
  const previewUrl = typeof preview === "string" ? preview : null;
  if (previewUrl) {
    console.info("[mailer] Ethereal preview URL:", previewUrl);
  }
  return { messageId: info.messageId, previewUrl };
}
