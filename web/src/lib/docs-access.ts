import { listUserBoards } from "@/lib/client-storage";
import { type DocPage, type DocSpace, getDocPage, listAssetSpaces, listDocSpaces } from "@/lib/docs-storage";

/**
 * What one person may open in Docs. A space linked to a board is for the people on that board;
 * other spaces are for the whole team. Admins open everything, as with boards. If the board is
 * archived or deleted, only admins are left: a private space never turns public by itself.
 */
export async function docsFor(user: { userId: string; role: "admin" | "member" | "client"; boardId: string | null }) {
  const [all, boards] = await Promise.all([listDocSpaces(), listUserBoards(user)]);
  const mine = new Set(boards.map((b) => b.boardId));
  const spaces = all.filter((s) => !s.boardId || user.role === "admin" || mine.has(s.boardId));
  const byId = new Map(spaces.map((s) => [s.spaceId, s]));

  return {
    /** The spaces they may open. */
    spaces,
    spaceIds: [...byId.keys()],
    /** The boards they are on, which are the ones they may link a space to. */
    boards,
    space: (spaceId: string): DocSpace | null => byId.get(spaceId) ?? null,
    /** Null when the page doesn't exist, and the same when it isn't theirs to know about. */
    page: async (pageId: string): Promise<DocPage | null> => {
      const page = await getDocPage(pageId);
      return page && byId.has(page.spaceId) ? page : null;
    },
    /** An image is as private as the pages it is on. One not on a page yet is its uploader's. */
    canSeeAsset: async (assetId: string, uploadedBy: string): Promise<boolean> => {
      if (user.role === "admin" || uploadedBy === user.userId || spaces.length === all.length) return true;
      return (await listAssetSpaces(assetId)).some((id) => byId.has(id));
    },
  };
}
