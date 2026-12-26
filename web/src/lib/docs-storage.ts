import crypto from "crypto";
import type { Collection, Db } from "mongodb";
import { getDb } from "@/lib/mongodb";

/*
 * Team docs (the portal's wiki): spaces hold a tree of pages. Every save keeps the previous text as a
 * version, so any edit can be looked at again and restored. Staff only (admin + team), and some spaces
 * only for one board's people: the API routes and the MCP tools enforce that with docs-access, not here.
 */

export interface DocAuthor {
  id: string;
  name: string;
}

export interface DocSpace {
  spaceId: string;
  name: string;
  description: string;
  /** Set: only for people on this board. Not set: for the whole team. */
  boardId?: string | null;
  createdBy: DocAuthor;
  createdAt: string;
  archived?: boolean;
}

export interface DocComment {
  id: string;
  author: DocAuthor;
  body: string;
  createdAt: string;
}

export interface DocPage {
  pageId: string;
  spaceId: string;
  parentId: string | null;
  title: string;
  body: string;
  /** Bumped on every save; the client sends the one it edited so a stale save is refused, not merged. */
  version: number;
  createdBy: DocAuthor;
  createdAt: string;
  updatedBy: DocAuthor;
  updatedAt: string;
  comments: DocComment[];
  /** Ids of the people who starred the page. */
  starredBy?: string[];
  archived?: boolean;
}

/** One saved state of a page (the current one included). */
export interface DocVersion {
  pageId: string;
  version: number;
  title: string;
  body: string;
  editedBy: DocAuthor;
  editedAt: string;
  /** Set when this version was made by restoring an older one. */
  restoredFrom?: number;
}

/** Page without its text and comments, for the sidebar tree and the home tiles. */
export type DocPageSummary = Pick<
  DocPage,
  "pageId" | "spaceId" | "parentId" | "title" | "version" | "updatedBy" | "updatedAt" | "starredBy"
> & {
  /** The start of the text, without formatting. */
  excerpt: string;
  /** Id of the first uploaded picture on the page, if any. */
  cover: string | null;
};

/** Markdown to one line of plain text, for tiles and search results. */
export function docPlainText(md: string): string {
  return md
    .replace(/^> ?\[!\w+\].*$/gm, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s*)?/gm, "")
    .replace(/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+.*$/gm, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!|~<>])/g, "$1")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/[#*`>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const DOC_TITLE_MAX = 200;
export const DOC_BODY_MAX = 200_000;
export const DOC_COMMENT_MAX = 5_000;
export const DOC_SPACE_NAME_MAX = 80;

/** An image used in docs, such as an artifact card's thumbnail. Stored inline: they are shrunk before upload. */
export interface DocAsset {
  assetId: string;
  contentType: "image/jpeg" | "image/png" | "image/webp";
  data: Buffer;
  bytes: number;
  uploadedBy: DocAuthor;
  createdAt: string;
}

export const DOC_ASSET_MAX_BYTES = 700_000;

export function makeDocId(prefix: "space" | "page" | "dcmt" | "asset"): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
}

let indexesPromise: Promise<void> | null = null;

async function ensureIndexes(db: Db): Promise<void> {
  if (!indexesPromise) {
    indexesPromise = (async () => {
      await db.collection<DocSpace>("doc_spaces").createIndex({ spaceId: 1 }, { unique: true });
      await db.collection<DocPage>("doc_pages").createIndex({ pageId: 1 }, { unique: true });
      await db.collection<DocPage>("doc_pages").createIndex({ spaceId: 1, parentId: 1 });
      await db.collection<DocVersion>("doc_versions").createIndex({ pageId: 1, version: -1 }, { unique: true });
      await db.collection<DocAsset>("doc_assets").createIndex({ assetId: 1 }, { unique: true });
    })().catch((err) => {
      indexesPromise = null;
      throw err;
    });
  }
  await indexesPromise;
}

async function collections(): Promise<{
  spaces: Collection<DocSpace>;
  pages: Collection<DocPage>;
  versions: Collection<DocVersion>;
  assets: Collection<DocAsset>;
}> {
  const db = await getDb();
  await ensureIndexes(db);
  return {
    spaces: db.collection<DocSpace>("doc_spaces"),
    pages: db.collection<DocPage>("doc_pages"),
    versions: db.collection<DocVersion>("doc_versions"),
    assets: db.collection<DocAsset>("doc_assets"),
  };
}

const NO_ID = { projection: { _id: 0 } } as const;

export async function listDocSpaces(): Promise<DocSpace[]> {
  const { spaces } = await collections();
  return spaces.find({ archived: { $ne: true } }, NO_ID).sort({ createdAt: 1 }).toArray();
}

export async function getDocSpace(spaceId: string): Promise<DocSpace | null> {
  const { spaces } = await collections();
  return spaces.findOne({ spaceId, archived: { $ne: true } }, NO_ID);
}

