import { NextResponse, after } from "next/server";
import { getSessionFromCookies, type SessionUser } from "@/lib/client-auth";
import { listAssignableUsers } from "@/lib/client-storage";
import { docsFor } from "@/lib/docs-access";
import { mentionedByName, mentionedInDoc } from "@/lib/mentions";
import { notifyDocMentions } from "@/lib/notify";
import { isStaff } from "@/lib/roles";
import {
  DOC_ASSET_MAX_BYTES,
  DOC_BODY_MAX,
  DOC_COMMENT_MAX,
  DOC_SPACE_NAME_MAX,
  DOC_TITLE_MAX,
  addDocComment,
  archiveDocPageTree,
  createDocPage,
  createDocSpace,
  deleteDocComment,
  archiveDocSpace,
  getDocAsset,
  getDocPage,
  getDocVersion,
  listDocPageSummaries,
  listDocVersions,
  makeDocId,
  moveDocPage,
  saveDocAsset,
  saveDocPage,
  searchDocPages,
  setDocStar,
  updateDocSpace,
  type DocAuthor,
  type DocPage,
} from "@/lib/docs-storage";

/*
 * Team docs API. Staff only (admin + team members); clients get 403. Spaces linked to a board someone
 * isn't on, and everything in them, answer 404 like things that don't exist.
 *   GET  /api/docs                      spaces + page tree (no text)
 *   GET  /api/docs?pageId=…             one page with comments and its version list
 *   GET  /api/docs?pageId=…&version=n   one old version's text
 *   GET  /api/docs?q=…                  search
 *   GET  /api/docs?asset=…              an uploaded image (artifact thumbnails)
 *   POST /api/docs  { action, … }       every change (see the switch below)
 */

type Staff = SessionUser & { role: "admin" | "member" };

async function requireStaff(): Promise<Staff | NextResponse> {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!isStaff(session.role)) return NextResponse.json({ error: "Docs are for the team only" }, { status: 403 });
  return session as Staff;
}

