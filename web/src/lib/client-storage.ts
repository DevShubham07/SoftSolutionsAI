import { Collection, Db } from "mongodb";
import { getDb } from "@/lib/mongodb";

export const DEFAULT_LISTS = ["To do", "In progress", "In review", "Done"] as const;
export const LISTS = DEFAULT_LISTS;
export type BoardList = string;

export interface CardComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "admin" | "member" | "client";
  body: string;
  createdAt: string;
  /** Set on replies: the id of the top-level comment this reply belongs to. */
  parentId?: string | null;
}

export interface CardHistory {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: "admin" | "member" | "client";
  action: string;
  details: string;
  timestamp: string;
}

export interface CardWorklog {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "admin" | "member" | "client";
  timeSpentMinutes: number;
  workDate: string;
  note: string;
  createdAt: string;
}

export interface CardAssignee {
  userId: string;
  name: string;
  role: "admin" | "member" | "client";
}

export interface BoardCard {
  id: string;
  list: BoardList;
  position: number;
  title: string;
  description: string;
  dueDate: string | null;
  dueLabel?: string | null;
  priority?: "Low" | "Medium" | "High" | "Urgent";
  labels?: string[];
  assignee?: CardAssignee | null;
  clientEditable?: boolean;
  archived: boolean;
  autoArchived?: boolean;
  archivedAt?: string | null;
  doneAt?: string | null;
  createdBy: string;
  /** User id of the reporter. Older cards lack it; fall back to the "created" history entry. */
  createdById?: string;
  createdByRole?: "admin" | "member" | "client";
  createdAt: string;
  updatedAt: string;
  comments: CardComment[];
  history: CardHistory[];
  worklogs?: CardWorklog[];
}

export interface BoardMember {
  userId: string;
  email: string;
  name: string;
  role: "owner" | "member";
  joinedAt: string;
}

export interface BoardData {
  boardId: string;
  clientName: string;
  updatedAt: string;
  version?: number;
  lists: string[];
  cards: BoardCard[];
  members?: BoardMember[];
  /** Archived boards are read-only, hidden from clients, Claude (MCP) and invite links. */
  archived?: boolean;
  archivedAt?: string | null;
  archivedBy?: string | null;
}

/** Filter that matches boards that are not archived (older docs have no flag). */
const NOT_ARCHIVED = { archived: { $ne: true } } as const;

function archivedBoardError() {
  const err = new Error("This board is archived. Restore it before making changes.") as Error & {
    status?: number;
  };
  err.status = 409;
  return err;
}

export interface BoardInvite {
  id: string;
  token: string;
  boardId: string;
  boardName: string;
  email: string | null;
  invitedByUserId: string;
  invitedByName: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string | null;
  usedByUserId?: string | null;
  revoked?: boolean;
}

export interface ApiTokenRecord {
  id: string;
  userId: string;
  label: string;
  prefix: string;
  tokenHash: string;
  createdAt: string;
  lastUsedAt?: string | null;
}

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
  boardIds?: string[];
  salt: string;
  passwordHash: string;
  active: boolean;
  createdAt: string;
  notifications?: NotificationPrefs;
  telegramChatId?: string | null;
  telegramUsername?: string | null;
  telegramLinkCode?: string | null;
  telegramLinkExpires?: string | null;
}

export interface NotificationPrefs {
  telegram: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = { telegram: true };

/** One entry in a user's in-app notification feed (the bell). */
export interface InAppNotification {
  id: string;
  userId: string;
  kind: "created" | "assigned" | "moved" | "comment" | "test";
  boardId: string | null;
  cardId: string | null;
  commentId: string | null;
  issueKey: string | null;
  cardTitle: string | null;
  boardName: string | null;
  headline: string;
  quote: string | null;
  actorName: string | null;
  createdAt: string;
  read: boolean;
  /** Mongo TTL index removes old entries automatically. */
  expiresAt: Date;
}

export interface AssignableUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
}

let indexesPromise: Promise<void> | null = null;

