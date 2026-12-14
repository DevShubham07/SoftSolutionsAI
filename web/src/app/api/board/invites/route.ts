import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import {
  addMemberToBoard,
  createBoardInvite,
  findUserByEmail,
  getBoard,
  listActiveBoardInvites,
  listBoardMembers,
  removeMemberFromBoard,
  revokeInviteById,
  revokeShareLinksForBoard,
  userCanAccessBoard,
} from "@/lib/client-storage";

function buildInviteUrl(origin: string, token: string): string {
  const base = (process.env.APP_URL || origin || "").replace(/\/+$/, "");
  return `${base}/client/invite/${token}`;
}

export async function GET(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const boardId = (searchParams.get("boardId") || session.boardId || "").trim();
    if (!boardId) {
      return NextResponse.json({ error: "boardId is required" }, { status: 400 });
    }
    if (!(await userCanAccessBoard(session, boardId))) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const [members, activeInvites] = await Promise.all([
      listBoardMembers(boardId),
      listActiveBoardInvites(boardId),
    ]);

    const origin = new URL(request.url).origin;
    const shareInvite = activeInvites.find((inv) => inv.email === null) || null;
    const emailInvites = activeInvites
      .filter((inv) => inv.email !== null)
      .map((inv) => ({
        ...inv,
        inviteUrl: buildInviteUrl(origin, inv.token),
      }));

    return NextResponse.json({
      boardId,
      members,
      invites: emailInvites,
      shareLink: shareInvite
        ? {
            id: shareInvite.id,
            token: shareInvite.token,
            expiresAt: shareInvite.expiresAt,
            inviteUrl: buildInviteUrl(origin, shareInvite.token),
          }
        : null,
    });
  } catch (err) {
    console.error("Get board invites error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      boardId?: string;
      email?: string;
    };

    const action = String(body.action || "").trim();
    const boardId = String(body.boardId || session.boardId || "").trim();
    if (!boardId) {
      return NextResponse.json({ error: "boardId is required" }, { status: 400 });
    }
    if (!(await userCanAccessBoard(session, boardId))) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const board = await getBoard(boardId);
    if (!board) {
      return NextResponse.json({ error: "Board not found" }, { status: 404 });
    }
    if (board.archived) {
      return NextResponse.json({ error: "This board is archived. Restore it before inviting people." }, { status: 409 });
    }

    const origin = new URL(request.url).origin;
    const now = new Date();

    if (action === "create_share_link" || action === "rotate_share_link") {
      await revokeShareLinksForBoard(boardId);
      const token = crypto.randomBytes(20).toString("hex");
      const invite = {
        id: `inv_${crypto.randomBytes(4).toString("hex")}`,
        token,
        boardId,
        boardName: board.clientName,
        email: null,
        invitedByUserId: session.userId,
        invitedByName: session.name,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      };
      await createBoardInvite(invite);
      return NextResponse.json({
        shareLink: {
          id: invite.id,
          token: invite.token,
          expiresAt: invite.expiresAt,
          inviteUrl: buildInviteUrl(origin, invite.token),
        },
      });
    }

    if (action === "invite_email") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
      }

      const existingUser = await findUserByEmail(email);
      if (existingUser) {
        if (existingUser.role === "admin") {
          return NextResponse.json(
            { error: "Admins already have access to all boards" },
            { status: 400 }
          );
        }
        await addMemberToBoard(boardId, existingUser, "member");
        const members = await listBoardMembers(boardId);
        return NextResponse.json({
          addedDirectly: true,
          message: `${existingUser.name} has been added to ${board.clientName}`,
          members,
        });
      }

      const token = crypto.randomBytes(20).toString("hex");
      const invite = {
        id: `inv_${crypto.randomBytes(4).toString("hex")}`,
        token,
        boardId,
        boardName: board.clientName,
        email,
        invitedByUserId: session.userId,
        invitedByName: session.name,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };
      await createBoardInvite(invite);
      const inviteUrl = buildInviteUrl(origin, token);
      const invites = (await listActiveBoardInvites(boardId))
        .filter((inv) => inv.email !== null)
        .map((inv) => ({ ...inv, inviteUrl: buildInviteUrl(origin, inv.token) }));

      return NextResponse.json({
        addedDirectly: false,
        message: `Invite created for ${email}`,
        invite: { ...invite, inviteUrl },
        inviteUrl,
        invites,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("Board invite mutation error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      boardId?: string;
      inviteId?: string;
      userId?: string;
    };

    const action = String(body.action || "").trim();
    const boardId = String(body.boardId || session.boardId || "").trim();
    if (!boardId) {
      return NextResponse.json({ error: "boardId is required" }, { status: 400 });
    }
    if (!(await userCanAccessBoard(session, boardId))) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    if (action === "revoke_invite") {
      const inviteId = String(body.inviteId || "").trim();
      if (!inviteId) {
        return NextResponse.json({ error: "inviteId is required" }, { status: 400 });
      }
      await revokeInviteById(boardId, inviteId);
      return NextResponse.json({ ok: true });
    }

    if (action === "revoke_share_link") {
      await revokeShareLinksForBoard(boardId);
      return NextResponse.json({ ok: true });
    }

    if (action === "remove_member") {
      const targetUserId = String(body.userId || "").trim();
      if (!targetUserId) {
        return NextResponse.json({ error: "userId is required" }, { status: 400 });
      }
      const members = await listBoardMembers(boardId);
      const target = members.find((m) => m.userId === targetUserId);
      if (target?.role === "owner" && session.role !== "admin") {
        return NextResponse.json({ error: "Cannot remove the board owner" }, { status: 403 });
      }
      await removeMemberFromBoard(boardId, targetUserId);
      const updatedMembers = await listBoardMembers(boardId);
      return NextResponse.json({ ok: true, members: updatedMembers });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("Board invite delete error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
