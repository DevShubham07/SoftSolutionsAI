import nodemailer, { type Transporter } from "nodemailer";
import {
  BoardCard,
  BoardData,
  CardComment,
  DEFAULT_NOTIFICATION_PREFS,
  StoredUser,
  listNotificationUsers,
} from "@/lib/client-storage";

/**
 * Board notifications over email (SMTP) and Telegram (Bot API).
 *
 * Both channels are optional: a channel with no configuration is skipped
 * silently, so the board keeps working before anything is set up.
 *
 *   Email:    SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM (SMTP_SECURE optional)
 *   Telegram: TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_WEBHOOK_SECRET
 *   Links:    APP_URL (falls back to the request origin)
 */

export interface NotifyActor {
  userId: string;
  name: string;
  role: "admin" | "client";
}

export type NotifyEvent =
  | { kind: "created" }
  | { kind: "assigned" }
  | { kind: "moved"; from: string; to: string }
  | { kind: "comment"; comment: CardComment; parentAuthorId?: string | null };

export interface NotifyInput {
  event: NotifyEvent;
  board: BoardData;
  card: BoardCard;
  actor: NotifyActor;
  origin: string;
}

// ---------------------------------------------------------------------------
// Channel configuration
// ---------------------------------------------------------------------------

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);
}

export function telegramBotUsername(): string | null {
  return process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") || null;
}

export function appUrl(origin: string): string {
  return (process.env.APP_URL || origin).replace(/\/+$/, "");
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string, text: string) {
  if (!isEmailConfigured()) return;
  await getTransporter().sendMail({ from: process.env.EMAIL_FROM, to, subject, html, text });
}

