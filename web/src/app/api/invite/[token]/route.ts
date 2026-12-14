import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  COOKIE_NAME,
  SESSION_TTL_SEC,
  getSessionFromCookies,
  hashPassword,
  signSession,
  verifyPassword,
} from "@/lib/client-auth";
import {
  StoredUser,
  addMemberToBoard,
  createUser,
  findUserByEmail,
  getBoard,
  getInviteByToken,
  getUserById,
  markInviteUsed,
} from "@/lib/client-storage";

function validateInvite(invite: Awaited<ReturnType<typeof getInviteByToken>>) {
  if (!invite) return "Invite link not found";
  if (invite.revoked) return "This invite link has been revoked";
  if (invite.expiresAt <= new Date().toISOString()) return "This invite link has expired";
  if (invite.email && invite.usedAt) return "This invite has already been used";
  return null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const invite = await getInviteByToken(token);
    const error = validateInvite(invite);
    if (error || !invite) {
      return NextResponse.json({ error: error || "Invalid invite" }, { status: 404 });
    }

    const board = await getBoard(invite.boardId);
    if (!board || board.archived) {
      return NextResponse.json({ error: "This board no longer exists" }, { status: 404 });
    }

    const session = await getSessionFromCookies();

    return NextResponse.json({
      invite: {
        boardId: invite.boardId,
        boardName: board.clientName || invite.boardName,
        email: invite.email,
        invitedByName: invite.invitedByName,
        expiresAt: invite.expiresAt,
      },
      currentUser: session
        ? {
            id: session.userId,
            email: session.email,
            name: session.name,
            role: session.role,
          }
        : null,
    });
  } catch (err) {
    console.error("Validate invite error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const invite = await getInviteByToken(token);
    const error = validateInvite(invite);
    if (error || !invite) {
      return NextResponse.json({ error: error || "Invalid invite" }, { status: 400 });
    }

    const board = await getBoard(invite.boardId);
    if (!board || board.archived) {
      return NextResponse.json({ error: "This board no longer exists" }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      mode?: "accept" | "login" | "signup";
      name?: string;
      email?: string;
      password?: string;
    };

    const mode = body.mode || "accept";

    if (mode === "accept") {
      const session = await getSessionFromCookies();
      if (!session) {
        return NextResponse.json({ error: "Please sign in or create an account first" }, { status: 401 });
      }
      const dbUser = await getUserById(session.userId);
      if (!dbUser || dbUser.active === false) {
        return NextResponse.json({ error: "Account not found or disabled" }, { status: 403 });
      }
      if (invite.email && dbUser.email.toLowerCase() !== invite.email.toLowerCase()) {
        return NextResponse.json(
          { error: `This invite is for ${invite.email}. Sign out or sign in with that email.` },
          { status: 403 }
        );
      }
      if (dbUser.role !== "admin") {
        await addMemberToBoard(invite.boardId, dbUser, "member");
      }
      await markInviteUsed(token, dbUser.id);
      return NextResponse.json({ ok: true, boardId: invite.boardId });
    }

    const email = String(invite.email || body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ error: "Password is required" }, { status: 400 });
    }

    let userToLogin: StoredUser;

    if (mode === "login") {
      const existing = await findUserByEmail(email);
      if (!existing || !verifyPassword(password, existing.salt, existing.passwordHash)) {
        return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
      }
      if (existing.active === false) {
        return NextResponse.json({ error: "This account has been disabled" }, { status: 403 });
      }
      if (existing.role !== "admin") {
        await addMemberToBoard(invite.boardId, existing, "member");
      }
      await markInviteUsed(token, existing.id);
      userToLogin = existing;
    } else {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "Your name is required" }, { status: 400 });
      }
      if (password.length < 6) {
        return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
      }
      const existing = await findUserByEmail(email);
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists — switch to Sign in instead" },
          { status: 409 }
        );
      }

      const { salt, passwordHash } = hashPassword(password);
      const now = new Date().toISOString();
      const newUser: StoredUser = {
        id: `usr_${crypto.randomBytes(4).toString("hex")}`,
        email,
        name,
        role: "client",
        boardId: invite.boardId,
        boardIds: [invite.boardId],
        salt,
        passwordHash,
        active: true,
        createdAt: now,
      };
      await createUser(newUser);
      await addMemberToBoard(invite.boardId, newUser, "member");
      await markInviteUsed(token, newUser.id);
      userToLogin = newUser;
    }

    const sessionToken = signSession(userToLogin);
    const res = NextResponse.json({
      ok: true,
      boardId: invite.boardId,
      role: userToLogin.role,
    });
    res.cookies.set(COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_TTL_SEC,
    });
    return res;
  } catch (err) {
    console.error("Accept invite error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