async function ensureIndexes(db: Db): Promise<void> {
  if (!indexesPromise) {
    indexesPromise = (async () => {
      await db.collection<StoredUser>("users").createIndex({ email: 1 }, { unique: true });
      await db.collection<BoardData>("boards").createIndex({ boardId: 1 }, { unique: true });
      await db.collection<BoardInvite>("board_invites").createIndex({ token: 1 }, { unique: true });
      await db.collection<BoardInvite>("board_invites").createIndex({ boardId: 1 });
      await db.collection<ApiTokenRecord>("api_tokens").createIndex({ tokenHash: 1 }, { unique: true });
      await db.collection<ApiTokenRecord>("api_tokens").createIndex({ userId: 1 });
      await db
        .collection<InAppNotification>("notifications")
        .createIndex({ userId: 1, createdAt: -1 });
      await db
        .collection<InAppNotification>("notifications")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    })().catch((err) => {
      indexesPromise = null;
      throw err;
    });
  }
  await indexesPromise;
}

async function getCollections(): Promise<{
  users: Collection<StoredUser>;
  boards: Collection<BoardData>;
  invites: Collection<BoardInvite>;
  apiTokens: Collection<ApiTokenRecord>;
  notifications: Collection<InAppNotification>;
}> {
  const db = await getDb();
  await ensureIndexes(db);
  return {
    users: db.collection<StoredUser>("users"),
    boards: db.collection<BoardData>("boards"),
    invites: db.collection<BoardInvite>("board_invites"),
    apiTokens: db.collection<ApiTokenRecord>("api_tokens"),
    notifications: db.collection<InAppNotification>("notifications"),
  };
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const { users } = await getCollections();
  return users.findOne({ email: email.trim().toLowerCase() }, { projection: { _id: 0 } });
}

export async function createUser(user: StoredUser): Promise<void> {
  const { users } = await getCollections();
  try {
    await users.insertOne({ ...user, email: user.email.trim().toLowerCase() });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      const dup = new Error("An account with this email already exists") as Error & { status?: number };
      dup.status = 409;
      throw dup;
    }
    throw err;
  }
}

export async function listAssignableUsers(boardId?: string | null): Promise<AssignableUser[]> {
  const { users, boards } = await getCollections();
  let memberIds: string[] = [];
  if (boardId) {
    const board = await boards.findOne({ boardId }, { projection: { _id: 0, members: 1 } });
    memberIds = (board?.members || []).map((m) => m.userId);
  }
  const filter = boardId
    ? {
        active: { $ne: false },
        $or: [
          { role: "admin" as const },
          { role: { $in: ["client", "member"] as ("client" | "member")[] }, boardId },
          { role: { $in: ["client", "member"] as ("client" | "member")[] }, boardIds: boardId },
          ...(memberIds.length > 0 ? [{ id: { $in: memberIds } }] : []),
        ],
      }
    : { active: { $ne: false } };

  const docs = await users
    .find(filter, { projection: { _id: 0, id: 1, name: 1, email: 1, role: 1, boardId: 1 } })
    .sort({ role: 1, name: 1 })
    .toArray();

  return docs.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    boardId: u.boardId,
  }));
}

export async function listClientBoards(): Promise<{ boardId: string; clientName: string }[]> {
  const { boards, users } = await getCollections();
  const boardDocs = await boards
    .find(NOT_ARCHIVED, { projection: { _id: 0, boardId: 1, clientName: 1 } })
    .sort({ clientName: 1 })
    .toArray();

  if (boardDocs.length > 0) {
    return boardDocs.map((b) => ({ boardId: b.boardId, clientName: b.clientName }));
  }
  // Every board archived: don't fall back to the legacy user-derived list.
  if ((await boards.countDocuments({}, { limit: 1 })) > 0) return [];

  const clientUsers = await users
    .find({ role: "client", boardId: { $ne: null } }, { projection: { _id: 0, boardId: 1, name: 1 } })
    .toArray();

  const seen = new Set<string>();
  const result: { boardId: string; clientName: string }[] = [];
  for (const u of clientUsers) {
    if (u.boardId && !seen.has(u.boardId)) {
      seen.add(u.boardId);
      result.push({ boardId: u.boardId, clientName: u.name });
    }
  }
  return result;
}

