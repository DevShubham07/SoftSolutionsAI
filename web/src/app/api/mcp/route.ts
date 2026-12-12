import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  BoardCard,
  DEFAULT_LISTS,
  StoredUser,
  findUserByApiTokenHash,
  getBoard,
  listUserBoards,
  updateBoardWithRetry,
  userCanAccessBoard,
} from "@/lib/client-storage";
import { notifyBoardEvent } from "@/lib/notify";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function rpcOk(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result });
}

function rpcErr(id: string | number | null | undefined, code: number, message: string, status = 200) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status });
}

function toolResult(data: unknown, isError = false) {
  return {
    content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

const MCP_TOOLS = [
  {
    name: "list_boards",
    description: "List all SoftSolutionsAI project boards accessible to the authenticated user.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_board",
    description: "Get a board's columns (lists) and active tasks, with optional filtering by list or overdue status.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: { type: "string", description: "Board ID (defaults to your primary or first accessible board)." },
        list: { type: "string", description: "Optional column/list name filter (e.g. 'To do', 'In progress')." },
        onlyOverdue: { type: "boolean", description: "When true, only return tasks whose dueDate is in the past." },
      },
    },
  },
  {
    name: "get_task",
    description: "Get full details, comments, and history for a specific task/card.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: { type: "string", description: "Board ID containing the task." },
        cardId: { type: "string", description: "Card/task ID." },
      },
      required: ["cardId"],
    },
  },
  {
    name: "create_task",
    description: "Create a new task/issue on a board.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: { type: "string", description: "Target board ID." },
        title: { type: "string", description: "Task title." },
        description: { type: "string", description: "Task description." },
        list: { type: "string", description: "Target list name (defaults to first list, e.g. 'To do')." },
        priority: { type: "string", enum: ["Low", "Medium", "High", "Urgent"] },
        dueDate: { type: "string", description: "Optional due date (YYYY-MM-DD)." },
      },
      required: ["title"],
    },
  },
  {
    name: "move_task",
    description: "Move a task to another list/status (e.g. 'In progress', 'In review', 'Done').",
    inputSchema: {
      type: "object",
      properties: {
        boardId: { type: "string", description: "Board ID." },
        cardId: { type: "string", description: "Card/task ID." },
        targetList: { type: "string", description: "Destination list name." },
      },
      required: ["cardId", "targetList"],
    },
  },
  {
    name: "add_comment",
    description: "Add a comment to a task.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: { type: "string", description: "Board ID." },
        cardId: { type: "string", description: "Card/task ID." },
        body: { type: "string", description: "Comment text." },
      },
      required: ["cardId", "body"],
    },
  },
];

async function authenticateBearer(request: Request): Promise<StoredUser | null> {
  const authHeader = request.headers.get("authorization") || "";
  const apiKeyHeader = request.headers.get("x-api-key") || "";
  const raw = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : apiKeyHeader.trim();
  if (!raw) return null;
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  const user = await findUserByApiTokenHash(tokenHash);
  return user && user.role === "admin" ? user : null;
}

async function resolveTargetBoardId(user: StoredUser, requested?: unknown): Promise<string | null> {
  const reqId = typeof requested === "string" ? requested.trim() : "";
  if (reqId) return reqId;
  if (user.boardId) return user.boardId;
  const boards = await listUserBoards({ userId: user.id, role: user.role, boardId: user.boardId });
  return boards[0]?.boardId || null;
}

