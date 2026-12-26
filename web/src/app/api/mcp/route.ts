import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  BoardCard,
  BoardData,
  DEFAULT_LISTS,
  StoredUser,
  findUserByApiTokenHash,
  getBoard,
  listUserBoards,
  listUserBoardsFull,
  updateBoardWithRetry,
  userCanAccessBoard,
} from "@/lib/client-storage";
import { isStaff } from "@/lib/roles";
import {
  DOC_BODY_MAX,
  DOC_TITLE_MAX,
  createDocPage,
  listDocPageSummaries,
  makeDocId,
  saveDocPage,
  searchDocPages,
} from "@/lib/docs-storage";
import { docsFor } from "@/lib/docs-access";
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

/** Same rule as the web app: first 4 letters/digits of the boardId + position on the board (e.g. SOFT-2). */
function keyPrefix(boardId: string): string {
  return boardId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "TASK";
}

function cardKey(board: BoardData, cardId: string): string {
  const idx = (board.cards || []).findIndex((c) => c.id === cardId);
  return idx === -1 ? keyPrefix(board.boardId) : `${keyPrefix(board.boardId)}-${idx + 1}`;
}

/** Finds a task by its issue key (e.g. "SOFT-2") across the boards the user can open. */
async function findCardByKey(
  sessionLike: { userId: string; role: "admin" | "member" | "client"; boardId: string | null },
  rawKey: string
): Promise<{ boardId: string; cardId: string } | null> {
  const m = rawKey.trim().toUpperCase().match(/^([A-Z0-9]+)-(\d+)$/);
  if (!m) return null;
  const [, prefix, num] = m;
  const boards = await listUserBoardsFull(sessionLike);
  for (const b of boards) {
    if (keyPrefix(b.boardId) !== prefix) continue;
    const card = (b.cards || [])[Number(num) - 1];
    if (card) return { boardId: b.boardId, cardId: card.id };
  }
  return null;
}

const SERVER_INSTRUCTIONS = [
  "SoftSolutionsAI is the team's issue tracker: client boards with issues (tasks), comments and status columns.",
  "For questions about overall progress, workload, deadlines or 'the dashboard', call get_dashboard first.",
  "Issues are referred to by keys like SOFT-2; pass them as `key` to get_task, move_task and add_comment.",
  "Ask the user before moving an issue or posting a comment, unless they already told you to.",
  "Team docs (a wiki of spaces and pages, team and admin only): list_docs, get_doc, create_doc, update_doc.",
  "Page text is Markdown. Before update_doc, call get_doc and pass its version as baseVersion; send the whole new text, not a diff.",
  "Docs pages also support Markdown tables, '- [ ]' checklists, and coloured panels: a line '> [!INFO]' (or NOTE, SUCCESS, WARNING, ERROR) followed by '> ' lines. The page title is separate, so don't repeat it as a heading.",
  "Docs pages can mention issues as [SOFT-2](/client/board?boardId=…&cardId=…) and people as [@Name](user:id): keep existing ones unchanged when you edit a page.",
  "To show a Claude artifact in a page, put its link alone on a line as [Title](https://claude.ai/artifact/…); the page shows it as a card that opens it on claude.ai.",
].join(" ");

const MCP_TOOLS = [
  {
    name: "get_dashboard",
    description:
      "Live overview of every active board: open/done/overdue counts per board, plus overdue, due-this-week, unassigned and recently updated issues. Use this for any question about the whole dashboard or overall status.",
    inputSchema: { type: "object", properties: {} },
  },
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
    description: "Get full details, comments, and history for a task. Pass its issue key (e.g. SOFT-2) or boardId + cardId.",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: "Issue key shown in the app, e.g. SOFT-2." },
        boardId: { type: "string", description: "Board ID containing the task." },
        cardId: { type: "string", description: "Card/task ID." },
      },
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
        key: { type: "string", description: "Issue key, e.g. SOFT-2 (instead of boardId + cardId)." },
        boardId: { type: "string", description: "Board ID." },
        cardId: { type: "string", description: "Card/task ID." },
        targetList: { type: "string", description: "Destination list name." },
      },
      required: ["targetList"],
    },
  },
  {
    name: "add_comment",
    description: "Add a comment to a task.",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: "Issue key, e.g. SOFT-2 (instead of boardId + cardId)." },
        boardId: { type: "string", description: "Board ID." },
        cardId: { type: "string", description: "Card/task ID." },
        body: { type: "string", description: "Comment text." },
      },
      required: ["body"],
    },
  },
];

