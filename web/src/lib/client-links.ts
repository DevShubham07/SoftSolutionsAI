/** Helpers for portal links that must survive the sign-in redirect and work for any role. */

/** Login URL that sends the user back to the current page (with its query) after signing in. */
export function loginHrefForCurrentPage(): string {
  if (typeof window === "undefined") return "/client";
  const here = `${window.location.pathname}${window.location.search}`;
  return `/client?next=${encodeURIComponent(here)}`;
}

/** Accepts only same-site portal paths, so ?next= can't be used as an open redirect. */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/client/") || raw.startsWith("//") || raw.includes("\\")) return null;
  return raw;
}

/**
 * Shareable link to an issue (optionally a comment). Points at the board page, which every
 * board member can open; admins can open any board from there too.
 */
export function issueShareUrl(boardId: string, cardId: string, commentId?: string): string {
  const url = new URL("/client/board", window.location.origin);
  url.searchParams.set("boardId", boardId);
  url.searchParams.set("view", "kanban");
  url.searchParams.set("cardId", cardId);
  if (commentId) url.searchParams.set("commentId", commentId);
  return url.toString();
}