export async function createDocSpace(space: DocSpace): Promise<void> {
  const { spaces } = await collections();
  await spaces.insertOne({ ...space });
}

export async function updateDocSpace(
  spaceId: string,
  next: Pick<DocSpace, "name" | "description" | "boardId">
): Promise<boolean> {
  const { spaces } = await collections();
  const res = await spaces.updateOne({ spaceId, archived: { $ne: true } }, { $set: next });
  return res.matchedCount > 0;
}

/**
 * Hides a space and all its pages; like deleted pages, they stay in the database.
 * `seenPages` is how many pages the person was told about: more than that means someone added one since.
 */
export async function archiveDocSpace(spaceId: string, seenPages: number): Promise<"deleted" | "more_pages" | "missing"> {
  const { spaces, pages } = await collections();
  if (!(await spaces.findOne({ spaceId, archived: { $ne: true } }))) return "missing";
  const live = { spaceId, archived: { $ne: true } };
  if ((await pages.countDocuments(live)) > seenPages) return "more_pages";
  // Pages first: if this stops halfway, the space is still there to delete again.
  await pages.updateMany(live, { $set: { archived: true } });
  await spaces.updateOne({ spaceId }, { $set: { archived: true } });
  return "deleted";
}

export async function listDocPageSummaries(spaceIds: string[]): Promise<DocPageSummary[]> {
  const { pages } = await collections();
  // Only the start of each text leaves the database, so long pages don't slow the list down.
  const found = await pages
    .aggregate<Omit<DocPageSummary, "excerpt" | "cover"> & { start: string; picture: { match: string } | null }>([
      { $match: { archived: { $ne: true }, spaceId: { $in: spaceIds } } },
      { $sort: { createdAt: 1 } },
      {
        $project: {
          _id: 0,
          pageId: 1,
          spaceId: 1,
          parentId: 1,
          title: 1,
          version: 1,
          updatedBy: 1,
          updatedAt: 1,
          starredBy: 1,
          start: { $substrCP: ["$body", 0, 600] },
          picture: { $regexFind: { input: "$body", regex: "asset_[A-Za-z0-9_]+" } },
        },
      },
    ])
    .toArray();
  return found.map(({ start, picture, ...page }) => ({
    ...page,
    excerpt: docPlainText(start).slice(0, 220),
    cover: picture?.match ?? null,
  }));
}

export async function setDocStar(pageId: string, userId: string, starred: boolean): Promise<boolean> {
  const { pages } = await collections();
  const res = await pages.updateOne(
    { pageId, archived: { $ne: true } },
    starred ? { $addToSet: { starredBy: userId } } : { $pull: { starredBy: userId } }
  );
  return res.matchedCount > 0;
}

export async function getDocPage(pageId: string): Promise<DocPage | null> {
  const { pages } = await collections();
  return pages.findOne({ pageId, archived: { $ne: true } }, NO_ID);
}

export async function createDocPage(page: DocPage): Promise<void> {
  const { pages, versions } = await collections();
  await pages.insertOne({ ...page });
  await versions.insertOne({
    pageId: page.pageId,
    version: page.version,
    title: page.title,
    body: page.body,
    editedBy: page.updatedBy,
    editedAt: page.updatedAt,
  });
}

/**
 * Saves new text as the next version. Refused (returns "conflict") when someone else saved since
 * `baseVersion`, so two people editing the same page never silently overwrite each other.
 */
export async function saveDocPage(
  pageId: string,
  baseVersion: number,
  next: { title: string; body: string },
  author: DocAuthor,
  restoredFrom?: number
): Promise<{ status: "saved"; page: DocPage } | { status: "conflict"; page: DocPage } | { status: "missing" }> {
  const { pages, versions } = await collections();
  const now = new Date().toISOString();
  const updated = await pages.findOneAndUpdate(
    { pageId, version: baseVersion, archived: { $ne: true } },
    {
      $set: { title: next.title, body: next.body, updatedBy: author, updatedAt: now },
      $inc: { version: 1 },
    },
    { returnDocument: "after", projection: { _id: 0 } }
  );
  if (!updated) {
    const current = await getDocPage(pageId);
    return current ? { status: "conflict", page: current } : { status: "missing" };
  }
  await versions.insertOne({
    pageId,
    version: updated.version,
    title: updated.title,
    body: updated.body,
    editedBy: author,
    editedAt: now,
    ...(restoredFrom !== undefined ? { restoredFrom } : {}),
  });
  return { status: "saved", page: updated };
}

/** Moves a page under another parent (or to the top of its space). Refuses cycles. */
export async function moveDocPage(pageId: string, parentId: string | null): Promise<"moved" | "cycle" | "missing"> {
  const { pages } = await collections();
  const page = await getDocPage(pageId);
  if (!page) return "missing";
  if (parentId) {
    let cursor: string | null = parentId;
    for (let guard = 0; cursor && guard < 200; guard++) {
      if (cursor === pageId) return "cycle";
      const parent: DocPage | null = await getDocPage(cursor);
      if (!parent || parent.spaceId !== page.spaceId) return "missing";
      cursor = parent.parentId;
    }
  }
  await pages.updateOne({ pageId }, { $set: { parentId } });
  return "moved";
}