const DOC_TOOLS = [
  {
    name: "list_docs",
    description:
      "List the team docs you can open: every space and its pages (titles and ids, no text). Pass `query` to search titles and text instead. Team and admin only.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional search text." },
        spaceId: { type: "string", description: "Optional: only pages in this space." },
      },
    },
  },
  {
    name: "get_doc",
    description: "Read one docs page: its Markdown text, version, space, parent and comments.",
    inputSchema: {
      type: "object",
      properties: { pageId: { type: "string", description: "Page id from list_docs." } },
      required: ["pageId"],
    },
  },
  {
    name: "create_doc",
    description: "Create a docs page in a space, optionally inside another page. Text is Markdown.",
    inputSchema: {
      type: "object",
      properties: {
        spaceId: { type: "string", description: "Space id from list_docs." },
        parentId: { type: "string", description: "Optional parent page id (same space)." },
        title: { type: "string" },
        body: { type: "string", description: "Markdown text." },
      },
      required: ["spaceId", "title"],
    },
  },
  {
    name: "update_doc",
    description:
      "Replace a docs page's title and/or text. The previous text is kept in the page's history. Pass the version from get_doc as baseVersion; it fails if someone saved since.",
    inputSchema: {
      type: "object",
      properties: {
        pageId: { type: "string" },
        baseVersion: { type: "number", description: "The version get_doc returned." },
        title: { type: "string", description: "New title (omit to keep)." },
        body: { type: "string", description: "Whole new Markdown text (omit to keep)." },
      },
      required: ["pageId", "baseVersion"],
    },
  },
];

const DOC_TOOL_NAMES = new Set(DOC_TOOLS.map((t) => t.name));

