import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { isStaff } from "@/lib/roles";
import {
  DEFAULT_LISTS,
  boardsStamp,
  createBoard,
  deleteArchivedBoard,
  getBoard,
  isBoardIdTaken,
  listAssignableUsers,
  listUserBoards,
  listUserBoardsFull,
  setBoardArchived,
  updateBoardWithRetry,
  userCanAccessBoard,
} from "@/lib/client-storage";

function makeHistId() {
  return `hist_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}

export async function GET(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const requested = searchParams.get("boardId")?.trim();
    const isAdmin = session.role === "admin";

    // This runs on every page load and after every save, so ask the database for everything at once.
    // For clients and team members the full boards already hold the list of boards and the open one.
    const [adminBoards, fullBoards, requestedBoard, requestedUsers] = await Promise.all([
      isAdmin ? listUserBoards(session) : null,
      isAdmin ? [] : listUserBoardsFull(session),
      isAdmin && requested ? getBoard(requested) : null,
      requested ? listAssignableUsers(requested) : null,
    ]);
    const availableBoards = adminBoards ?? fullBoards.map((b) => ({ boardId: b.boardId, clientName: b.clientName }));

    const targetBoardId = requested || availableBoards[0]?.boardId || null;

    if (!targetBoardId) {
      return NextResponse.json({
        user: {
          id: session.userId,
          email: session.email,
          name: session.name,
          role: session.role,
          boardId: null,
        },
        availableBoards: [],
        allBoards: [],
        assignableUsers: [],
        board: null,
      });
    }

    // Someone's own full boards are exactly the ones they may open; anything else gets the full check.
    const ownBoard = fullBoards.find((b) => b.boardId === targetBoardId);
    if (!ownBoard && !(await userCanAccessBoard(session, targetBoardId))) {
      return NextResponse.json({ error: "You do not have access to this board" }, { status: 403 });
    }

    const [board, assignableUsers] = await Promise.all([
      ownBoard ?? requestedBoard ?? getBoard(targetBoardId),
      requestedUsers ?? listAssignableUsers(targetBoardId),
    ]);

    if (!board) {
      return NextResponse.json({ error: "Board not found" }, { status: 404 });
    }

    const boardsWithCounts =
      session.role !== "admin" && fullBoards.length > 0
        ? fullBoards.map((b) => ({
            boardId: b.boardId,
            clientName: b.clientName,
            totalCards: (b.cards || []).filter((c) => !c.archived).length,
          }))
        : availableBoards;

    return NextResponse.json({
      user: {
        id: session.userId,
        email: session.email,
        name: session.name,
        role: session.role,
        boardId: session.boardId,
      },
      // Compared with /api/board/changes to notice what other people change.
      stamp: boardsStamp(isAdmin ? [board] : fullBoards),
      availableBoards: boardsWithCounts,
      allBoards:
        session.role !== "admin"
          ? fullBoards.map((b) => ({
              boardId: b.boardId,
              clientName: b.clientName,
              lists: Array.isArray(b.lists) && b.lists.length > 0 ? b.lists : [...DEFAULT_LISTS],
              cards: Array.isArray(b.cards) ? b.cards : [],
            }))
          : undefined,
      assignableUsers,
      board: {
        boardId: board.boardId,
        clientName: board.clientName,
        updatedAt: board.updatedAt,
        lists: Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS],
        cards: Array.isArray(board.cards) ? board.cards : [],
      },
    });
  } catch (err) {
    console.error("Board fetch error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Only administrators can create new boards" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { clientName?: string };
    const clientName = String(body.clientName || "").trim();
    if (!clientName || clientName.length > 60) {
      return NextResponse.json(
        { error: "Board / client name must be 1-60 characters" },
        { status: 400 }
      );
    }

    let boardId =
      clientName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) || `board-${crypto.randomBytes(3).toString("hex")}`;

    if (await isBoardIdTaken(boardId)) {
      boardId = `${boardId}-${crypto.randomBytes(2).toString("hex")}`;
    }

    const now = new Date().toISOString();
    const newBoard = {
      boardId,
      clientName,
      updatedAt: now,
      lists: [...DEFAULT_LISTS],
      members: [],
      cards: [],
    };
    await createBoard(newBoard);

    return NextResponse.json({ board: newBoard }, { status: 201 });
  } catch (err) {
    console.error("Create board error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      boardId?: string;
      name?: string;
      oldName?: string;
      newName?: string;
      lists?: string[];
      confirmName?: string;
    };

    const action = String(body.action || "").trim();
    const targetBoardId = body.boardId ? String(body.boardId).trim() : session.boardId;

    if (!targetBoardId) {
      return NextResponse.json({ error: "Target boardId is required" }, { status: 400 });
    }

    if (!(await userCanAccessBoard(session, targetBoardId))) {
      return NextResponse.json({ error: "You do not have access to this board" }, { status: 403 });
    }

    const now = new Date().toISOString();

    if (action === "archive_board" || action === "restore_board" || action === "delete_board") {
      if (session.role !== "admin") {
        return NextResponse.json({ error: "Only administrators can archive or delete boards" }, { status: 403 });
      }
      if (action === "delete_board") {
        const board = await getBoard(targetBoardId);
        if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });
        // Typed-name confirmation is checked on the server too, so a stray request can't wipe a board.
        if (String(body.confirmName || "").trim() !== board.clientName.trim()) {
          return NextResponse.json({ error: "Type the board name exactly to confirm" }, { status: 400 });
        }
        const result = await deleteArchivedBoard(targetBoardId);
        return NextResponse.json({ ok: true, deletedBoardId: targetBoardId, deletedCards: result.cards });
      }
      const saved = await setBoardArchived(targetBoardId, action === "archive_board", session.name);
      return NextResponse.json({ ok: true, boardId: saved.boardId, archived: Boolean(saved.archived) });
    }

    if (action === "rename_board") {
      // Admins and team members (on boards they can open, checked above); clients can't rename.
      if (!isStaff(session.role)) {
        return NextResponse.json({ error: "Only the team can rename boards" }, { status: 403 });
      }
      const name = String(body.name || "").replace(/\s+/g, " ").trim();
      if (!name || name.length > 60) {
        return NextResponse.json({ error: "Board name must be 1-60 characters" }, { status: 400 });
      }
      // Only the display name changes; the boardId (used in links and issue keys) stays the same.
      const updated = await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        return { ...board, clientName: name, updatedAt: now };
      });
      return NextResponse.json({ ok: true, boardId: updated.boardId, clientName: updated.clientName });
    }

    if (action === "add_list") {
      const name = String(body.name || "").trim();
      if (!name || name.length > 40) {
        return NextResponse.json({ error: "List name must be 1-40 characters" }, { status: 400 });
      }

      const updated = await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const currentLists =
          Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
        if (currentLists.some((l) => l.toLowerCase() === name.toLowerCase())) {
          const err = new Error("A list with this name already exists") as Error & { status?: number };
          err.status = 409;
          throw err;
        }
        return {
          ...board,
          updatedAt: now,
          lists: [...currentLists, name],
        };
      });

      return NextResponse.json({ lists: updated.lists });
    }

    if (action === "rename_list") {
      const oldName = String(body.oldName || "").trim();
      const newName = String(body.newName || "").trim();
      if (!oldName || !newName || newName.length > 40) {
        return NextResponse.json({ error: "Valid oldName and newName are required" }, { status: 400 });
      }

      const updated = await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const currentLists =
          Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
        const idx = currentLists.indexOf(oldName);
        if (idx === -1) {
          const err = new Error("Source list not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        if (oldName !== newName && currentLists.some((l) => l.toLowerCase() === newName.toLowerCase())) {
          const err = new Error("A list with this name already exists") as Error & { status?: number };
          err.status = 409;
          throw err;
        }
        const nextLists = [...currentLists];
        nextLists[idx] = newName;
        const nextCards = board.cards.map((c) =>
          c.list === oldName
            ? {
              ...c,
              list: newName,
              updatedAt: now,
              history: [
                ...(c.history || []),
                {
                  id: makeHistId(),
                  actorId: session.userId,
                  actorName: session.name,
                  actorRole: session.role,
                  action: "moved",
                  details: `List renamed from "${oldName}" to "${newName}"`,
                  timestamp: now,
                },
              ],
            }
            : c
        );
        return {
          ...board,
          updatedAt: now,
          lists: nextLists,
          cards: nextCards,
        };
      });

      return NextResponse.json({ lists: updated.lists });
    }

    if (action === "delete_list") {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "List name is required" }, { status: 400 });
      }
      if ((DEFAULT_LISTS as readonly string[]).includes(name)) {
        return NextResponse.json({ error: "Default lists cannot be deleted" }, { status: 400 });
      }

      const updated = await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const currentLists =
          Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
        if (!currentLists.includes(name)) {
          const err = new Error("List not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const nextLists = currentLists.filter((l) => l !== name);
        const fallbackList = nextLists[0] || "To do";
        let fallbackPos = board.cards.filter((c) => c.list === fallbackList && !c.archived).length;

        const nextCards = board.cards.map((c) =>
          c.list === name
            ? {
              ...c,
              list: fallbackList,
              position: c.archived ? c.position : fallbackPos++,
              updatedAt: now,
              history: [
                ...(c.history || []),
                {
                  id: makeHistId(),
                  actorId: session.userId,
                  actorName: session.name,
                  actorRole: session.role,
                  action: "moved",
                  details: `Moved from deleted list "${name}" to "${fallbackList}"`,
                  timestamp: now,
                },
              ],
            }
            : c
        );

        return {
          ...board,
          updatedAt: now,
          lists: nextLists,
          cards: nextCards,
        };
      });

      return NextResponse.json({ lists: updated.lists });
    }

    if (action === "reorder_lists") {
      const incoming = Array.isArray(body.lists) ? body.lists.map((l) => String(l).trim()) : [];
      if (incoming.length === 0) {
        return NextResponse.json({ error: "lists array is required" }, { status: 400 });
      }

      const updated = await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const currentLists =
          Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
        const sameSet =
          incoming.length === currentLists.length &&
          currentLists.every((l) => incoming.includes(l));
        if (!sameSet) {
          const err = new Error("Reordered lists must match existing board lists") as Error & {
            status?: number;
          };
          err.status = 400;
          throw err;
        }
        return {
          ...board,
          updatedAt: now,
          lists: incoming,
        };
      });

      return NextResponse.json({ lists: updated.lists });
    }

    return NextResponse.json({ error: "Unknown board action" }, { status: 400 });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 400 || status === 404 || status === 409) {
      return NextResponse.json({ error: (err as Error).message }, { status });
    }
    console.error("Board update error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