async function executeTool(
  user: StoredUser,
  name: string,
  args: Record<string, unknown>,
  origin: string
) {
  const sessionLike = { userId: user.id, role: user.role, boardId: user.boardId };

  if (name === "list_boards") {
    const boards = await listUserBoards(sessionLike);
    return toolResult({ boards });
  }

  const boardId = await resolveTargetBoardId(user, args.boardId);
  if (!boardId) {
    return toolResult("No accessible board found.", true);
  }
  if (!(await userCanAccessBoard(sessionLike, boardId))) {
    return toolResult(`Access denied for board '${boardId}'.`, true);
  }

  if (name === "get_board") {
    const board = await getBoard(boardId);
    if (!board) return toolResult(`Board '${boardId}' not found.`, true);
    const lists = Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
    const today = new Date().toISOString().slice(0, 10);
    const listFilter = typeof args.list === "string" ? args.list.trim().toLowerCase() : "";
    const onlyOverdue = Boolean(args.onlyOverdue);

    const cards = (board.cards || [])
      .filter((c) => !c.archived)
      .filter((c) => (!listFilter ? true : c.list.toLowerCase() === listFilter))
      .filter((c) => (!onlyOverdue ? true : Boolean(c.dueDate && c.dueDate < today)))
      .map((c) => ({
        id: c.id,
        title: c.title,
        list: c.list,
        priority: c.priority || "Medium",
        dueDate: c.dueDate,
        dueLabel: c.dueLabel || null,
        assignee: c.assignee?.name || null,
        commentsCount: (c.comments || []).length,
        updatedAt: c.updatedAt,
      }));

    return toolResult({
      boardId: board.boardId,
      clientName: board.clientName,
      lists,
      totalActiveCards: cards.length,
      cards,
    });
  }

  if (name === "get_task") {
    const cardId = String(args.cardId || "").trim();
    if (!cardId) return toolResult("cardId is required.", true);
    const board = await getBoard(boardId);
    if (!board) return toolResult(`Board '${boardId}' not found.`, true);
    const card = (board.cards || []).find((c) => c.id === cardId);
    if (!card) return toolResult(`Task '${cardId}' not found on board '${boardId}'.`, true);
    return toolResult({
      boardId: board.boardId,
      boardName: board.clientName,
      url: `${origin}/client/board?boardId=${encodeURIComponent(board.boardId)}&cardId=${encodeURIComponent(card.id)}`,
      task: card,
    });
  }

  if (name === "create_task") {
    const title = String(args.title || "").trim();
    if (!title) return toolResult("title is required.", true);
    const description = String(args.description || "").trim();
    const priority = (["Low", "Medium", "High", "Urgent"].includes(String(args.priority))
      ? String(args.priority)
      : "Medium") as BoardCard["priority"];
    const dueDate = typeof args.dueDate === "string" && args.dueDate.trim() ? args.dueDate.trim() : null;
    const now = new Date().toISOString();
    let createdCard: BoardCard | null = null;

    const saved = await updateBoardWithRetry(boardId, (board) => {
      if (!board) throw new Error("Board not found");
      const lists = Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
      const requestedList = typeof args.list === "string" ? args.list.trim() : "";
      const targetList = lists.find((l) => l.toLowerCase() === requestedList.toLowerCase()) || lists[0];
      const pos = board.cards.filter((c) => c.list === targetList && !c.archived).length;
      const card: BoardCard = {
        id: `card_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
        list: targetList,
        position: pos,
        title,
        description,
        dueDate,
        priority,
        assignee: null,
        clientEditable: true,
        archived: false,
        createdBy: user.name,
        createdById: user.id,
        createdByRole: user.role,
        createdAt: now,
        updatedAt: now,
        comments: [],
        history: [
          {
            id: `hist_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
            actorId: user.id,
            actorName: user.name,
            actorRole: user.role,
            action: "created",
            details: `Created in "${targetList}" via Claude MCP`,
            timestamp: now,
          },
        ],
      };
      createdCard = card;
      return { ...board, updatedAt: now, cards: [...board.cards, card] };
    });

    if (createdCard) {
      await notifyBoardEvent({
        event: { kind: "created" },
        board: saved,
        card: createdCard,
        actor: { userId: user.id, name: user.name, role: user.role },
        origin,
      });
    }

    return toolResult({ ok: true, boardId, task: createdCard });
  }

  if (name === "move_task") {
    const cardId = String(args.cardId || "").trim();
    const targetListInput = String(args.targetList || "").trim();
    if (!cardId || !targetListInput) return toolResult("cardId and targetList are required.", true);
    const now = new Date().toISOString();
    let movedCard: BoardCard | null = null;
    let fromList = "";
    let toList = "";

    const saved = await updateBoardWithRetry(boardId, (board) => {
      if (!board) throw new Error("Board not found");
      const lists = Array.isArray(board.lists) && board.lists.length > 0 ? board.lists : [...DEFAULT_LISTS];
      const resolvedList = lists.find((l) => l.toLowerCase() === targetListInput.toLowerCase());
      if (!resolvedList) {
        throw new Error(`List '${targetListInput}' does not exist. Available: ${lists.join(", ")}`);
      }
      const existing = board.cards.find((c) => c.id === cardId);
      if (!existing) throw new Error(`Task '${cardId}' not found.`);
      if (user.role !== "admin" && existing.clientEditable === false) {
        throw new Error("This task is locked by an admin and cannot be moved by a client.");
      }
      fromList = existing.list;
      toList = resolvedList;
      const cards = board.cards.map((c) => {
        if (c.id !== cardId) return c;
        const updated: BoardCard = {
          ...c,
          list: resolvedList,
          updatedAt: now,
          history: [
            ...(c.history || []),
            {
              id: `hist_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
              actorId: user.id,
              actorName: user.name,
              actorRole: user.role,
              action: "moved",
              details: `Moved from "${c.list}" to "${resolvedList}" via Claude MCP`,
              timestamp: now,
            },
          ],
        };
        movedCard = updated;
        return updated;
      });
      return { ...board, updatedAt: now, cards };
    });

    if (movedCard && fromList !== toList) {
      await notifyBoardEvent({
        event: { kind: "moved", from: fromList, to: toList },
        board: saved,
        card: movedCard,
        actor: { userId: user.id, name: user.name, role: user.role },
        origin,
      });
    }

    return toolResult({ ok: true, boardId, cardId, fromList, toList });
  }

  if (name === "add_comment") {
    const cardId = String(args.cardId || "").trim();
    const bodyText = String(args.body || "").trim();
    if (!cardId || !bodyText) return toolResult("cardId and body are required.", true);
    const now = new Date().toISOString();
    let updatedCard: BoardCard | null = null;
    const commentId = `cmt_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const newComment = {
      id: commentId,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
      body: bodyText,
      createdAt: now,
    };

    const saved = await updateBoardWithRetry(boardId, (board) => {
      if (!board) throw new Error("Board not found");
      const existing = board.cards.find((c) => c.id === cardId);
      if (!existing) throw new Error(`Task '${cardId}' not found.`);
      const cards = board.cards.map((c) => {
        if (c.id !== cardId) return c;
        const updated: BoardCard = {
          ...c,
          updatedAt: now,
          comments: [...(c.comments || []), newComment],
          history: [
            ...(c.history || []),
            {
              id: `hist_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
              actorId: user.id,
              actorName: user.name,
              actorRole: user.role,
              action: "commented",
              details: "Added a comment via Claude MCP",
              timestamp: now,
            },
          ],
        };
        updatedCard = updated;
        return updated;
      });
      return { ...board, updatedAt: now, cards };
    });

    if (updatedCard) {
      await notifyBoardEvent({
        event: { kind: "comment", comment: newComment },
        board: saved,
        card: updatedCard,
        actor: { userId: user.id, name: user.name, role: user.role },
        origin,
      });
    }

    return toolResult({ ok: true, boardId, cardId, commentId });
  }

  return toolResult(`Unknown tool: ${name}`, true);
}

export async function GET() {
  return NextResponse.json({
    name: "softsolutionsai-mcp",
    version: "1.0.0",
    transport: "streamable-http",
    tools: MCP_TOOLS.map((t) => t.name),
  });
}

export async function POST(request: Request) {
  const user = await authenticateBearer(request);
  if (!user) {
    return rpcErr(null, -32001, "Unauthorized: pass Authorization: Bearer <API_TOKEN>", 401);
  }

  let body: JsonRpcRequest;
  try {
    body = (await request.json()) as JsonRpcRequest;
  } catch {
    return rpcErr(null, -32700, "Parse error: invalid JSON", 400);
  }

  const { id, method, params } = body;

  if (method === "notifications/initialized") {
    if (id === undefined) return new NextResponse(null, { status: 202 });
    return rpcOk(id, {});
  }

  if (method === "ping") {
    return rpcOk(id, {});
  }

  if (method === "initialize") {
    return rpcOk(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "softsolutionsai-mcp", version: "1.0.0" },
    });
  }

  if (method === "tools/list") {
    return rpcOk(id, { tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const toolName = String(params?.name || "");
    const toolArgs = ((params?.arguments as Record<string, unknown>) || {}) as Record<string, unknown>;
    const origin = (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
    try {
      const result = await executeTool(user, toolName, toolArgs, origin);
      return rpcOk(id, result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Tool execution failed";
      return rpcOk(id, toolResult(msg, true));
    }
  }

  return rpcErr(id, -32601, `Method not found: ${method || ""}`);
}
