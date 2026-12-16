import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies, hashPassword } from "@/lib/client-auth";
import { type UserRole, isUserRole } from "@/lib/roles";
import {
  StoredUser,
  addMemberToBoard,
  createUser,
  deleteUserAccount,
  findUserByEmail,
  getUserById,
  listAllUsersForAdmin,
  setUserBoardAccess,
  updateUserFields,
} from "@/lib/client-storage";

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: "admin" | "member" | "client";
      boardIds?: string[];
    };

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    // Team members and clients both see only the boards listed in boardIds; admins see everything.
    const role: UserRole = isUserRole(body.role) ? body.role : "client";
    const boardIds = Array.isArray(body.boardIds)
      ? Array.from(new Set(body.boardIds.map((b) => String(b).trim()).filter(Boolean)))
      : [];

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Name, email, and password are required" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const { salt, passwordHash } = hashPassword(password);
    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(4).toString("hex")}`,
      email,
      name,
      role,
      boardId: role === "admin" ? null : boardIds[0] ?? null,
      boardIds: role === "admin" ? [] : boardIds,
      salt,
      passwordHash,
      active: true,
      createdAt: now,
    };

    await createUser(newUser);
    if (role !== "admin") {
      for (const boardId of boardIds) {
        await addMemberToBoard(boardId, { id: newUser.id, email: newUser.email, name: newUser.name }, "member");
      }
    }

    const users = await listAllUsersForAdmin();
    return NextResponse.json({ ok: true, userId: newUser.id, users }, { status: 201 });
  } catch (err) {
    console.error("Admin create user error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      userId?: string;
      name?: string;
      role?: "admin" | "member" | "client";
      active?: boolean;
      password?: string;
      boardIds?: string[];
    };

    const userId = String(body.userId || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const existing = await getUserById(userId);
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const setFields: Partial<StoredUser> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      setFields.name = body.name.trim();
    }
    if (isUserRole(body.role)) {
      if (userId === session.userId && body.role !== "admin") {
        return NextResponse.json({ error: "You cannot remove your own admin role" }, { status: 400 });
      }
      setFields.role = body.role;
    }
    if (typeof body.active === "boolean") {
      if (userId === session.userId && body.active === false) {
        return NextResponse.json({ error: "You cannot disable your own admin account" }, { status: 400 });
      }
      setFields.active = body.active;
    }
    if (typeof body.password === "string" && body.password.length > 0) {
      if (body.password.length < 6) {
        return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
      }
      const { salt, passwordHash } = hashPassword(body.password);
      setFields.salt = salt;
      setFields.passwordHash = passwordHash;
    }

    if (Object.keys(setFields).length > 0) {
      await updateUserFields(userId, setFields);
    }

    const finalRole = setFields.role || existing.role;
    if (finalRole === "admin") {
      if (Array.isArray(body.boardIds) || existing.role !== "admin") {
        await setUserBoardAccess(userId, []);
      }
    } else if (Array.isArray(body.boardIds)) {
      const cleanIds = Array.from(new Set(body.boardIds.map((b) => String(b).trim()).filter(Boolean)));
      await setUserBoardAccess(userId, cleanIds);
    }

    const users = await listAllUsersForAdmin();
    return NextResponse.json({ ok: true, users });
  } catch (err) {
    console.error("Admin update user error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { userId?: string; confirmEmail?: string };
    const userId = String(body.userId || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }
    if (userId === session.userId) {
      return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
    }

    const existing = await getUserById(userId);
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    // Typed confirmation is checked here too, so a stray request can't remove someone.
    if (String(body.confirmEmail || "").trim().toLowerCase() !== existing.email.toLowerCase()) {
      return NextResponse.json({ error: "Type the user's email exactly to confirm" }, { status: 400 });
    }
    if (existing.role === "admin") {
      const all = await listAllUsersForAdmin();
      const otherActiveAdmins = all.filter((u) => u.role === "admin" && u.active !== false && u.id !== userId);
      if (otherActiveAdmins.length === 0) {
        return NextResponse.json({ error: "You cannot delete the last active admin" }, { status: 400 });
      }
    }

    const result = await deleteUserAccount(userId, { userId: session.userId, name: session.name });
    const users = await listAllUsersForAdmin();
    return NextResponse.json({ ok: true, deletedUserId: userId, unassignedCards: result.unassignedCards, users });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 404 || status === 409) {
      return NextResponse.json({ error: (err as Error).message }, { status });
    }
    console.error("Admin delete user error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
