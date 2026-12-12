import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import {
  DEFAULT_NOTIFICATION_PREFS,
  getUserById,
  insertInAppNotifications,
  updateUserFields,
} from "@/lib/client-storage";
import { escapeHtml, isTelegramConfigured, sendTelegram, telegramBotUsername } from "@/lib/notify";

const LINK_TTL_MS = 15 * 60 * 1000;

async function loadSettings(userId: string) {
  const user = await getUserById(userId);
  if (!user) return null;
  return {
    prefs: { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notifications || {}) },
    telegram: {
      connected: Boolean(user.telegramChatId),
      username: user.telegramUsername || null,
    },
    channels: {
      telegram: isTelegramConfigured(),
    },
  };
}

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const settings = await loadSettings(session.userId);
  if (!settings) return NextResponse.json({ error: "User not found" }, { status: 404 });
  return NextResponse.json(settings);
}

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  try {
    const body = (await request.json()) as {
      action?: string;
      telegram?: boolean;
    };
    const user = await getUserById(session.userId);
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notifications || {}) };

    switch (body.action) {
      case "prefs": {
        await updateUserFields(user.id, {
          notifications: {
            telegram: typeof body.telegram === "boolean" ? body.telegram : prefs.telegram,
          },
        });
        return NextResponse.json(await loadSettings(user.id));
      }

      case "telegram_link": {
        const bot = telegramBotUsername();
        if (!isTelegramConfigured() || !bot) {
          return NextResponse.json({ error: "Telegram isn't set up on the server yet" }, { status: 400 });
        }
        const code = crypto.randomBytes(16).toString("hex");
        await updateUserFields(user.id, {
          telegramLinkCode: code,
          telegramLinkExpires: new Date(Date.now() + LINK_TTL_MS).toISOString(),
        });
        return NextResponse.json({ url: `https://t.me/${bot}?start=${code}` });
      }

      case "telegram_unlink": {
        if (user.telegramChatId) {
          await sendTelegram(user.telegramChatId, "Disconnected from SoftSolutionsAI. You won't get board notifications here any more.").catch(() => {});
        }
        await updateUserFields(user.id, {}, ["telegramChatId", "telegramUsername", "telegramLinkCode", "telegramLinkExpires"]);
        return NextResponse.json(await loadSettings(user.id));
      }

      case "test": {
        const sent: string[] = [];
        const failed: string[] = [];
        // Always drop a test entry in the bell so the in-app feed can be checked too.
        const now = new Date();
        await insertInAppNotifications([
          {
            id: crypto.randomUUID(),
            userId: user.id,
            kind: "test",
            boardId: null,
            cardId: null,
            commentId: null,
            issueKey: null,
            cardTitle: null,
            boardName: null,
            headline: "Test notification: in-app notifications are working",
            quote: null,
            actorName: null,
            createdAt: now.toISOString(),
            read: false,
            expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          },
        ]);
        sent.push("in-app");
        if (isTelegramConfigured() && prefs.telegram && user.telegramChatId) {
          try {
            await sendTelegram(user.telegramChatId, `Hi ${escapeHtml(user.name)}, Telegram notifications are working.`);
            sent.push("telegram");
          } catch (err) {
            console.error("Test Telegram message failed:", err);
            failed.push("telegram");
          }
        }
        return NextResponse.json({ sent, failed });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    console.error("Notification settings error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
