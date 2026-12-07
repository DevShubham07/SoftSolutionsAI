import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import {
  BoardCard,
  BoardData,
  BoardList,
  CardHistory,
  LISTS,
  updateJsonWithRetry,
} from "@/lib/client-storage";

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}

async function handleCardMutation(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      boardId?: string;
      cardId?: string;
      title?: string;
      description?: string;
      dueDate?: string | null;
      list?: BoardList;
      archived?: boolean;
      body?: string;
    };
    const action = String(body.action || "").trim();
    const targetBoardId =
      session.role === "admin" && body.boardId ? String(body.boardId).trim() : session.boardId;

    if (!targetBoardId) {
      return NextResponse.json({ error: "Target boardId is required" }, { status: 400 });
    }

    if (session.role !== "admin") {
      if (action !== "create" && action !== "comment") {
        return NextResponse.json(
          { error: "Only team admins can edit, move, or archive cards" },
          { status: 403 }
        );
      }
      if (action === "create" && body.list && body.list !== "To do") {
        return NextResponse.json(
          { error: 'Clients can only add requests to "To do"' },
          { status: 403 }
        );
      }
    }

    const now = new Date().toISOString();
    let resultCard: BoardCard | null = null;

    if (action === "create") {
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      const dueDate = body.dueDate ? String(body.dueDate).trim() : null;
      const list: BoardList =
        session.role === "admin" && body.list && LISTS.includes(body.list) ? body.list : "To do";

      if (!title) {
        return NextResponse.json({ error: "Card title is required" }, { status: 400 });
      }

      await updateJsonWithRetry<BoardData>(
        `boards/${targetBoardId}.json`,
        (board) => {
          if (!board) {
            const err = new Error("Board not found") as Error & { status?: number };
            err.status = 404;
            throw err;
          }
          const cardsInList = board.cards.filter((c) => c.list === list && !c.archived);
          const newCard: BoardCard = {
            id: makeId("card"),
            list,
            position: cardsInList.length,
            title,
            description,
            dueDate,
            archived: false,
            createdBy: session.name,
            createdAt: now,
            updatedAt: now,
            comments: [],
            history: [
              {
                id: makeId("hist"),
                actorId: session.userId,
                actorName: session.name,
                actorRole: session.role,
                action: "created",
                details: `Created card in "${list}"`,
                timestamp: now,
              },
            ],
          };
          resultCard = newCard;
          return { ...board, updatedAt: now, cards: [...board.cards, newCard] };
        },
        `feat(${targetBoardId}): create card "${title.slice(0, 40)}" by ${session.name}`
      );

      return NextResponse.json({ card: resultCard }, { status: 201 });
    }

    if (action === "comment") {
      const cardId = String(body.cardId || "").trim();
      const commentBody = String(body.body || "").trim();
      if (!cardId || !commentBody) {
        return NextResponse.json({ error: "cardId and comment body are required" }, { status: 400 });
      }

      await updateJsonWithRetry<BoardData>(
        `boards/${targetBoardId}.json`,
        (board) => {
          if (!board) {
            const err = new Error("Board not found") as Error & { status?: number };
            err.status = 404;
            throw err;
          }
          const idx = board.cards.findIndex((c) => c.id === cardId);
          if (idx === -1) {
            const err = new Error("Card not found") as Error & { status?: number };
            err.status = 404;
            throw err;
          }
          const card = board.cards[idx];
          const updatedCard: BoardCard = {
            ...card,
            updatedAt: now,
            comments: [
              ...(card.comments || []),
              {
                id: makeId("cmt"),
                authorId: session.userId,
                authorName: session.name,
                authorRole: session.role,
                body: commentBody,
                createdAt: now,
              },
            ],
            history: [
              ...(card.history || []),
              {
                id: makeId("hist"),
                actorId: session.userId,
                actorName: session.name,
                actorRole: session.role,
                action: "commented",
                details: "Added a comment",
                timestamp: now,
              },
            ],
          };
          resultCard = updatedCard;
          const nextCards = [...board.cards];
          nextCards[idx] = updatedCard;
          return { ...board, updatedAt: now, cards: nextCards };
        },
        `feat(${targetBoardId}): comment on ${cardId} by ${session.name}`
      );

      return NextResponse.json({ card: resultCard });
    }

    if (action === "update" || action === "move" || action === "archive") {
      const cardId = String(body.cardId || "").trim();
      if (!cardId) {
        return NextResponse.json({ error: "cardId is required" }, { status: 400 });
      }

      await updateJsonWithRetry<BoardData>(
        `boards/${targetBoardId}.json`,
        (board) => {
          if (!board) {
            const err = new Error("Board not found") as Error & { status?: number };
            err.status = 404;
            throw err;
          }
          const idx = board.cards.findIndex((c) => c.id === cardId);
          if (idx === -1) {
            const err = new Error("Card not found") as Error & { status?: number };
            err.status = 404;
            throw err;
          }

          const card = board.cards[idx];
          const historyEntries: CardHistory[] = [];
          const updates: Partial<BoardCard> = {};

          if (typeof body.title === "string" && body.title.trim() && body.title.trim() !== card.title) {
            updates.title = body.title.trim();
            historyEntries.push({
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "edited",
              details: `Updated title to "${updates.title}"`,
              timestamp: now,
            });
          }

          if (typeof body.description === "string" && body.description.trim() !== card.description) {
            updates.description = body.description.trim();
            historyEntries.push({
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "edited",
              details: "Updated description",
              timestamp: now,
            });
          }

          if (body.dueDate !== undefined) {
            const nextDue = body.dueDate ? String(body.dueDate).trim() : null;
            if (nextDue !== card.dueDate) {
              updates.dueDate = nextDue;
              historyEntries.push({
                id: makeId("hist"),
                actorId: session.userId,
                actorName: session.name,
                actorRole: session.role,
                action: "edited",
                details: nextDue ? `Set due date to ${nextDue}` : "Cleared due date",
                timestamp: now,
              });
            }
          }

          if (body.list && LISTS.includes(body.list) && body.list !== card.list) {
            updates.list = body.list;
            historyEntries.push({
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "moved",
              details: `Moved from "${card.list}" to "${body.list}"`,
              timestamp: now,
            });
          }

          if (typeof body.archived === "boolean" && body.archived !== Boolean(card.archived)) {
            updates.archived = body.archived;
            historyEntries.push({
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: body.archived ? "archived" : "restored",
              details: body.archived ? "Archived card" : "Restored card from archive",
              timestamp: now,
            });
          }

          if (historyEntries.length === 0) {
            resultCard = card;
            return board;
          }

          const updatedCard: BoardCard = {
            ...card,
            ...updates,
            updatedAt: now,
            history: [...(card.history || []), ...historyEntries],
          };
          resultCard = updatedCard;
          const nextCards = [...board.cards];
          nextCards[idx] = updatedCard;
          return { ...board, updatedAt: now, cards: nextCards };
        },
        `feat(${targetBoardId}): ${action} ${cardId} by ${session.name}`
      );

      return NextResponse.json({ card: resultCard });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    if ((err as { status?: number })?.status === 404) {
      return NextResponse.json({ error: (err as Error).message }, { status: 404 });
    }
    console.error("Card mutation error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return handleCardMutation(request);
}

export async function PATCH(request: Request) {
  return handleCardMutation(request);
}