const author = (s: SessionUser): DocAuthor => ({ id: s.userId, name: s.name });
/** A page as the browser gets it: without the list of who starred it. */
const publicPage = (page: DocPage) => ({ ...page, starredBy: undefined });
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function GET(request: Request) {
  const session = await requireStaff();
  if (session instanceof NextResponse) return session;

  try {
    const { searchParams } = new URL(request.url);
    const pageId = searchParams.get("pageId");
    const q = searchParams.get("q");
    const assetId = searchParams.get("asset");
    const docs = await docsFor(session);

    if (assetId) {
      const asset = await getDocAsset(assetId);
      if (!asset || !(await docs.canSeeAsset(assetId, asset.uploadedBy))) return bad("Image not found", 404);
      return new NextResponse(new Uint8Array(asset.data), {
        headers: {
          "Content-Type": asset.contentType,
          // Assets never change once uploaded; private because only signed-in staff may see them.
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (q !== null) {
      return NextResponse.json({ results: await searchDocPages(q, docs.spaceIds) });
    }

    if (pageId) {
      const page = await docs.page(pageId);
      if (!page) return bad("Page not found. It may have been deleted, or you may not have access to it.", 404);
      const versionParam = searchParams.get("version");
      if (versionParam) {
        const version = await getDocVersion(pageId, Number(versionParam));
        if (!version) return bad("That version doesn't exist", 404);
        return NextResponse.json({ version });
      }
      return NextResponse.json({ page: publicPage(page), versions: await listDocVersions(pageId) });
    }

    const summaries = await listDocPageSummaries(docs.spaceIds);
    // Who else starred a page is nobody's business: send only whether you did.
    const pages = summaries.map(({ starredBy, ...p }) => ({ ...p, starred: Boolean(starredBy?.includes(session.userId)) }));
    return NextResponse.json({
      user: { id: session.userId, name: session.name, role: session.role },
      spaces: docs.spaces,
      boards: docs.boards,
      pages,
    });
  } catch (err) {
    console.error("docs GET failed", err);
    return bad("Couldn't load docs. Try again in a moment.", 500);
  }
}

export async function POST(request: Request) {
  const session = await requireStaff();
  if (session instanceof NextResponse) return session;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return bad("Invalid request");
  }
  const action = str(body.action);
  const now = new Date().toISOString();
  const me = author(session);
  let docs: Awaited<ReturnType<typeof docsFor>>;
  try {
    docs = await docsFor(session);
  } catch (err) {
    console.error(`docs ${action} failed`, err);
    return bad("Something went wrong. Try again.", 500);
  }
  /** Tells the people mentioned who can open the page, once the answer is on its way. */
  const notifyMentioned = (page: DocPage, userIds: string[], comment?: string) => {
    if (userIds.length === 0) return;
    const origin = new URL(request.url).origin;
    after(async () => {
      const space = docs.space(page.spaceId);
      if (space) await notifyDocMentions({ page, space, actor: me, userIds, comment, origin });
    });
  };

  try {
    // Every action on a page or space stops here if it isn't one this person may open.
    if (body.spaceId && !docs.space(str(body.spaceId))) return bad("Space not found", 404);
    if (body.pageId && !(await docs.page(str(body.pageId)))) {
      return bad("Page not found. It may have been deleted, or you may not have access to it.", 404);
    }

    switch (action) {
      case "createSpace": {
        const name = str(body.name).trim().slice(0, DOC_SPACE_NAME_MAX);
        if (!name) return bad("Give the space a name");
        const boardId = str(body.boardId) || null;
        if (boardId && !docs.boards.some((b) => b.boardId === boardId)) return bad("Board not found", 404);
        const space = {
          spaceId: makeDocId("space"),
          name,
          description: str(body.description).trim().slice(0, 300),
          boardId,
          createdBy: me,
          createdAt: now,
        };
        await createDocSpace(space);
        return NextResponse.json({ space });
      }

      case "updateSpace": {
        const space = docs.space(str(body.spaceId));
        if (!space) return bad("Space not found", 404);
        if (session.role !== "admin" && space.createdBy.id !== session.userId) {
          return bad("Only an admin or the person who made the space can change it", 403);
        }
        const boardId = str(body.boardId) || null;
        if (boardId && boardId !== space.boardId && !docs.boards.some((b) => b.boardId === boardId)) {
          return bad("Board not found", 404);
        }
        const name = str(body.name).trim().slice(0, DOC_SPACE_NAME_MAX);
        if (!name) return bad("Give the space a name");
        const ok = await updateDocSpace(space.spaceId, {
          name,
          description: str(body.description).trim().slice(0, 300),
          boardId,
        });
        return ok ? NextResponse.json({ ok: true }) : bad("Space not found", 404);
      }

      case "deleteSpace": {
        if (session.role !== "admin") return bad("Only an admin can delete a space", 403);
        const res = await archiveDocSpace(str(body.spaceId), Number(body.seenPages) || 0);
        if (res === "more_pages") return bad("Pages were added to this space. Reload and check them first.", 409);
        return res === "deleted" ? NextResponse.json({ ok: true }) : bad("Space not found", 404);
      }

      case "createPage": {
        const spaceId = str(body.spaceId);
        if (!docs.space(spaceId)) return bad("Space not found", 404);
        const parentId = str(body.parentId) || null;
        if (parentId) {
          const parent = await getDocPage(parentId);
          if (!parent || parent.spaceId !== spaceId) return bad("Parent page not found", 404);
        }
        if (str(body.body).length > DOC_BODY_MAX) return bad("This page is too long to save. Split it into sub-pages.");
        const page = {
          pageId: makeDocId("page"),
          spaceId,
          parentId,
          title: str(body.title).trim().slice(0, DOC_TITLE_MAX) || "Untitled",
          body: str(body.body),
          version: 1,
          createdBy: me,
          createdAt: now,
          updatedBy: me,
          updatedAt: now,
          comments: [],
        };
        await createDocPage(page);
        notifyMentioned(page, mentionedInDoc(page.body));
        return NextResponse.json({ page });
      }

      case "savePage": {
        const title = str(body.title).trim().slice(0, DOC_TITLE_MAX) || "Untitled";
        const text = str(body.body);
        if (text.length > DOC_BODY_MAX) return bad("This page is too long to save. Split it into sub-pages.");
        const mentioned = mentionedInDoc(text);
        const before = mentioned.length ? await getDocPage(str(body.pageId)) : null;
        const res = await saveDocPage(str(body.pageId), Number(body.baseVersion), { title, body: text }, me);
        if (res.status === "missing") return bad("Page not found. It may have been deleted.", 404);
        if (res.status === "conflict") {
          return NextResponse.json(
            { error: `${res.page.updatedBy.name} saved this page while you were editing.`, page: publicPage(res.page) },
            { status: 409 }
          );
        }
        // Only people this edit added: the others already heard.
        const known = new Set(mentionedInDoc(before?.body ?? ""));
        notifyMentioned(res.page, mentioned.filter((id) => !known.has(id)));
        return NextResponse.json({ page: publicPage(res.page) });
      }

      case "restoreVersion": {
        const pageId = str(body.pageId);
        const old = await getDocVersion(pageId, Number(body.version));
        if (!old) return bad("That version doesn't exist", 404);
        const res = await saveDocPage(pageId, Number(body.baseVersion), { title: old.title, body: old.body }, me, old.version);
        if (res.status === "missing") return bad("Page not found", 404);
        if (res.status === "conflict") return bad("The page changed while you were looking. Reload and try again.", 409);
        return NextResponse.json({ page: publicPage(res.page) });
      }

      case "setStar": {
        const ok = await setDocStar(str(body.pageId), session.userId, body.starred === true);
        return ok ? NextResponse.json({ ok: true }) : bad("Page not found", 404);
      }

      case "movePage": {
        const res = await moveDocPage(str(body.pageId), str(body.parentId) || null);
        if (res === "cycle") return bad("A page can't go inside one of its own sub-pages");
        return res === "moved" ? NextResponse.json({ ok: true }) : bad("Page not found", 404);
      }

      case "deletePage": {
        const page = await getDocPage(str(body.pageId));
        if (!page) return bad("Page not found", 404);
        if (session.role !== "admin" && page.createdBy.id !== session.userId) {
          return bad("Only an admin or the page's author can delete it", 403);
        }
        const count = await archiveDocPageTree(page.pageId);
        return NextResponse.json({ ok: true, deleted: count });
      }

      case "uploadAsset": {
        const m = str(body.dataUrl).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return bad("Use a JPEG, PNG or WebP image");
        const data = Buffer.from(m[2], "base64");
        if (!data.length) return bad("That image is empty");
        if (data.length > DOC_ASSET_MAX_BYTES) return bad("That image is too large. Try a smaller screenshot.");
        const assetId = makeDocId("asset");
        await saveDocAsset({
          assetId,
          contentType: m[1] as "image/jpeg" | "image/png" | "image/webp",
          data,
          bytes: data.length,
          uploadedBy: me,
          createdAt: now,
        });
        return NextResponse.json({ assetId, url: `/api/docs?asset=${assetId}` });
      }

      case "addComment": {
        const text = str(body.body).trim();
        if (!text) return bad("Write a comment first");
        if (text.length > DOC_COMMENT_MAX) return bad("That comment is too long");
        const comment = { id: makeDocId("dcmt"), author: me, body: text, createdAt: now };
        const ok = await addDocComment(str(body.pageId), comment);
        if (!ok) return bad("Page not found", 404);
        if (text.includes("@")) {
          const [page, users] = await Promise.all([
            getDocPage(str(body.pageId)).catch(() => null),
            listAssignableUsers().catch(() => []),
          ]);
          if (page) notifyMentioned(page, mentionedByName(text, users), text);
        }
        return NextResponse.json({ comment });
      }

      case "deleteComment": {
        const ok = await deleteDocComment(
          str(body.pageId),
          str(body.commentId),
          session.role === "admin" ? null : session.userId
        );
        return ok ? NextResponse.json({ ok: true }) : bad("Comment not found, or it isn't yours", 404);
      }

      default:
        return bad("Unknown action");
    }
  } catch (err) {
    console.error(`docs ${action} failed`, err);
    return bad("Something went wrong. Try again.", 500);
  }
}
