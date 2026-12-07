import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { BoardData, LISTS, StoredUser, readJson } from "@/lib/client-storage";

export async function GET(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    let targetBoardId = session.boardId;
    const availableBoards: { boardId: string; clientName: string }[] = [];

    if (session.role === "admin") {
      const { data: usersDoc } = await readJson<{ users: StoredUser[] }>("users.json");
      const users = usersDoc?.users || [];
      const seen = new Set<string>();
      for (const u of users) {
        if (u.role === "client" && u.boardId && !seen.has(u.boardId)) {
          seen.add(u.boardId);
          availableBoards.push({ boardId: u.boardId, clientName: u.name });
        }
      }
      const { searchParams } = new URL(request.url);
      const requested = searchParams.get("boardId");
      if (requested) {
        targetBoardId = requested;
      } else if (!targetBoardId && availableBoards.length > 0) {
        targetBoardId = availableBoards[0].boardId;
      }
    }

    if (!targetBoardId) {
      return NextResponse.json({ error: "No board assigned to this account" }, { status: 404 });
    }

    const { data: board } = await readJson<BoardData>(`boards/${targetBoardId}.json`);
    if (!board) {
      return NextResponse.json({ error: "Board not found" }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: session.userId,
        email: session.email,
        name: session.name,
        role: session.role,
        boardId: session.boardId,
      },
      availableBoards,
      board: {
        boardId: board.boardId,
        clientName: board.clientName,
        updatedAt: board.updatedAt,
        lists: board.lists || [...LISTS],
        cards: Array.isArray(board.cards) ? board.cards : [],
      },
    });
  } catch (err) {
    console.error("Board fetch error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