export async function sendTelegram(
  chatId: string,
  html: string,
  button?: { text: string; url: string }
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  // Telegram rejects inline buttons that point at http:// or localhost URLs.
  const useButton = button && /^https:\/\//.test(button.url) && !/localhost|127\.0\.0\.1/.test(button.url);
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: useButton || !button ? html : `${html}\n\n${escapeHtml(button.url)}`,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(useButton
        ? { reply_markup: { inline_keyboard: [[{ text: button.text, url: button.url }]] } }
        : {}),
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Telegram sendMessage failed (${res.status}): ${detail.slice(0, 200)}`);
  }
}

// ---------------------------------------------------------------------------
// Message content
// ---------------------------------------------------------------------------

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncate(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function issueKey(board: BoardData, cardId: string): string {
  const prefix =
    board.boardId
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 4)
      .toUpperCase() || "TASK";
  const idx = board.cards.findIndex((c) => c.id === cardId);
  return idx === -1 ? prefix : `${prefix}-${idx + 1}`;
}

function issueUrl(input: NotifyInput, forAdmin: boolean): string {
  const params = new URLSearchParams({ boardId: input.board.boardId, cardId: input.card.id });
  if (input.event.kind === "comment") params.set("commentId", input.event.comment.id);
  const path = forAdmin ? "/client/admin" : "/client/board";
  return `${appUrl(input.origin)}${path}?${params.toString()}`;
}

interface Rendered {
  subject: string;
  headline: string;
  quote: string | null;
}

function render(input: NotifyInput, recipient: StoredUser): Rendered {
  const { event, card, actor, board } = input;
  const key = issueKey(board, card.id);
  const title = truncate(card.title, 90);
  switch (event.kind) {
    case "created":
      return {
        subject: `[${key}] New issue: ${title}`,
        headline: `${actor.name} created a new issue${card.assignee?.userId === recipient.id ? " and assigned it to you" : ""}`,
        quote: card.description ? truncate(card.description, 400) : null,
      };
    case "assigned":
      return {
        subject: `[${key}] Assigned to you: ${title}`,
        headline: `${actor.name} assigned an issue to you`,
        quote: null,
      };
    case "moved":
      return {
        subject: `[${key}] ${event.to}: ${title}`,
        headline: `${actor.name} moved an issue from ${event.from} to ${event.to}`,
        quote: null,
      };
    case "comment": {
      const isReplyToYou = event.parentAuthorId === recipient.id;
      return {
        subject: `[${key}] ${isReplyToYou ? "New reply" : "New comment"}: ${title}`,
        headline: isReplyToYou
          ? `${actor.name} replied to your comment`
          : `${actor.name} ${event.comment.parentId ? "replied in a thread" : "commented"}`,
        quote: truncate(event.comment.body, 600),
      };
    }
  }
}

function emailHtml(input: NotifyInput, r: Rendered, url: string): string {
  const { card, board } = input;
  const key = issueKey(board, card.id);
  const meta = [card.list, card.priority ? `${card.priority} priority` : null, card.dueDate ? `Due ${card.dueDate}` : null]
    .filter(Boolean)
    .map((m) => escapeHtml(String(m)))
    .join(" &middot; ");
  return `<!doctype html><html><body style="margin:0;background:#F7F8F9;font-family:-apple-system,Segoe UI,Inter,Arial,sans-serif;color:#172B4D">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #DCDFE4;border-radius:8px">
<tr><td style="padding:20px 24px 0;font-size:13px;color:#626F86">${escapeHtml(board.clientName)} &middot; SoftSolutionsAI</td></tr>
<tr><td style="padding:8px 24px 0;font-size:15px">${escapeHtml(r.headline)}</td></tr>
<tr><td style="padding:16px 24px 0">
  <div style="font-size:12px;font-weight:600;color:#0C66E4">${escapeHtml(key)}</div>
  <div style="font-size:18px;font-weight:600;margin-top:2px">${escapeHtml(card.title)}</div>
  <div style="font-size:13px;color:#626F86;margin-top:4px">${meta}</div>
</td></tr>
${r.quote ? `<tr><td style="padding:16px 24px 0"><div style="border-left:3px solid #DCDFE4;padding:8px 12px;font-size:14px;line-height:1.5;color:#44546F;white-space:pre-wrap">${escapeHtml(r.quote)}</div></td></tr>` : ""}
<tr><td style="padding:20px 24px 24px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#0C66E4;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:9px 16px;border-radius:4px">Open issue</a></td></tr>
</table>
<div style="max-width:560px;font-size:12px;color:#8590A2;padding:12px 4px">You can turn these emails off under Notifications in the board.</div>
</td></tr></table></body></html>`;
}

function emailText(input: NotifyInput, r: Rendered, url: string): string {
  const key = issueKey(input.board, input.card.id);
  return [r.headline, "", `${key}: ${input.card.title}`, r.quote ? `\n"${r.quote}"\n` : "", `Open issue: ${url}`].join("\n");
}

function telegramHtml(input: NotifyInput, r: Rendered): string {
  const key = issueKey(input.board, input.card.id);
  const lines = [
    `<b>${escapeHtml(r.headline)}</b>`,
    `${escapeHtml(key)} · ${escapeHtml(input.card.title)}`,
    `<i>${escapeHtml(input.board.clientName)} · ${escapeHtml(input.card.list)}</i>`,
  ];
  if (r.quote) lines.push("", `<blockquote>${escapeHtml(r.quote)}</blockquote>`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Recipients
// ---------------------------------------------------------------------------

function creatorId(card: BoardCard): string | null {
  return card.history?.find((h) => h.action === "created")?.actorId || null;
}

function recipientIds(input: NotifyInput): { ids: Set<string>; includeAdmins: boolean } {
  const { event, card, actor } = input;
  const ids = new Set<string>();
  const add = (id?: string | null) => id && ids.add(id);
  // Requests coming from a client should reach the team even if nobody is on the issue yet.
  const clientActor = actor.role === "client";

  switch (event.kind) {
    case "created":
      add(card.assignee?.userId);
      return { ids, includeAdmins: clientActor };
    case "assigned":
      add(card.assignee?.userId);
      return { ids, includeAdmins: false };
    case "moved":
      add(card.assignee?.userId);
      add(creatorId(card));
      return { ids, includeAdmins: false };
    case "comment":
      add(card.assignee?.userId);
      add(creatorId(card));
      add(event.parentAuthorId);
      for (const c of card.comments || []) add(c.authorId);
      return { ids, includeAdmins: clientActor && !card.assignee };
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/** Sends the event to everyone who should hear about it. Never throws. */
export async function notifyBoardEvent(input: NotifyInput): Promise<void> {
  if (!isEmailConfigured() && !isTelegramConfigured()) return;
  try {
    const { ids, includeAdmins } = recipientIds(input);
    ids.delete(input.actor.userId);
    if (ids.size === 0 && !includeAdmins) return;

    const users = (await listNotificationUsers([...ids], includeAdmins)).filter(
      (u) =>
        u.id !== input.actor.userId &&
        // Clients only ever hear about their own board.
        (u.role === "admin" || u.boardId === input.board.boardId)
    );

    const jobs: Promise<unknown>[] = [];
    for (const user of users) {
      const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notifications || {}) };
      const rendered = render(input, user);
      const url = issueUrl(input, user.role === "admin");
      if (prefs.email && isEmailConfigured() && user.email) {
        jobs.push(sendEmail(user.email, rendered.subject, emailHtml(input, rendered, url), emailText(input, rendered, url)));
      }
      if (prefs.telegram && isTelegramConfigured() && user.telegramChatId) {
        jobs.push(sendTelegram(user.telegramChatId, telegramHtml(input, rendered), { text: "Open issue", url }));
      }
    }

    const results = await Promise.allSettled(jobs);
    for (const r of results) {
      if (r.status === "rejected") console.error("Notification delivery failed:", r.reason);
    }
  } catch (err) {
    console.error("Notification error:", err);
  }
}
