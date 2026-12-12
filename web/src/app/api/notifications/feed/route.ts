import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import {
  deleteInAppNotifications,
  listInAppNotifications,
  markInAppNotificationsRead,
} from "@/lib/client-storage";

/** The signed-in user's in-app notifications (newest first) and unread count. Polled by the bell. */
export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  try {
    const feed = await listInAppNotifications(session.userId);
    return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Notification feed error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Updates the feed:
 *   `{ ids: string[] }` / `{ all: true }`  mark as read
 *   `{ dismiss: string[] }`                 delete those notifications
 *   `{ clearRead: true }`                   delete every read notification
 */
export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  try {
    const body = (await request.json().catch(() => ({}))) as {
      ids?: unknown;
      all?: unknown;
      dismiss?: unknown;
      clearRead?: unknown;
    };
    const toIds = (v: unknown) =>
      Array.isArray(v) ? v.filter((id): id is string => typeof id === "string").slice(0, 200) : [];
    if (body.clearRead === true) {
      await deleteInAppNotifications(session.userId, "read");
      return NextResponse.json(await listInAppNotifications(session.userId));
    }
    const dismiss = toIds(body.dismiss);
    if (dismiss.length > 0) {
      await deleteInAppNotifications(session.userId, dismiss);
      return NextResponse.json(await listInAppNotifications(session.userId));
    }
    const ids =
      body.all === true
        ? null
        : Array.isArray(body.ids)
          ? body.ids.filter((id): id is string => typeof id === "string").slice(0, 200)
          : [];
    if (ids === null || ids.length > 0) await markInAppNotificationsRead(session.userId, ids);
    return NextResponse.json(await listInAppNotifications(session.userId));
  } catch (err) {
    console.error("Notification feed update error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
