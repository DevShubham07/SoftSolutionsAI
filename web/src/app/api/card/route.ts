import crypto from "crypto";
import { after, NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { isStaff } from "@/lib/roles";
import {
  BoardCard,
  BoardData,
  CardAssignee,
  CardHistory,
  CardWorklog,
  DEFAULT_LISTS,
  getBoard,
  isDoneListName,
  listAssignableUsers,
  updateBoardWithRetry,
  userCanAccessBoard,
} from "@/lib/client-storage";
import { notifyBoardEvent, type NotifyEvent } from "@/lib/notify";

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}

function getBoardLists(board: { lists?: string[] }): string[] {
  return Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
}

function isClientCreatedCard(card: BoardCard): boolean {
  if (card.createdByRole) return card.createdByRole === "client";
  return card.history?.[0]?.actorRole === "client";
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
      dueLabel?: string | null;
      priority?: "Low" | "Medium" | "High" | "Urgent";
      labels?: string[];
      assigneeId?: string | null;
      clientEditable?: boolean;
      list?: string;
      position?: number;
      sourceList?: string;
      targetList?: string;
      toBoardId?: string;
      archived?: boolean;
      body?: string;
      parentId?: string | null;
      timeSpentMinutes?: number;
      workDate?: string;
      note?: string;
    };

    const action = String(body.action || "").trim();
    const targetBoardId = body.boardId ? String(body.boardId).trim() : session.boardId;

    if (!targetBoardId) {
      return NextResponse.json({ error: "Target boardId is required" }, { status: 400 });
    }

    if (!(await userCanAccessBoard(session, targetBoardId))) {
      return NextResponse.json({ error: "You do not have access to this board" }, { status: 403 });
    }

    // Clients can create, comment, move, bulk_move, assign, log work, and set due labels on their own board.
    // Archiving cards remains admin-only so old discussions are never hidden by mistake.
    if (!isStaff(session.role) && action === "archive") {
      return NextResponse.json({ error: "Only the team can archive cards" }, { status: 403 });
    }

    const now = new Date().toISOString();
    let resultCard: BoardCard | null = null;
    const origin = new URL(request.url).origin;
    const actor = { userId: session.userId, name: session.name, role: session.role };
    // Sends notifications once the response is on its way, so the board never waits on them.
    const notifyAfter = (savedBoard: BoardData, card: BoardCard | null, events: NotifyEvent[]) => {
      if (!card || events.length === 0) return;
      after(async () => {
        for (const event of events) {
          await notifyBoardEvent({ event, board: savedBoard, card, actor, origin });
        }
      });
    };

    if (action === "create") {
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      const dueDate = body.dueDate ? String(body.dueDate).trim() : null;
      const dueLabel = body.dueLabel ? String(body.dueLabel).trim().slice(0, 40) : null;
      const priority = body.priority || "Medium";

      if (!title) {
        return NextResponse.json({ error: "Card title is required" }, { status: 400 });
      }

      let assignee: CardAssignee | null = null;
      if (body.assigneeId) {
        const users = await listAssignableUsers(targetBoardId);
        const found = users.find((u) => u.id === body.assigneeId);
        if (found) {
          assignee = { userId: found.id, name: found.name, role: found.role };
        }
      }

      const savedBoard = await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const lists = getBoardLists(board);
        const requestedList = body.list ? String(body.list).trim() : "";
        const list = requestedList && lists.includes(requestedList) ? requestedList : lists[0];
        const cardsInList = board.cards.filter((c) => c.list === list && !c.archived);

        const clientEditable =
          isStaff(session.role) && typeof body.clientEditable === "boolean"
            ? body.clientEditable
            : true;

        const newCard: BoardCard = {
          id: makeId("card"),
          list,
          position: cardsInList.length,
          title,
          description,
          dueDate,
          dueLabel,
          priority,
          labels: Array.isArray(body.labels) ? body.labels.filter(Boolean).slice(0, 6) : [],
          assignee,
          clientEditable,
          archived: false,
          doneAt: isDoneListName(list) ? now : null,
          createdBy: session.name,
          createdById: session.userId,
          createdByRole: session.role,
          createdAt: now,
          updatedAt: now,
          comments: [],
          worklogs: [],
          history: [
            {
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "created",
              details: `Created card in "${list}"${assignee ? ` (assigned to ${assignee.name})` : ""}`,
              timestamp: now,
            },
          ],
        };
        resultCard = newCard;
        return { ...board, updatedAt: now, cards: [...board.cards, newCard] };
      });

      notifyAfter(savedBoard, resultCard, [{ kind: "created" }]);
      return NextResponse.json({ card: resultCard }, { status: 201 });
    }

    if (action === "comment") {
      const cardId = String(body.cardId || "").trim();
      const commentBody = String(body.body || "").trim();
      const requestedParentId = body.parentId ? String(body.parentId).trim() : "";
      if (!cardId || !commentBody) {
        return NextResponse.json({ error: "cardId and comment body are required" }, { status: 400 });
      }

      let commentEvent: NotifyEvent | null = null;
      const savedBoard = await updateBoardWithRetry(targetBoardId, (board) => {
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
        // Replies are one level deep: replying to a reply joins the same thread.
        let parent = requestedParentId
          ? (card.comments || []).find((c) => c.id === requestedParentId)
          : undefined;
        if (requestedParentId && !parent) {
          const err = new Error("The comment you replied to no longer exists") as Error & {
            status?: number;
          };
          err.status = 404;
          throw err;
        }
        if (parent?.parentId) {
          parent = (card.comments || []).find((c) => c.id === parent?.parentId) || parent;
        }
        const newComment = {
          id: makeId("cmt"),
          authorId: session.userId,
          authorName: session.name,
          authorRole: session.role,
          body: commentBody,
          createdAt: now,
          ...(parent ? { parentId: parent.id } : {}),
        };
        // A reply notifies the author of the comment being answered, not just the thread root.
        const answered = requestedParentId
          ? (card.comments || []).find((c) => c.id === requestedParentId)
          : undefined;
        commentEvent = { kind: "comment", comment: newComment, parentAuthorId: answered?.authorId ?? null };
        const updatedCard: BoardCard = {
          ...card,
          updatedAt: now,
          comments: [...(card.comments || []), newComment],
          history: [
            ...(card.history || []),
            {
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: parent ? "replied" : "commented",
              details: parent ? `Replied to ${parent.authorName}'s comment` : "Added a comment",
              timestamp: now,
            },
          ],
        };
        resultCard = updatedCard;
        const nextCards = [...board.cards];
        nextCards[idx] = updatedCard;
        return { ...board, updatedAt: now, cards: nextCards };
      });

      notifyAfter(savedBoard, resultCard, commentEvent ? [commentEvent] : []);
      return NextResponse.json({ card: resultCard });
    }

    if (action === "worklog") {
      const cardId = String(body.cardId || "").trim();
      const minutes = Number(body.timeSpentMinutes);
      const workDate = body.workDate ? String(body.workDate).trim() : now.slice(0, 10);
      const note = String(body.note || "").trim();

      if (!cardId || !Number.isFinite(minutes) || minutes <= 0) {
        return NextResponse.json(
          { error: "cardId and positive timeSpentMinutes are required" },
          { status: 400 }
        );
      }

      await updateBoardWithRetry(targetBoardId, (board) => {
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
        const entry: CardWorklog = {
          id: makeId("wl"),
          authorId: session.userId,
          authorName: session.name,
          authorRole: session.role,
          timeSpentMinutes: Math.round(minutes),
          workDate,
          note,
          createdAt: now,
        };
        const hrs = Math.floor(entry.timeSpentMinutes / 60);
        const mins = entry.timeSpentMinutes % 60;
        const durLabel = hrs > 0 ? `${hrs}h${mins > 0 ? ` ${mins}m` : ""}` : `${mins}m`;

        const updatedCard: BoardCard = {
          ...card,
          updatedAt: now,
          worklogs: [...(card.worklogs || []), entry],
          history: [
            ...(card.history || []),
            {
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "worklog",
              details: `Logged ${durLabel}${note ? ` — ${note}` : ""}`,
              timestamp: now,
            },
          ],
        };
        resultCard = updatedCard;
        const nextCards = [...board.cards];
        nextCards[idx] = updatedCard;
        return { ...board, updatedAt: now, cards: nextCards };
      });

      return NextResponse.json({ card: resultCard });
    }

    if (action === "bulk_move") {
      const sourceList = String(body.sourceList || "").trim();
      const targetList = String(body.targetList || "").trim();
      if (!sourceList || !targetList || sourceList === targetList) {
        return NextResponse.json(
          { error: "Distinct sourceList and targetList are required" },
          { status: 400 }
        );
      }

      let movedCount = 0;
      await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const lists = getBoardLists(board);
        if (!lists.includes(sourceList) || !lists.includes(targetList)) {
          const err = new Error("Invalid sourceList or targetList") as Error & { status?: number };
          err.status = 400;
          throw err;
        }

        let targetOffset = board.cards.filter((c) => c.list === targetList && !c.archived).length;
        const nextCards = board.cards.map((c) => {
          const canClientMove = isStaff(session.role) || c.clientEditable !== false;
          if (c.list === sourceList && !c.archived && canClientMove) {
            movedCount += 1;
            const pos = targetOffset++;
            return {
              ...c,
              list: targetList,
              position: pos,
              updatedAt: now,
              history: [
                ...(c.history || []),
                {
                  id: makeId("hist"),
                  actorId: session.userId,
                  actorName: session.name,
                  actorRole: session.role,
                  action: "moved",
                  details: `Bulk moved from "${sourceList}" to "${targetList}"`,
                  timestamp: now,
                },
              ],
            };
          }
          return c;
        });

        return { ...board, updatedAt: now, cards: nextCards };
      });

      return NextResponse.json({ ok: true, movedCount });
    }

    if (action === "move_to_board") {
      // Team only: clients' boards are separate customers, so they can't carry issues between them.
      if (!isStaff(session.role)) {
        return NextResponse.json({ error: "Only the team can move issues between boards" }, { status: 403 });
      }
      const cardId = String(body.cardId || "").trim();
      const toBoardId = String(body.toBoardId || "").trim();
      if (!cardId || !toBoardId) {
        return NextResponse.json({ error: "cardId and toBoardId are required" }, { status: 400 });
      }
      if (toBoardId === targetBoardId) {
        return NextResponse.json({ error: "The issue is already on that board" }, { status: 400 });
      }
      if (!(await userCanAccessBoard(session, toBoardId))) {
        return NextResponse.json({ error: "You do not have access to the destination board" }, { status: 403 });
      }

      const [source, destination] = await Promise.all([getBoard(targetBoardId), getBoard(toBoardId)]);
      if (!source || !destination) {
        return NextResponse.json({ error: "Board not found" }, { status: 404 });
      }
      const original = source.cards.find((c) => c.id === cardId);
      if (!original) {
        return NextResponse.json({ error: "Card not found" }, { status: 404 });
      }

      // Keep the assignee only if they can work on the destination board.
      const destinationPeople = await listAssignableUsers(toBoardId);
      const keepAssignee =
        original.assignee && destinationPeople.some((u) => u.id === original.assignee!.userId)
          ? original.assignee
          : null;

      let movedCard: BoardCard | null = null;
      const savedDestination = await updateBoardWithRetry(toBoardId, (board) => {
        if (!board) {
          const err = new Error("Destination board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        if (board.cards.some((c) => c.id === cardId)) {
          const err = new Error("The issue is already on that board") as Error & { status?: number };
          err.status = 409;
          throw err;
        }
        const lists = getBoardLists(board);
        const requested = String(body.targetList || "").trim();
        const list = lists.includes(requested)
          ? requested
          : lists.includes(original.list)
            ? original.list
            : lists[0];
        const details =
          `Moved from board "${source.clientName}" to "${board.clientName}"` +
          (list !== original.list ? ` (list "${original.list}" → "${list}")` : "") +
          (original.assignee && !keepAssignee ? `; unassigned ${original.assignee.name}, who isn't on this board` : "");
        movedCard = {
          ...original,
          list,
          position: board.cards.filter((c) => c.list === list && !c.archived).length,
          assignee: keepAssignee,
          updatedAt: now,
          history: [
            ...(original.history || []),
            {
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "moved",
              details,
              timestamp: now,
            },
          ],
        };
        return { ...board, updatedAt: now, cards: [...board.cards, movedCard] };
      });

      // Then take it off the source board. If that fails, undo the copy so the issue never exists twice.
      try {
        await updateBoardWithRetry(targetBoardId, (board) => {
          if (!board || !board.cards.some((c) => c.id === cardId)) {
            const err = new Error("The issue was changed or removed meanwhile. Try again.") as Error & {
              status?: number;
            };
            err.status = 409;
            throw err;
          }
          return { ...board, updatedAt: now, cards: board.cards.filter((c) => c.id !== cardId) };
        });
      } catch (err) {
        await updateBoardWithRetry(
          toBoardId,
          (board) => (board ? { ...board, cards: board.cards.filter((c) => c.id !== cardId) } : board!),
          { allowArchived: true }
        ).catch((undoErr) => console.error("Undo of cross-board move failed:", undoErr));
        throw err;
      }

      return NextResponse.json({
        ok: true,
        fromBoardId: targetBoardId,
        toBoardId: savedDestination.boardId,
        card: movedCard,
      });
    }

    if (action === "delete") {
      const cardId = String(body.cardId || "").trim();
      if (!cardId) {
        return NextResponse.json({ error: "cardId is required" }, { status: 400 });
      }

      await updateBoardWithRetry(targetBoardId, (board) => {
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const card = board.cards.find((c) => c.id === cardId);
        if (!card) {
          const err = new Error("Card not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        if (!isStaff(session.role) && !isClientCreatedCard(card)) {
          const err = new Error(
            "Clients can only delete tasks created by a client"
          ) as Error & { status?: number };
          err.status = 403;
          throw err;
        }

        const nextCards = board.cards.filter((c) => c.id !== cardId);
        return { ...board, updatedAt: now, cards: nextCards };
      });

      return NextResponse.json({ ok: true, deletedCardId: cardId });
    }

    if (action === "move" || action === "update" || action === "archive" || action === "assign") {
      const cardId = String(body.cardId || "").trim();
      if (!cardId) {
        return NextResponse.json({ error: "cardId is required" }, { status: 400 });
      }

      let nextAssigneeObj: CardAssignee | null | undefined = undefined;
      if (body.assigneeId !== undefined) {
        if (!body.assigneeId) {
          nextAssigneeObj = null;
        } else {
          const users = await listAssignableUsers(targetBoardId);
          const found = users.find((u) => u.id === body.assigneeId);
          if (!found) {
            return NextResponse.json({ error: "Assignee user not found" }, { status: 404 });
          }
          nextAssigneeObj = { userId: found.id, name: found.name, role: found.role };
        }
      }

      let changeEvents: NotifyEvent[] = [];
      const savedBoard = await updateBoardWithRetry(targetBoardId, (board) => {
        changeEvents = [];
        if (!board) {
          const err = new Error("Board not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }
        const lists = getBoardLists(board);
        const idx = board.cards.findIndex((c) => c.id === cardId);
        if (idx === -1) {
          const err = new Error("Card not found") as Error & { status?: number };
          err.status = 404;
          throw err;
        }

        const card = board.cards[idx];
        if (!isStaff(session.role) && card.clientEditable === false) {
          const err = new Error(
            "This task is locked by the team and cannot be modified by clients"
          ) as Error & { status?: number };
          err.status = 403;
          throw err;
        }
        const historyEntries: CardHistory[] = [];
        const updates: Partial<BoardCard> = {};

        if (
          isStaff(session.role) &&
          typeof body.clientEditable === "boolean" &&
          body.clientEditable !== (card.clientEditable !== false)
        ) {
          updates.clientEditable = body.clientEditable;
          historyEntries.push({
            id: makeId("hist"),
            actorId: session.userId,
            actorName: session.name,
            actorRole: session.role,
            action: "edited",
            details: body.clientEditable
              ? "Allowed client to modify this task"
              : "Locked task from client modifications",
            timestamp: now,
          });
        }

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

        if (body.dueDate !== undefined || body.dueLabel !== undefined) {
          const nextDue = body.dueDate !== undefined ? (body.dueDate ? String(body.dueDate).trim() : null) : card.dueDate;
          const nextLabel =
            body.dueLabel !== undefined
              ? body.dueLabel
                ? String(body.dueLabel).trim().slice(0, 40)
                : null
              : card.dueLabel ?? null;

          if (nextDue !== card.dueDate || nextLabel !== (card.dueLabel ?? null)) {
            updates.dueDate = nextDue;
            updates.dueLabel = nextLabel;
            const labelPart = nextLabel ? ` (${nextLabel})` : "";
            historyEntries.push({
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "edited",
              details: nextDue ? `Set due date to ${nextDue}${labelPart}` : nextLabel ? `Set due label to ${nextLabel}` : "Cleared due date",
              timestamp: now,
            });
          }
        }

        if (body.priority && body.priority !== (card.priority || "Medium")) {
          updates.priority = body.priority;
          historyEntries.push({
            id: makeId("hist"),
            actorId: session.userId,
            actorName: session.name,
            actorRole: session.role,
            action: "edited",
            details: `Changed priority to ${body.priority}`,
            timestamp: now,
          });
        }

        if (nextAssigneeObj !== undefined) {
          const prevId = card.assignee?.userId || null;
          const nextId = nextAssigneeObj?.userId || null;
          if (prevId !== nextId) {
            updates.assignee = nextAssigneeObj;
            if (nextId) changeEvents.push({ kind: "assigned" });
            historyEntries.push({
              id: makeId("hist"),
              actorId: session.userId,
              actorName: session.name,
              actorRole: session.role,
              action: "assigned",
              details: nextAssigneeObj ? `Assigned to ${nextAssigneeObj.name}` : "Unassigned task",
              timestamp: now,
            });
          }
        }

        const targetList = body.list ? String(body.list).trim() : card.list;
        if (!lists.includes(targetList)) {
          const err = new Error(`Invalid list "${targetList}"`) as Error & { status?: number };
          err.status = 400;
          throw err;
        }

        const listChanged = targetList !== card.list;
        if (listChanged) {
          updates.list = targetList;
          if (isDoneListName(targetList)) {
            updates.doneAt = now;
            updates.autoArchived = false;
          } else if (isDoneListName(card.list)) {
            updates.doneAt = null;
            updates.autoArchived = false;
          }
          changeEvents.push({ kind: "moved", from: card.list, to: targetList });
          historyEntries.push({
            id: makeId("hist"),
            actorId: session.userId,
            actorName: session.name,
            actorRole: session.role,
            action: "moved",
            details: `Moved from "${card.list}" to "${targetList}"`,
            timestamp: now,
          });
        }

        if (typeof body.archived === "boolean" && body.archived !== Boolean(card.archived)) {
          updates.archived = body.archived;
          updates.autoArchived = false;
          updates.archivedAt = body.archived ? now : null;
          if (!body.archived && isDoneListName(targetList)) {
            updates.doneAt = now;
          }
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

        const requestedPos = typeof body.position === "number" ? body.position : undefined;
        if (historyEntries.length === 0 && requestedPos === undefined) {
          resultCard = card;
          return board;
        }

        const updatedCard: BoardCard = {
          ...card,
          ...updates,
          updatedAt: now,
          history: [...(card.history || []), ...historyEntries],
        };

        let nextCards = [...board.cards];
        nextCards[idx] = updatedCard;

        // Re-index positions in targetList when moving or reordering
        if (listChanged || requestedPos !== undefined) {
          const targetItems = nextCards
            .filter((c) => c.list === targetList && !c.archived && c.id !== cardId)
            .sort((a, b) => a.position - b.position);
          const insertAt =
            requestedPos !== undefined
              ? Math.max(0, Math.min(requestedPos, targetItems.length))
              : targetItems.length;
          targetItems.splice(insertAt, 0, updatedCard);
          const posMap = new Map<string, number>();
          targetItems.forEach((c, i) => posMap.set(c.id, i));
          nextCards = nextCards.map((c) =>
            posMap.has(c.id) ? { ...c, position: posMap.get(c.id)! } : c
          );
          updatedCard.position = posMap.get(cardId) ?? updatedCard.position;
        }

        resultCard = updatedCard;
        return { ...board, updatedAt: now, cards: nextCards };
      });

      notifyAfter(savedBoard, resultCard, changeEvents);
      return NextResponse.json({ card: resultCard });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 400 || status === 403 || status === 404 || status === 409) {
      return NextResponse.json({ error: (err as Error).message }, { status });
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
