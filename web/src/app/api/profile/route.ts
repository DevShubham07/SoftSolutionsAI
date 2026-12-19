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
  findUserByEmail,
  getUserById,
  listUserBoards,
  updateUserFields,
  type StoredUser,
} from "@/lib/client-storage";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function serializeProfile(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    telegramConnected: Boolean(user.telegramChatId),
    telegramUsername: user.telegramUsername || null,
  };
}

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const user = await getUserById(session.userId);
  if (!user || user.active === false) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  const boards = await listUserBoards({
    userId: user.id,
    role: user.role,
    boardId: user.boardId,
  });
  return NextResponse.json({
    profile: { ...serializeProfile(user), boards },
  });
}

export async function PATCH(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const user = await getUserById(session.userId);
    if (!user || user.active === false) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = (await request.json()) as {
      name?: string;
      email?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const name = String(body.name ?? user.name).trim();
    const email = String(body.email ?? user.email).trim().toLowerCase();

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Name must be between 2 and 80 characters" },
        { status: 400 }
      );
    }

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }

    if (email !== user.email.toLowerCase()) {
      const existing = await findUserByEmail(email);
      if (existing && existing.id !== user.id) {
        return NextResponse.json(
          { error: "Another account is already using this email" },
          { status: 409 }
        );
      }
    }

    const updates: Partial<StoredUser> = { name, email };

    if (body.newPassword !== undefined && body.newPassword !== "") {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword);
      if (!currentPassword) {
        return NextResponse.json(
          { error: "Enter your current password to set a new one" },
          { status: 400 }
        );
      }
      if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters" },
          { status: 400 }
        );
      }
      const hashed = hashPassword(newPassword);
      updates.salt = hashed.salt;
      updates.passwordHash = hashed.passwordHash;
    }

    await updateUserFields(user.id, updates);
    const updatedUser: StoredUser = { ...user, ...updates };

    const res = NextResponse.json({
      ok: true,
      profile: serializeProfile(updatedUser),
    });

    const token = signSession({
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role,
      boardId: updatedUser.boardId,
    });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SEC,
      secure: process.env.NODE_ENV === "production",
    });

    return res;
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
