import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  findUserByTelegramLinkCode,
  unlinkTelegramChat,
  updateUserFields,
} from "@/lib/client-storage";
import { sendTelegram } from "@/lib/notify";

/**
 * Telegram calls this for every message sent to the bot. Register it once with:
 *   https://api.telegram.org/bot<TOKEN>/setWebhook?url=<APP_URL>/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
 */

interface TelegramUpdate {
  message?: {
    chat?: { id?: number; type?: string };
    from?: { username?: string; first_name?: string };
    text?: string;
  };
}

function secretMatches(received: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const chatId = update.message?.chat?.id;
  const text = update.message?.text?.trim() || "";
  if (!chatId || update.message?.chat?.type !== "private") {
    return NextResponse.json({ ok: true });
  }
  const chat = String(chatId);

  try {
    const [command, arg] = text.split(/\s+/, 2);

    if (command === "/start" && arg) {
      const user = await findUserByTelegramLinkCode(arg);
      if (!user) {
        await sendTelegram(
          chat,
          "This link has expired or was already used. Open <b>Notifications</b> on your board and press <b>Connect Telegram</b> again."
        );
        return NextResponse.json({ ok: true });
      }
      // One chat belongs to one account.
      await unlinkTelegramChat(chat);
      await updateUserFields(
        user.id,
        {
          telegramChatId: chat,
          telegramUsername: update.message?.from?.username || update.message?.from?.first_name || null,
          notifications: { email: user.notifications?.email ?? true, telegram: true },
        },
        ["telegramLinkCode", "telegramLinkExpires"]
      );
      await sendTelegram(
        chat,
        `Connected to <b>SoftSolutionsAI</b> as ${user.name}.\nYou'll get a message here when an issue is assigned to you, someone comments or replies, or an issue you follow changes status.\n\nSend /stop to disconnect.`
      );
      return NextResponse.json({ ok: true });
    }

    if (command === "/stop") {
      const removed = await unlinkTelegramChat(chat);
      await sendTelegram(
        chat,
        removed > 0
          ? "Disconnected. You won't get board notifications here any more."
          : "This chat isn't connected to a board account."
      );
      return NextResponse.json({ ok: true });
    }

    await sendTelegram(
      chat,
      "Hi! I send notifications from your SoftSolutionsAI board.\nTo connect, open <b>Notifications</b> on the board and press <b>Connect Telegram</b>.\n\n/stop – disconnect this chat"
    );
  } catch (err) {
    console.error("Telegram webhook error:", err);
  }
  // Always 200 so Telegram doesn't keep retrying the same update.
  return NextResponse.json({ ok: true });
}
