import crypto from "crypto";
import {
  BoardCard,
  BoardData,
  CardComment,
  DEFAULT_NOTIFICATION_PREFS,
  InAppNotification,
  StoredUser,
  insertInAppNotifications,
  listNotificationUsers,
  userCanAccessBoard,
} from "@/lib/client-storage";
import { isSmtpConfigured, sendEmail } from "@/lib/mailer";
import { isStaff } from "@/lib/roles";

/**
 * Board notifications: always stored in the in-app feed (the bell), and also
 * sent over Telegram (Bot API) to users who connected it.
 *
 * Telegram is optional: with no configuration it is skipped silently.
 *
 *   Telegram: TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_WEBHOOK_SECRET
 *   Links:    APP_URL (falls back to the request origin)
 */

/** How long in-app notifications are kept before Mongo's TTL index removes them. */
const IN_APP_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export interface NotifyActor {
  userId: string;
  name: string;
  role: "admin" | "member" | "client";
}

export type NotifyEvent =
  | { kind: "created" }
  | { kind: "assigned" }
  | { kind: "moved"; from: string; to: string }
  | { kind: "comment"; comment: CardComment; parentAuthorId?: string | null; mentionedUserIds?: string[] };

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

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);
}

export function telegramBotUsername(): string | null {
  return process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") || null;
}

export function appUrl(origin: string): string {
  return (process.env.APP_URL || origin).replace(/\/+$/, "");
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
  headline: string;
  quote: string | null;
}

