import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  COOKIE_NAME,
  SESSION_TTL_SEC,
  hashPassword,
  signSession,
} from "@/lib/client-auth";
import {
  BoardData,
  LISTS,
  StoredUser,
  readJson,
  updateJsonWithRetry,
  writeJson,
} from "@/lib/client-storage";

function slugifyBoardId(text: string): string {
  return (
    String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || `client-${crypto.randomBytes(3).toString("hex")}`
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      company?: string;
      email?: string;
      password?: string;
    };
    const name = String(body.name || "").trim();
    const company = String(body.company || name).trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Name, email, and password are required" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }

    const { data: existingDoc } = await readJson<{ users: StoredUser[] }>("users.json");
    const existingUsers = existingDoc?.users || [];
    if (existingUsers.some((u) => u.email.toLowerCase() === email)) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    let boardId = slugifyBoardId(company);
    const takenBoardIds = new Set(existingUsers.map((u) => u.boardId).filter(Boolean));
    if (takenBoardIds.has(boardId)) {
      boardId = `${boardId}-${crypto.randomBytes(2).toString("hex")}`;
    }

    const { salt, passwordHash } = hashPassword(password);
    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(4).toString("hex")}`,
      email,
      name,
      role: "client",
      boardId,
      salt,
      passwordHash,
      active: true,
      createdAt: now,
    };

    await updateJsonWithRetry<{ users: StoredUser[] }>(
      "users.json",
      (doc) => {
        const current = doc && Array.isArray(doc.users) ? doc : { users: [] };
        if (current.users.some((u) => u.email.toLowerCase() === email)) {
          const err = new Error("Duplicate email") as Error & { status?: number };
          err.status = 409;
          throw err;
        }
        return { users: [...current.users, newUser] };
      },
      `feat(auth): register client ${email}`
    );

    const initialBoard: BoardData = {
      boardId,
      clientName: company || name,
      updatedAt: now,
      lists: [...LISTS],
      cards: [
        {
          id: `card_${Date.now()}`,
          list: "To do",
          position: 0,
          title: "Welcome to your SoftSolutionsAI project board",
          description:
            "Use this board to track progress, add new feature requests in To do, and leave comments on any card.",
          dueDate: null,
          archived: false,
          createdBy: "SoftSolutionsAI",
          createdAt: now,
          updatedAt: now,
          comments: [],
          history: [
            {
              id: `hist_${Date.now()}`,
              actorId: newUser.id,
              actorName: name,
              actorRole: "client",
              action: "created",
              details: 'Initialized board with welcome card in "To do"',
              timestamp: now,
            },
          ],
        },
      ],
    };

    await writeJson(
      `boards/${boardId}.json`,
      initialBoard,
      null,
      `feat(${boardId}): initialize client board for ${company || name}`
    );

    const token = signSession(newUser);
    const res = NextResponse.json(
      {
        user: {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
          boardId: newUser.boardId,
        },
      },
      { status: 201 }
    );
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SEC,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (err: unknown) {
    if ((err as { status?: number })?.status === 409) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