async function executeDocTool(user: StoredUser, name: string, args: Record<string, unknown>, origin: string) {
  if (!isStaff(user.role)) return toolResult("Team docs are only available to admins and team members.", true);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const me = { id: user.id, name: user.name };
  const docs = await docsFor({ userId: user.id, role: user.role, boardId: user.boardId });
  const link = (pageId: string) => `${origin}/client/docs?page=${encodeURIComponent(pageId)}`;

  if (name === "list_docs") {
    const query = str(args.query).trim();
    if (query) {
      const results = await searchDocPages(query, docs.spaceIds);
      return toolResult({ results: results.map((r) => ({ ...r, url: link(r.pageId) })) });
    }
    const only = str(args.spaceId);
    const pages = await listDocPageSummaries(only ? docs.spaceIds.filter((id) => id === only) : docs.spaceIds);
    return toolResult({
      spaces: docs.spaces.map((s) => ({
        spaceId: s.spaceId,
        name: s.name,
        description: s.description,
        // Only people on this board can open the space; null means the whole team can.
        boardId: s.boardId ?? null,
      })),
      pages: pages.map((p) => ({
        pageId: p.pageId,
        spaceId: p.spaceId,
        parentId: p.parentId,
        title: p.title,
        version: p.version,
        updatedBy: p.updatedBy.name,
        updatedAt: p.updatedAt,
      })),
    });
  }

  if (name === "get_doc") {
    const page = await docs.page(str(args.pageId));
    if (!page) return toolResult(`No docs page with id '${str(args.pageId)}'.`, true);
    return toolResult({
      pageId: page.pageId,
      spaceId: page.spaceId,
      parentId: page.parentId,
      title: page.title,
      version: page.version,
      updatedBy: page.updatedBy.name,
      updatedAt: page.updatedAt,
      body: page.body,
      comments: page.comments.map((c) => ({ author: c.author.name, body: c.body, createdAt: c.createdAt })),
      url: link(page.pageId),
    });
  }

  if (name === "create_doc") {
    const spaceId = str(args.spaceId);
    if (!docs.space(spaceId)) return toolResult(`No space with id '${spaceId}'. Call list_docs first.`, true);
    const parentId = str(args.parentId) || null;
    if (parentId) {
      const parent = await docs.page(parentId);
      if (!parent || parent.spaceId !== spaceId) return toolResult("Parent page not found in that space.", true);
    }
    const body = str(args.body);
    if (body.length > DOC_BODY_MAX) return toolResult("Text is too long; split it into sub-pages.", true);
    const now = new Date().toISOString();
    const page = {
      pageId: makeDocId("page"),
      spaceId,
      parentId,
      title: str(args.title).trim().slice(0, DOC_TITLE_MAX) || "Untitled",
      body,
      version: 1,
      createdBy: me,
      createdAt: now,
      updatedBy: me,
      updatedAt: now,
      comments: [],
    };
    await createDocPage(page);
    return toolResult({ ok: true, pageId: page.pageId, version: 1, url: link(page.pageId) });
  }

  if (name === "update_doc") {
    const pageId = str(args.pageId);
    const current = await docs.page(pageId);
    if (!current) return toolResult(`No docs page with id '${pageId}'.`, true);
    const title = typeof args.title === "string" ? args.title.trim().slice(0, DOC_TITLE_MAX) || current.title : current.title;
    const body = typeof args.body === "string" ? args.body : current.body;
    if (body.length > DOC_BODY_MAX) return toolResult("Text is too long; split it into sub-pages.", true);
    const res = await saveDocPage(pageId, Number(args.baseVersion), { title, body }, me);
    if (res.status === "missing") return toolResult("Page not found.", true);
    if (res.status === "conflict") {
      return toolResult(
        `Page changed since version ${String(args.baseVersion)} (now ${res.page.version}, by ${res.page.updatedBy.name}). Call get_doc again and redo the edit.`,
        true
      );
    }
    return toolResult({ ok: true, pageId, version: res.page.version, url: link(pageId) });
  }

  return toolResult(`Unknown tool: ${name}`, true);
}

async function authenticateBearer(request: Request): Promise<StoredUser | null> {
  const authHeader = request.headers.get("authorization") || "";
  const apiKeyHeader = request.headers.get("x-api-key") || "";
  const raw = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : apiKeyHeader.trim();
  if (!raw) return null;
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  const user = await findUserByApiTokenHash(tokenHash);
  return user && isStaff(user.role) ? user : null;
}