function render(input: NotifyInput, recipient: StoredUser): Rendered {
  const { event, card, actor } = input;
  switch (event.kind) {
    case "created":
      return {
        headline: `${actor.name} created a new issue${card.assignee?.userId === recipient.id ? " and assigned it to you" : ""}`,
        quote: card.description ? truncate(card.description, 400) : null,
      };
    case "assigned":
      return {
        headline: `${actor.name} assigned an issue to you`,
        quote: null,
      };
    case "moved":
      return {
        headline: `${actor.name} moved an issue from ${event.from} to ${event.to}`,
        quote: null,
      };
    case "comment": {
      const isReplyToYou = event.parentAuthorId === recipient.id;
      const isMentioned = event.mentionedUserIds?.includes(recipient.id);
      return {
        headline: isReplyToYou
          ? `${actor.name} replied to your comment`
          : isMentioned
            ? `${actor.name} mentioned you`
            : `${actor.name} ${event.comment.parentId ? "replied in a thread" : "commented"}`,
        quote: truncate(event.comment.body, 600),
      };
    }
  }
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

function emailSubject(input: NotifyInput, r: Rendered): string {
  const key = issueKey(input.board, input.card.id);
  return `[${key}] ${r.headline} — ${truncate(input.card.title, 70)}`;
}

function emailText(input: NotifyInput, r: Rendered, url: string): string {
  const key = issueKey(input.board, input.card.id);
  const parts = [
    r.headline,
    `${key} · ${input.card.title}`,
    `Board: ${input.board.clientName} · Status: ${input.card.list}`,
  ];
  if (r.quote) parts.push("", `"${r.quote}"`);
  parts.push("", `Open issue: ${url}`);
  return parts.join("\n");
}

function emailHtml(input: NotifyInput, r: Rendered, url: string): string {
  return emailLayout(r, {
    url,
    button: "Open issue",
    label: issueKey(input.board, input.card.id),
    title: input.card.title,
    context: `${input.board.clientName} · ${input.card.list}`,
  });
}

function emailLayout(
  r: Rendered,
  about: { url: string; button: string; label: string; title: string; context: string }
): string {
  const quoteBlock = r.quote
    ? `<blockquote style="margin:14px 0;padding:10px 14px;border-left:3px solid #E4E4E7;background:#FAFAFA;color:#3F3F46;font-size:13px;line-height:1.5;border-radius:0 8px 8px 0;">${escapeHtml(r.quote).replace(/\n/g, "<br/>")}</blockquote>`
    : "";
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F4F4F5;padding:24px;">
      <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:12px;padding:24px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#71717A;text-transform:uppercase;letter-spacing:0.05em;">SoftSolutionsAI</p>
        <h2 style="margin:0 0 8px;font-size:17px;font-weight:600;color:#09090B;">${escapeHtml(r.headline)}</h2>
        <p style="margin:0 0 4px;font-size:14px;font-weight:500;color:#18181B;">
          <span style="font-family:monospace;color:#71717A;">${escapeHtml(about.label)}</span> &middot; ${escapeHtml(about.title)}
        </p>
        <p style="margin:0;font-size:12px;color:#71717A;">${escapeHtml(about.context)}</p>
        ${quoteBlock}
        <div style="margin-top:20px;">
          <a href="${escapeHtml(about.url)}" style="display:inline-block;background:#18181B;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:10px 16px;border-radius:8px;">${escapeHtml(about.button)}</a>
        </div>
      </div>
    </div>
  `.trim();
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
      for (const id of event.mentionedUserIds || []) add(id);
      for (const c of card.comments || []) add(c.authorId);
      return { ids, includeAdmins: clientActor && !card.assignee };
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/** Sends the event to everyone who should hear about it. Never throws. */
export async function notifyBoardEvent(input: NotifyInput): Promise<void> {
  try {
    const { ids, includeAdmins } = recipientIds(input);
    ids.delete(input.actor.userId);
    if (ids.size === 0 && !includeAdmins) return;

    const users = (await listNotificationUsers([...ids], includeAdmins, input.board.boardId)).filter(
      (u) =>
        u.id !== input.actor.userId &&
        // Clients and team members only ever hear about boards they're on.
        (u.role === "admin" ||
          u.boardId === input.board.boardId ||
          (u.boardIds || []).includes(input.board.boardId))
    );

    if (users.length === 0) return;

    const now = new Date();
    const key = issueKey(input.board, input.card.id);
    const inApp: InAppNotification[] = [];
    const jobs: Promise<unknown>[] = [];
    for (const user of users) {
      const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notifications || {}) };
      const rendered = render(input, user);
      const url = issueUrl(input, user.role === "admin");
      inApp.push({
        id: crypto.randomUUID(),
        userId: user.id,
        kind: input.event.kind,
        boardId: input.board.boardId,
        cardId: input.card.id,
        commentId: input.event.kind === "comment" ? input.event.comment.id : null,
        issueKey: key,
        cardTitle: truncate(input.card.title, 140),
        boardName: input.board.clientName,
        headline: rendered.headline,
        quote: rendered.quote ? truncate(rendered.quote, 240) : null,
        actorName: input.actor.name,
        createdAt: now.toISOString(),
        read: false,
        expiresAt: new Date(now.getTime() + IN_APP_TTL_MS),
      });
      if (prefs.telegram && isTelegramConfigured() && user.telegramChatId) {
        jobs.push(sendTelegram(user.telegramChatId, telegramHtml(input, rendered), { text: "Open issue", url }));
      }
      if (prefs.email !== false && isSmtpConfigured() && user.email) {
        jobs.push(
          sendEmail({
            to: user.email,
            subject: emailSubject(input, rendered),
            text: emailText(input, rendered, url),
            html: emailHtml(input, rendered, url),
          })
        );
      }
    }

    jobs.push(insertInAppNotifications(inApp));

    const results = await Promise.allSettled(jobs);
    for (const r of results) {
      if (r.status === "rejected") console.error("Notification delivery failed:", r.reason);
    }
  } catch (err) {
    console.error("Notification error:", err);
  }
}

/** Tells team members they were mentioned in a docs page or in a comment on one. Never throws. */
export async function notifyDocMentions(input: {
  page: { pageId: string; title: string };
  space: { name: string; boardId?: string | null };
  actor: { id: string; name: string };
  userIds: string[];
  /** The comment, when that is where the mention is. */
  comment?: string;
  origin: string;
}): Promise<void> {
  try {
    const { page, space, actor, comment } = input;
    const ids = input.userIds.filter((id) => id !== actor.id);
    if (ids.length === 0) return;
    // Docs are for the team, whatever ids the text holds.
    const staff = (await listNotificationUsers(ids, false)).filter((u) => isStaff(u.role));
    // And some spaces are only for the people on one board.
    const { boardId } = space;
    const allowed = await Promise.all(
      staff.map((u) => !boardId || userCanAccessBoard({ userId: u.id, role: u.role, boardId: u.boardId }, boardId))
    );
    const users = staff.filter((_, i) => allowed[i]);
    if (users.length === 0) return;

    const now = new Date();
    const url = `${appUrl(input.origin)}/client/docs?page=${encodeURIComponent(page.pageId)}`;
    const rendered: Rendered = {
      headline: `${actor.name} mentioned you in ${comment ? "a comment on a docs page" : "a docs page"}`,
      quote: comment ? truncate(comment, 600) : null,
    };
    const html = [
      `<b>${escapeHtml(rendered.headline)}</b>`,
      escapeHtml(page.title),
      ...(rendered.quote ? ["", `<blockquote>${escapeHtml(rendered.quote)}</blockquote>`] : []),
    ].join("\n");
    const jobs: Promise<unknown>[] = [];
    for (const user of users) {
      const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notifications || {}) };
      if (prefs.telegram && isTelegramConfigured() && user.telegramChatId) {
        jobs.push(sendTelegram(user.telegramChatId, html, { text: "Open page", url }));
      }
      if (prefs.email !== false && isSmtpConfigured() && user.email) {
        jobs.push(
          sendEmail({
            to: user.email,
            subject: `[Docs] ${rendered.headline} — ${truncate(page.title, 70)}`,
            text: [rendered.headline, page.title, ...(rendered.quote ? ["", `"${rendered.quote}"`] : []), "", `Open page: ${url}`].join("\n"),
            html: emailLayout(rendered, { url, button: "Open page", label: "Docs", title: page.title, context: space.name }),
          })
        );
      }
    }
    jobs.push(
      insertInAppNotifications(
        users.map((user) => ({
          id: crypto.randomUUID(),
          userId: user.id,
          kind: "doc" as const,
          pageId: page.pageId,
          boardId: null,
          cardId: null,
          commentId: null,
          issueKey: null,
          cardTitle: truncate(page.title, 140),
          boardName: `Docs · ${space.name}`,
          headline: rendered.headline,
          quote: rendered.quote ? truncate(rendered.quote, 240) : null,
          actorName: actor.name,
          createdAt: now.toISOString(),
          read: false,
          expiresAt: new Date(now.getTime() + IN_APP_TTL_MS),
        }))
      )
    );
    for (const r of await Promise.allSettled(jobs)) {
      if (r.status === "rejected") console.error("Notification delivery failed:", r.reason);
    }
  } catch (err) {
    console.error("Docs notification error:", err);
  }
}