/** Archives a page and every page under it. Versions are kept. */
export async function archiveDocPageTree(pageId: string): Promise<number> {
  const { pages } = await collections();
  const ids = [pageId];
  for (let i = 0; i < ids.length && ids.length < 5000; i++) {
    const kids = await pages.find({ parentId: ids[i], archived: { $ne: true } }, { projection: { pageId: 1 } }).toArray();
    ids.push(...kids.map((k) => k.pageId));
  }
  const res = await pages.updateMany({ pageId: { $in: ids } }, { $set: { archived: true } });
  return res.modifiedCount;
}

export async function addDocComment(pageId: string, comment: DocComment): Promise<boolean> {
  const { pages } = await collections();
  const res = await pages.updateOne({ pageId, archived: { $ne: true } }, { $push: { comments: comment } });
  return res.matchedCount > 0;
}

export async function deleteDocComment(pageId: string, commentId: string, userId: string | null): Promise<boolean> {
  const { pages } = await collections();
  const match = userId ? { id: commentId, "author.id": userId } : { id: commentId };
  const res = await pages.updateOne({ pageId }, { $pull: { comments: match } });
  return res.modifiedCount > 0;
}

/** Newest first, without the text. */
export async function listDocVersions(pageId: string): Promise<Omit<DocVersion, "body">[]> {
  const { versions } = await collections();
  return versions
    .find({ pageId }, { projection: { _id: 0, body: 0 } })
    .sort({ version: -1 })
    .limit(200)
    .toArray();
}

export async function getDocVersion(pageId: string, version: number): Promise<DocVersion | null> {
  const { versions } = await collections();
  return versions.findOne({ pageId, version }, NO_ID);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface DocSearchHit {
  pageId: string;
  spaceId: string;
  title: string;
  snippet: string;
  updatedAt: string;
}

/** Case-insensitive search over titles and text. Title matches come first. */
export async function searchDocPages(query: string, spaceIds: string[], limit = 30): Promise<DocSearchHit[]> {
  const q = query.trim().slice(0, 100);
  if (!q) return [];
  const { pages } = await collections();
  // Page text is Markdown, where the editor writes "snake\\_case" and "&lt;": match those for what was typed.
  const entities: Record<string, string> = { "<": "(?:<|&lt;)", ">": "(?:>|&gt;)", "&": "&(?:amp;)?" };
  const re = new RegExp(
    [...q].map((c) => entities[c] ?? (/[\w\s]/.test(c) && c !== "_" ? c : `\\\\?${escapeRegex(c)}`)).join(""),
    "iu"
  );
  const found = await pages
    .find(
      { archived: { $ne: true }, spaceId: { $in: spaceIds }, $or: [{ title: re }, { body: re }] },
      { projection: { _id: 0, pageId: 1, spaceId: 1, title: 1, body: 1, updatedAt: 1 } }
    )
    .limit(200)
    .toArray();
  return found
    .map((p) => {
      const i = p.body.search(re);
      const raw = i < 0 ? p.body.slice(0, 160) : p.body.slice(Math.max(0, i - 60), i + 120);
      const snippet = docPlainText(raw);
      return { pageId: p.pageId, spaceId: p.spaceId, title: p.title, snippet, updatedAt: p.updatedAt, titleHit: re.test(p.title) };
    })
    .sort((a, b) => Number(b.titleHit) - Number(a.titleHit) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit)
    .map((hit) => ({
      pageId: hit.pageId,
      spaceId: hit.spaceId,
      title: hit.title,
      snippet: hit.snippet,
      updatedAt: hit.updatedAt,
    }));
}

export async function saveDocAsset(asset: DocAsset): Promise<void> {
  const { assets } = await collections();
  await assets.insertOne({ ...asset });
}

export async function getDocAsset(assetId: string): Promise<{ contentType: string; data: Buffer; uploadedBy: string } | null> {
  const { assets } = await collections();
  const found = await assets.findOne({ assetId }, { projection: { _id: 0, contentType: 1, data: 1, uploadedBy: 1 } });
  if (!found) return null;
  // The driver hands stored binary back as a BSON Binary, not a Buffer.
  const raw = found.data as unknown as { buffer?: Uint8Array } | Buffer;
  const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer ?? new Uint8Array());
  return { contentType: found.contentType, data, uploadedBy: found.uploadedBy.id };
}

/** The spaces of every page that shows an image now or did in an earlier version. */
export async function listAssetSpaces(assetId: string): Promise<string[]> {
  const { pages, versions } = await collections();
  const pageIds = await versions.distinct("pageId", { body: new RegExp(`${escapeRegex(assetId)}(?![A-Za-z0-9_])`) });
  return pages.distinct("spaceId", { pageId: { $in: pageIds }, archived: { $ne: true } });
}