export const DONE_AUTO_ARCHIVE_HOURS = 72;
const DONE_AUTO_ARCHIVE_MS = DONE_AUTO_ARCHIVE_HOURS * 60 * 60 * 1000;

export function isDoneListName(list: string): boolean {
  return list.trim().toLowerCase() === "done";
}

function resolveCardDoneTimestamp(card: BoardCard): number {
  if (card.doneAt) {
    const parsed = Date.parse(card.doneAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  const hist = card.history || [];
  for (let i = hist.length - 1; i >= 0; i--) {
    const h = hist[i];
    const details = (h.details || "").toLowerCase();
    if (
      (h.action === "moved" && details.includes('to "done"')) ||
      (h.action === "created" && details.includes('in "done"'))
    ) {
      const parsed = Date.parse(h.timestamp);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  const fallback = Date.parse(card.updatedAt);
  return Number.isFinite(fallback) ? fallback : Date.now();
}

function shouldAutoArchiveCard(card: BoardCard, nowMs: number): boolean {
  if (card.archived || !isDoneListName(card.list)) return false;
  return nowMs - resolveCardDoneTimestamp(card) >= DONE_AUTO_ARCHIVE_MS;
}

async function autoArchiveDoneCardsForBoard(board: BoardData): Promise<BoardData> {
  if (board.archived || !Array.isArray(board.cards) || board.cards.length === 0) return board;
  const nowMs = Date.now();
  if (!board.cards.some((c) => shouldAutoArchiveCard(c, nowMs))) return board;

  const nowIso = new Date(nowMs).toISOString();
  try {
    return await updateBoardWithRetry(board.boardId, (current) => {
      if (!current || current.archived) return current || board;
      let changed = false;
      const nextCards = current.cards.map((c) => {
        if (!shouldAutoArchiveCard(c, nowMs)) return c;
        changed = true;
        return {
          ...c,
          archived: true,
          autoArchived: true,
          archivedAt: nowIso,
          updatedAt: nowIso,
          history: [
            ...(c.history || []),
            {
              id: `hist_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
              actorId: "system",
              actorName: "System",
              actorRole: "admin" as const,
              action: "archived",
              details: `Auto-archived after ${DONE_AUTO_ARCHIVE_HOURS} hours in Done`,
              timestamp: nowIso,
            },
          ],
        };
      });
      return changed ? { ...current, updatedAt: nowIso, cards: nextCards } : current;
    });
  } catch {
    return board;
  }
}

export async function listAllBoards(): Promise<BoardData[]> {
  const { boards } = await getCollections();
  const docs = await boards.find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray();
  return Promise.all(docs.map((b) => autoArchiveDoneCardsForBoard(b)));
}

export async function isBoardIdTaken(boardId: string): Promise<boolean> {
  const { boards } = await getCollections();
  const existing = await boards.findOne({ boardId }, { projection: { _id: 1 } });
  return Boolean(existing);
}

export async function getBoard(boardId: string): Promise<BoardData | null> {
  const { boards } = await getCollections();
  const board = await boards.findOne({ boardId }, { projection: { _id: 0 } });
  return board ? autoArchiveDoneCardsForBoard(board) : null;
}

export async function createBoard(board: BoardData): Promise<void> {
  const { boards } = await getCollections();
  await boards.insertOne({
    ...board,
    version: board.version ?? 1,
  });
}

export async function updateBoardWithRetry(
  boardId: string,
  mutator: (current: BoardData | null) => BoardData | Promise<BoardData>,
  options: { allowArchived?: boolean } = {}
): Promise<BoardData> {
  const { boards } = await getCollections();
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const current = await boards.findOne({ boardId }, { projection: { _id: 0 } });
    // Every write path (cards, lists, MCP) goes through here, so this one check keeps archived boards read-only.
    if (current?.archived && !options.allowArchived) throw archivedBoardError();
    const currentVersion = current?.version ?? 0;
    const updated = await mutator(current);

    if (!current) {
      return updated;
    }

    const nextDoc: BoardData = {
      ...updated,
      version: currentVersion + 1,
    };

    const filter =
      current.version === undefined
        ? { boardId, version: { $exists: false } }
        : { boardId, version: currentVersion };

    const result = await boards.replaceOne(filter, nextDoc);
    if (result.matchedCount === 1) {
      return nextDoc;
    }
  }

  const conflictErr = new Error("Concurrent update conflict, please retry") as Error & { status?: number };
  conflictErr.status = 409;
  throw conflictErr;
}

// ---------------------------------------------------------------------------
// Notification settings
// ---------------------------------------------------------------------------

export async function getUserById(id: string): Promise<StoredUser | null> {
  const { users } = await getCollections();
  return users.findOne({ id }, { projection: { _id: 0 } });
}

/** Active users matching the given ids, plus every active admin (and the board's team members,
 *  when teamBoardId is given) when includeAdmins is set. */
export async function listNotificationUsers(
  ids: string[],
  includeAdmins: boolean,
  teamBoardId?: string | null
): Promise<StoredUser[]> {
  const { users } = await getCollections();
  const or: Record<string, unknown>[] = [];
  if (ids.length > 0) or.push({ id: { $in: ids } });
  if (includeAdmins) or.push({ role: "admin" });
  if (includeAdmins && teamBoardId) {
    or.push({ role: "member", $or: [{ boardId: teamBoardId }, { boardIds: teamBoardId }] });
  }
  if (or.length === 0) return [];
  return users
    .find({ active: { $ne: false }, $or: or }, { projection: { _id: 0, salt: 0, passwordHash: 0 } })
    .toArray();
}

export async function updateUserFields(
  id: string,
  set: Partial<StoredUser>,
  unset: (keyof StoredUser)[] = []
): Promise<void> {
  const { users } = await getCollections();
  const update: Record<string, unknown> = {};
  if (Object.keys(set).length > 0) update.$set = set;
  if (unset.length > 0) update.$unset = Object.fromEntries(unset.map((k) => [k, ""]));
  if (Object.keys(update).length === 0) return;
  await users.updateOne({ id }, update);
}

export async function findUserByTelegramLinkCode(code: string): Promise<StoredUser | null> {
  const { users } = await getCollections();
  return users.findOne(
    { telegramLinkCode: code, telegramLinkExpires: { $gt: new Date().toISOString() } },
    { projection: { _id: 0 } }
  );
}

/** Disconnects a Telegram chat from whichever account it is linked to. */
export async function unlinkTelegramChat(chatId: string): Promise<number> {
  const { users } = await getCollections();
  const res = await users.updateMany(
    { telegramChatId: chatId },
    { $unset: { telegramChatId: "", telegramUsername: "" } }
  );
  return res.modifiedCount;
}

// ---------------------------------------------------------------------------
// In-app notification feed
// ---------------------------------------------------------------------------

export async function insertInAppNotifications(items: InAppNotification[]): Promise<void> {
  if (items.length === 0) return;
  const { notifications } = await getCollections();
  await notifications.insertMany(items);
}

export async function listInAppNotifications(
  userId: string,
  limit = 30
): Promise<{ items: Omit<InAppNotification, "expiresAt" | "userId">[]; unread: number }> {
  const { notifications } = await getCollections();
  const [items, unread] = await Promise.all([
    notifications
      .find({ userId }, { projection: { _id: 0, expiresAt: 0, userId: 0 } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray(),
    notifications.countDocuments({ userId, read: false }),
  ]);
  return { items, unread };
}

/** Marks the given notifications (or all of them when ids is null) as read. */
export async function markInAppNotificationsRead(userId: string, ids: string[] | null): Promise<void> {
  const { notifications } = await getCollections();
  const filter = ids ? { userId, read: false, id: { $in: ids } } : { userId, read: false };
  await notifications.updateMany(filter, { $set: { read: true } });
}

/** Deletes the given notifications, or every already-read one when ids is "read". */
export async function deleteInAppNotifications(userId: string, ids: string[] | "read"): Promise<void> {
  const { notifications } = await getCollections();
  const filter = ids === "read" ? { userId, read: true } : { userId, id: { $in: ids } };
  await notifications.deleteMany(filter);
}

// ---------------------------------------------------------------------------
// Board members & invites
// ---------------------------------------------------------------------------

/** Lists all boards a user can access (all boards for admin; own + added boards for team members and clients). */
export async function listUserBoards(user: {
  userId: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
}): Promise<{ boardId: string; clientName: string }[]> {
  if (user.role === "admin") {
    return listClientBoards();
  }
  const { boards, users } = await getCollections();
  const dbUser = await users.findOne({ id: user.userId }, { projection: { _id: 0, boardId: 1, boardIds: 1 } });
  const idSet = new Set<string>();
  if (dbUser?.boardId) idSet.add(dbUser.boardId);
  for (const bId of dbUser?.boardIds || []) idSet.add(bId);

  const or: Record<string, unknown>[] = [{ "members.userId": user.userId }];
  if (idSet.size > 0) or.push({ boardId: { $in: Array.from(idSet) } });

  const docs = await boards
    .find({ $or: or, ...NOT_ARCHIVED }, { projection: { _id: 0, boardId: 1, clientName: 1 } })
    .sort({ clientName: 1 })
    .toArray();
  return docs.map((b) => ({ boardId: b.boardId, clientName: b.clientName }));
}

/** Fetches full BoardData for every board a client user can access (for combined dashboard & sidebar counts). */
export async function listUserBoardsFull(user: {
  userId: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
}): Promise<BoardData[]> {
  if (user.role === "admin") {
    return (await listAllBoards()).filter((b) => !b.archived);
  }
  const { boards, users } = await getCollections();
  const dbUser = await users.findOne({ id: user.userId }, { projection: { _id: 0, boardId: 1, boardIds: 1 } });
  const idSet = new Set<string>();
  if (dbUser?.boardId) idSet.add(dbUser.boardId);
  for (const bId of dbUser?.boardIds || []) idSet.add(bId);

  const or: Record<string, unknown>[] = [{ "members.userId": user.userId }];
  if (idSet.size > 0) or.push({ boardId: { $in: Array.from(idSet) } });

  const docs = await boards
    .find({ $or: or, ...NOT_ARCHIVED }, { projection: { _id: 0 } })
    .sort({ clientName: 1 })
    .toArray();
  return Promise.all(docs.map((b) => autoArchiveDoneCardsForBoard(b)));
}

/** Checks whether a user has access to the given boardId. */
export async function userCanAccessBoard(
  user: { userId: string; role: "admin" | "member" | "client"; boardId: string | null },
  boardId: string
): Promise<boolean> {
  if (user.role === "admin") return true;
  const { boards, users } = await getCollections();
  const [board, dbUser, archived] = await Promise.all([
    boards.findOne({ boardId, "members.userId": user.userId }, { projection: { _id: 1 } }),
    users.findOne({ id: user.userId }, { projection: { _id: 0, boardId: 1, boardIds: 1 } }),
    boards.findOne({ boardId, archived: true }, { projection: { _id: 1 } }),
  ]);
  // Clients and team members lose all access to an archived board until an admin restores it.
  if (archived) return false;
  if (board) return true;
  if (dbUser?.boardId === boardId) return true;
  return Boolean(dbUser?.boardIds?.includes(boardId));
}

/** Returns merged board members (explicit board.members + legacy users with user.boardId === boardId). */
export async function listBoardMembers(boardId: string): Promise<BoardMember[]> {
  const { boards, users } = await getCollections();
  const [board, legacyUsers] = await Promise.all([
    boards.findOne({ boardId }, { projection: { _id: 0, members: 1 } }),
    users
      .find(
        { active: { $ne: false }, role: { $in: ["client", "member"] }, $or: [{ boardId }, { boardIds: boardId }] },
        { projection: { _id: 0, id: 1, email: 1, name: 1, createdAt: 1 } }
      )
      .toArray(),
  ]);

  const byId = new Map<string, BoardMember>();
  for (const m of board?.members || []) {
    byId.set(m.userId, m);
  }
  for (const u of legacyUsers) {
    if (!byId.has(u.id)) {
      byId.set(u.id, {
        userId: u.id,
        email: u.email,
        name: u.name,
        role: "owner",
        joinedAt: u.createdAt,
      });
    }
  }
  return Array.from(byId.values());
}

export async function addMemberToBoard(
  boardId: string,
  user: { id: string; email: string; name: string },
  memberRole: "owner" | "member" = "member"
): Promise<void> {
  const { boards, users } = await getCollections();
  const now = new Date().toISOString();

  await updateBoardWithRetry(boardId, (board) => {
    if (!board) {
      const err = new Error("Board not found") as Error & { status?: number };
      err.status = 404;
      throw err;
    }
    const existing = board.members || [];
    if (existing.some((m) => m.userId === user.id)) {
      return board;
    }
    return {
      ...board,
      updatedAt: now,
      members: [
        ...existing,
        {
          userId: user.id,
          email: user.email.toLowerCase(),
          name: user.name,
          role: memberRole,
          joinedAt: now,
        },
      ],
    };
  }, { allowArchived: true });

  const dbUser = await users.findOne({ id: user.id }, { projection: { _id: 0, boardId: 1 } });
  const setFields: Record<string, unknown> = {};
  if (dbUser && !dbUser.boardId) {
    setFields.boardId = boardId;
  }
  const updateDoc: Record<string, unknown> = { $addToSet: { boardIds: boardId } };
  if (Object.keys(setFields).length > 0) updateDoc.$set = setFields;
  await users.updateOne({ id: user.id }, updateDoc);
}

export async function removeMemberFromBoard(boardId: string, userId: string): Promise<void> {
  const { users } = await getCollections();
  const now = new Date().toISOString();

  await updateBoardWithRetry(boardId, (board) => {
    if (!board) return board as unknown as BoardData;
    return {
      ...board,
      updatedAt: now,
      members: (board.members || []).filter((m) => m.userId !== userId),
    };
  }, { allowArchived: true });

  const dbUser = await users.findOne({ id: userId }, { projection: { _id: 0, boardId: 1, boardIds: 1 } });
  await users.updateOne({ id: userId }, { $pull: { boardIds: boardId } });
  if (dbUser?.boardId === boardId) {
    const fallback = (dbUser.boardIds || []).find((b) => b !== boardId) ?? null;
    await users.updateOne({ id: userId }, { $set: { boardId: fallback } });
  }
}

export async function createBoardInvite(invite: BoardInvite): Promise<void> {
  const { invites } = await getCollections();
  await invites.insertOne(invite);
}

export async function getInviteByToken(token: string): Promise<BoardInvite | null> {
  const { invites } = await getCollections();
  return invites.findOne({ token }, { projection: { _id: 0 } });
}

export async function listActiveBoardInvites(boardId: string): Promise<BoardInvite[]> {
  const { invites } = await getCollections();
  const now = new Date().toISOString();
  return invites
    .find(
      {
        boardId,
        revoked: { $ne: true },
        expiresAt: { $gt: now },
        $or: [{ email: null }, { usedAt: { $in: [null, undefined] } }],
      },
      { projection: { _id: 0 } }
    )
    .sort({ createdAt: -1 })
    .toArray();
}

export async function markInviteUsed(token: string, userId: string): Promise<void> {
  const { invites } = await getCollections();
  await invites.updateOne(
    { token, email: { $ne: null } },
    { $set: { usedAt: new Date().toISOString(), usedByUserId: userId } }
  );
}

export async function revokeInviteById(boardId: string, inviteId: string): Promise<boolean> {
  const { invites } = await getCollections();
  const res = await invites.updateOne({ id: inviteId, boardId }, { $set: { revoked: true } });
  return res.modifiedCount > 0;
}

export async function revokeShareLinksForBoard(boardId: string): Promise<void> {
  const { invites } = await getCollections();
  await invites.updateMany({ boardId, email: null, revoked: { $ne: true } }, { $set: { revoked: true } });
}

// ---------------------------------------------------------------------------
// Archiving & deleting boards (admin only; callers check the role)
// ---------------------------------------------------------------------------

/** Archives or restores a board. Archiving also revokes its invite and share links. */
export async function setBoardArchived(
  boardId: string,
  archived: boolean,
  actorName: string
): Promise<BoardData> {
  const { invites } = await getCollections();
  const now = new Date().toISOString();
  const saved = await updateBoardWithRetry(
    boardId,
    (board) => {
      if (!board) {
        const err = new Error("Board not found") as Error & { status?: number };
        err.status = 404;
        throw err;
      }
      return {
        ...board,
        archived,
        archivedAt: archived ? now : null,
        archivedBy: archived ? actorName : null,
        updatedAt: now,
      };
    },
    { allowArchived: true }
  );
  if (archived) {
    // Share links stay reusable after first use, so revoke every live invite, used or not.
    await invites.updateMany({ boardId, revoked: { $ne: true } }, { $set: { revoked: true } });
  }
  return saved;
}

/**
 * Permanently deletes an archived board: the board document (with all its issues, comments,
 * history and time logs), its invites and notifications, and every user's access to it.
 */
export async function deleteArchivedBoard(boardId: string): Promise<{ cards: number }> {
  const { boards, invites, notifications, users } = await getCollections();
  const board = await boards.findOne({ boardId }, { projection: { _id: 0, archived: 1, cards: 1 } });
  if (!board) {
    const err = new Error("Board not found") as Error & { status?: number };
    err.status = 404;
    throw err;
  }
  if (!board.archived) {
    const err = new Error("Archive the board before deleting it permanently") as Error & { status?: number };
    err.status = 409;
    throw err;
  }

  const res = await boards.deleteOne({ boardId, archived: true });
  if (res.deletedCount !== 1) {
    const err = new Error("Board was restored or changed; nothing was deleted") as Error & { status?: number };
    err.status = 409;
    throw err;
  }

  const affected = await users
    .find({ $or: [{ boardId }, { boardIds: boardId }] }, { projection: { _id: 0, id: 1, boardId: 1, boardIds: 1 } })
    .toArray();
  for (const u of affected) {
    const remaining = (u.boardIds || []).filter((b) => b !== boardId);
    await users.updateOne(
      { id: u.id },
      { $set: { boardIds: remaining, boardId: u.boardId === boardId ? remaining[0] ?? null : u.boardId } }
    );
  }
  await Promise.all([invites.deleteMany({ boardId }), notifications.deleteMany({ boardId })]);
  return { cards: (board.cards || []).length };
}

// ---------------------------------------------------------------------------
// Personal API tokens (for MCP / Claude integration)
// ---------------------------------------------------------------------------

export async function createApiTokenRecord(record: ApiTokenRecord): Promise<void> {
  const { apiTokens } = await getCollections();
  await apiTokens.insertOne(record);
}

export async function listUserApiTokens(
  userId: string
): Promise<Omit<ApiTokenRecord, "tokenHash">[]> {
  const { apiTokens } = await getCollections();
  return apiTokens
    .find({ userId }, { projection: { _id: 0, tokenHash: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function revokeApiToken(userId: string, tokenId: string): Promise<boolean> {
  const { apiTokens } = await getCollections();
  const res = await apiTokens.deleteOne({ id: tokenId, userId });
  return res.deletedCount > 0;
}

export async function findUserByApiTokenHash(tokenHash: string): Promise<StoredUser | null> {
  const { apiTokens, users } = await getCollections();
  const tokenDoc = await apiTokens.findOne({ tokenHash }, { projection: { _id: 0 } });
  if (!tokenDoc) return null;
  const user = await users.findOne(
    { id: tokenDoc.userId, active: { $ne: false } },
    { projection: { _id: 0 } }
  );
  if (!user) return null;
  await apiTokens.updateOne({ id: tokenDoc.id }, { $set: { lastUsedAt: new Date().toISOString() } });
  return user;
}

// ---------------------------------------------------------------------------
// Admin user & board access management
// ---------------------------------------------------------------------------

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
  boardIds: string[];
  active: boolean;
  createdAt: string;
}

export async function listAllUsersForAdmin(): Promise<AdminUserSummary[]> {
  const { users, boards } = await getCollections();
  const [userDocs, boardDocs] = await Promise.all([
    users
      .find({}, { projection: { _id: 0, salt: 0, passwordHash: 0 } })
      .sort({ role: 1, name: 1 })
      .toArray(),
    boards.find({}, { projection: { _id: 0, boardId: 1, members: 1 } }).toArray(),
  ]);

  const memberBoardsByUser = new Map<string, Set<string>>();
  for (const b of boardDocs) {
    for (const m of b.members || []) {
      if (!memberBoardsByUser.has(m.userId)) memberBoardsByUser.set(m.userId, new Set());
      memberBoardsByUser.get(m.userId)!.add(b.boardId);
    }
  }

  return userDocs.map((u) => {
    const ids = new Set<string>(memberBoardsByUser.get(u.id) || []);
    if (u.boardId) ids.add(u.boardId);
    for (const bid of u.boardIds || []) ids.add(bid);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      boardId: u.boardId,
      boardIds: Array.from(ids),
      active: u.active !== false,
      createdAt: u.createdAt,
    };
  });
}

export async function setUserBoardAccess(userId: string, nextBoardIds: string[]): Promise<void> {
  const { users, boards } = await getCollections();
  const user = await users.findOne({ id: userId }, { projection: { _id: 0 } });
  if (!user) {
    const err = new Error("User not found") as Error & { status?: number };
    err.status = 404;
    throw err;
  }

  const targetSet = new Set(nextBoardIds);
  const allBoards = await boards.find({}, { projection: { _id: 0, boardId: 1, members: 1 } }).toArray();

  for (const b of allBoards) {
    const isMember = (b.members || []).some((m) => m.userId === userId);
    const shouldBeMember = targetSet.has(b.boardId);
    if (shouldBeMember && !isMember) {
      await addMemberToBoard(b.boardId, { id: user.id, email: user.email, name: user.name }, "member");
    } else if (!shouldBeMember && isMember) {
      await removeMemberFromBoard(b.boardId, userId);
    }
  }

  const orderedIds = Array.from(targetSet);
  await users.updateOne(
    { id: userId },
    {
      $set: {
        boardId: orderedIds[0] ?? null,
        boardIds: orderedIds,
      },
    }
  );
}

/**
 * Permanently deletes a user account (admin action). Removes them from every board's members,
 * unassigns issues assigned to them, and deletes their API tokens and notifications.
 * Comments and history keep the name they were written under. Returns how many issues were unassigned.
 */
export async function deleteUserAccount(
  userId: string,
  actor: { userId: string; name: string }
): Promise<{ unassignedCards: number }> {
  const { users, boards, apiTokens, notifications } = await getCollections();
  const user = await users.findOne({ id: userId }, { projection: { _id: 0 } });
  if (!user) {
    const err = new Error("User not found") as Error & { status?: number };
    err.status = 404;
    throw err;
  }

  // Board docs that list them as a member or have an issue assigned to them (archived boards included).
  const touched = await boards
    .find(
      { $or: [{ "members.userId": userId }, { "cards.assignee.userId": userId }] },
      { projection: { _id: 0, boardId: 1 } }
    )
    .toArray();

  const now = new Date().toISOString();
  let unassignedCards = 0;
  for (const { boardId } of touched) {
    let unassignedHere = 0;
    await updateBoardWithRetry(
      boardId,
      (board) => {
        if (!board) return board as unknown as BoardData;
        unassignedHere = 0;
        const cards = board.cards.map((c) => {
          if (c.assignee?.userId !== userId) return c;
          unassignedHere++;
          return {
            ...c,
            assignee: null,
            updatedAt: now,
            history: [
              ...(c.history || []),
              {
                id: `hist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
                actorId: actor.userId,
                actorName: actor.name,
                actorRole: "admin" as const,
                action: "assigned",
                details: `Unassigned ${user.name}: their account was deleted`,
                timestamp: now,
              },
            ],
          };
        });
        return {
          ...board,
          updatedAt: now,
          cards,
          members: (board.members || []).filter((m) => m.userId !== userId),
        };
      },
      { allowArchived: true }
    );
    unassignedCards += unassignedHere;
  }

  await Promise.all([apiTokens.deleteMany({ userId }), notifications.deleteMany({ userId })]);
  await users.deleteOne({ id: userId });
  return { unassignedCards };
}
