import { Collection, Db } from "mongodb";
import { getDb } from "@/lib/mongodb";

export const DEFAULT_LISTS = ["To do", "In progress", "In review", "Done"] as const;
export const LISTS = DEFAULT_LISTS;
export type BoardList = string;

export interface CardComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "admin" | "client";
  body: string;
  createdAt: string;
  /** Set on replies: the id of the top-level comment this reply belongs to. */
  parentId?: string | null;
}

export interface CardHistory {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: "admin" | "client";
  action: string;
  details: string;
  timestamp: string;
}

export interface CardWorklog {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "admin" | "client";
  timeSpentMinutes: number;
  workDate: string;
  note: string;
  createdAt: string;
}

export interface CardAssignee {
  userId: string;
  name: string;
  role: "admin" | "client";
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
  createdBy: string;
  createdByRole?: "admin" | "client";
  createdAt: string;
  updatedAt: string;
  comments: CardComment[];
  history: CardHistory[];
  worklogs?: CardWorklog[];
}

export interface BoardData {
  boardId: string;
  clientName: string;
  updatedAt: string;
  version?: number;
  lists: string[];
  cards: BoardCard[];
}

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "client";
  boardId: string | null;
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
  email: boolean;
  telegram: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = { email: true, telegram: true };

export interface AssignableUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
  boardId: string | null;
}

let indexesPromise: Promise<void> | null = null;

async function ensureIndexes(db: Db): Promise<void> {
  if (!indexesPromise) {
    indexesPromise = (async () => {
      await db.collection<StoredUser>("users").createIndex({ email: 1 }, { unique: true });
      await db.collection<BoardData>("boards").createIndex({ boardId: 1 }, { unique: true });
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
}> {
  const db = await getDb();
  await ensureIndexes(db);
  return {
    users: db.collection<StoredUser>("users"),
    boards: db.collection<BoardData>("boards"),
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
  const { users } = await getCollections();
  const filter = boardId
    ? {
        active: { $ne: false },
        $or: [{ role: "admin" as const }, { role: "client" as const, boardId }],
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
    .find({}, { projection: { _id: 0, boardId: 1, clientName: 1 } })
    .sort({ clientName: 1 })
    .toArray();

  if (boardDocs.length > 0) {
    return boardDocs.map((b) => ({ boardId: b.boardId, clientName: b.clientName }));
  }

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

export async function listAllBoards(): Promise<BoardData[]> {
  const { boards } = await getCollections();
  return boards.find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray();
}

export async function isBoardIdTaken(boardId: string): Promise<boolean> {
  const { boards } = await getCollections();
  const existing = await boards.findOne({ boardId }, { projection: { _id: 1 } });
  return Boolean(existing);
}

export async function getBoard(boardId: string): Promise<BoardData | null> {
  const { boards } = await getCollections();
  return boards.findOne({ boardId }, { projection: { _id: 0 } });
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
  mutator: (current: BoardData | null) => BoardData | Promise<BoardData>
): Promise<BoardData> {
  const { boards } = await getCollections();
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const current = await boards.findOne({ boardId }, { projection: { _id: 0 } });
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

/** Active users matching the given ids, plus every active admin when includeAdmins is set. */
export async function listNotificationUsers(
  ids: string[],
  includeAdmins: boolean
): Promise<StoredUser[]> {
  const { users } = await getCollections();
  const or: Record<string, unknown>[] = [];
  if (ids.length > 0) or.push({ id: { $in: ids } });
  if (includeAdmins) or.push({ role: "admin" });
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