async function resolveTargetBoardId(user: StoredUser, requested?: unknown): Promise<string | null> {
  const reqId = typeof requested === "string" ? requested.trim() : "";
  if (reqId) return reqId;
  if (user.boardId && !(await getBoard(user.boardId))?.archived) return user.boardId;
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

  if (name === "get_dashboard") {
    return toolResult(await buildDashboard(sessionLike, origin));
  }

  if (DOC_TOOL_NAMES.has(name)) {
    return executeDocTool(user, name, args, origin);
  }

  // Let Claude use the key people see in the app ("SOFT-2") instead of internal ids.
  if (typeof args.key === "string" && args.key.trim() && !args.cardId) {
    const found = await findCardByKey(sessionLike, args.key);
    if (!found) return toolResult(`No issue with key '${args.key}' on your boards.`, true);
    args = { ...args, boardId: found.boardId, cardId: found.cardId };
  }

  const boardId = await resolveTargetBoardId(user, args.boardId);
  if (!boardId) {
    return toolResult("No accessible board found.", true);
  }
  if (!(await userCanAccessBoard(sessionLike, boardId))) {
    return toolResult(`Access denied for board '${boardId}'.`, true);
  }
  if ((await getBoard(boardId))?.archived) {
    return toolResult(`Board '${boardId}' is archived. An admin must restore it first.`, true);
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
        key: cardKey(board, c.id),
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
      key: cardKey(board, card.id),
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
      if (!isStaff(user.role) && existing.clientEditable === false) {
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
    tools: [...MCP_TOOLS, ...DOC_TOOLS].map((t) => t.name),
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
      instructions: SERVER_INSTRUCTIONS,
    });
  }

  if (method === "tools/list") {
    // Docs tools are listed only for staff, who are the only ones allowed to call them.
    return rpcOk(id, { tools: isStaff(user.role) ? [...MCP_TOOLS, ...DOC_TOOLS] : MCP_TOOLS });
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

async function buildDashboard(
  sessionLike: { userId: string; role: "admin" | "member" | "client"; boardId: string | null },
  origin: string
) {
  const boards = await listUserBoardsFull(sessionLike);
  const today = new Date().toISOString().slice(0, 10);
  const weekAhead = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  type Item = {
    key: string;
    title: string;
    board: string;
    status: string;
    priority: string;
    assignee: string | null;
    dueDate: string | null;
    updatedAt: string;
    url: string;
  };
  const overdue: Item[] = [];
  const dueThisWeek: Item[] = [];
  const unassigned: Item[] = [];
  const recentlyUpdated: Item[] = [];

  const boardSummaries = boards.map((b) => {
    const lists = Array.isArray(b.lists) && b.lists.length > 0 ? b.lists : [...DEFAULT_LISTS];
    const doneList = lists.find((l) => l.toLowerCase() === "done") || "Done";
    const active = (b.cards || []).filter((c) => !c.archived);
    const byStatus: Record<string, number> = {};
    for (const l of lists) byStatus[l] = 0;
    let overdueCount = 0;

    for (const c of active) {
      byStatus[c.list] = (byStatus[c.list] || 0) + 1;
      const done = c.list === doneList;
      const item: Item = {
        key: cardKey(b, c.id),
        title: c.title,
        board: b.clientName,
        status: c.list,
        priority: c.priority || "Medium",
        assignee: c.assignee?.name || null,
        dueDate: c.dueDate,
        updatedAt: c.updatedAt,
        url: `${origin}/client/${sessionLike.role === "admin" ? "admin" : "board"}?boardId=${encodeURIComponent(b.boardId)}&cardId=${encodeURIComponent(c.id)}`,
      };
      if (!done && c.dueDate && c.dueDate < today) {
        overdue.push(item);
        overdueCount++;
      } else if (!done && c.dueDate && c.dueDate <= weekAhead) {
        dueThisWeek.push(item);
      }
      if (!done && !c.assignee) unassigned.push(item);
      if (c.updatedAt >= weekAgo) recentlyUpdated.push(item);
    }

    const done = byStatus[doneList] || 0;
    return {
      board: b.clientName,
      boardId: b.boardId,
      issues: active.length,
      done,
      open: active.length - done,
      overdue: overdueCount,
      percentDone: active.length ? Math.round((done / active.length) * 100) : 0,
      byStatus,
    };
  });

  const byDue = (a: Item, b: Item) => String(a.dueDate).localeCompare(String(b.dueDate));
  const totalIssues = boardSummaries.reduce((n, b) => n + b.issues, 0);
  const totalDone = boardSummaries.reduce((n, b) => n + b.done, 0);

  return {
    today,
    totals: {
      boards: boards.length,
      issues: totalIssues,
      open: totalIssues - totalDone,
      done: totalDone,
      overdue: overdue.length,
      dueThisWeek: dueThisWeek.length,
      unassigned: unassigned.length,
    },
    boards: boardSummaries,
    overdue: overdue.sort(byDue),
    dueThisWeek: dueThisWeek.sort(byDue),
    unassigned: unassigned.slice(0, 25),
    recentlyUpdated: recentlyUpdated.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 15),
  };
}
