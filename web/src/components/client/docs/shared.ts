/* Types and small helpers shared by the docs screens (types mirror lib/docs-storage, which is server-only). */

export type Author = { id: string; name: string };
export type Space = {
  spaceId: string;
  name: string;
  description: string;
  /** Set: only people on this board can open it. */
  boardId?: string | null;
  createdBy: Author;
  createdAt: string;
};
export type Board = { boardId: string; clientName: string };
export type PageSummary = {
  pageId: string;
  spaceId: string;
  parentId: string | null;
  title: string;
  version: number;
  updatedBy: Author;
  updatedAt: string;
  starred: boolean;
  excerpt: string;
  cover: string | null;
};
export type Comment = { id: string; author: Author; body: string; createdAt: string };
export type Page = Omit<PageSummary, "starred" | "excerpt" | "cover"> & {
  body: string;
  createdBy: Author;
  createdAt: string;
  comments: Comment[];
};
export type VersionMeta = { version: number; title: string; editedBy: Author; editedAt: string; restoredFrom?: number };
export type Version = VersionMeta & { body: string };
export type SearchHit = { pageId: string; spaceId: string; title: string; snippet: string; updatedAt: string };
export type Me = { id: string; name: string; role: "admin" | "member" };

export function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function fullDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export async function api<T>(init?: { method?: "POST"; body?: unknown; query?: string }): Promise<T> {
  const res = await fetch(`/api/docs${init?.query ?? ""}`, {
    method: init?.method ?? "GET",
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(json.error || "Request failed"), { status: res.status, data: json });
  return json;
}


/**
 * Ticks or clears the nth checkbox of a page, changing nothing else in its text.
 * Returns null when the text and the page on screen don't have the same checkboxes.
 */
export function setTask(body: string, index: number, total: number, checked: boolean): string | null {
  let fence: string | null = null;
  let seen = 0;
  const lines = body.split("\n").map((line) => {
    const mark = /^\s*(?:> ?)*\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && (!fence || (mark[0] === fence[0] && mark.length >= fence.length))) {
      fence = fence ? null : mark;
      return line;
    }
    const box = fence ? null : /^((?:> ?|\s)*(?:[-*+]|\d+\.)\s+\[)[ xX](\](?:\s|$).*)$/.exec(line);
    if (!box) return line;
    return seen++ === index ? `${box[1]}${checked ? "x" : " "}${box[2]}` : line;
  });
  return seen === total ? lines.join("\n") : null;
}

export const btn =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 text-[13px] font-medium text-[#27272A] transition hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-[13px] font-medium text-white transition hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50";
export const iconBtn =
  "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#E4E4E7] hover:text-[#09090B]";
export const input =
  "h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-[16px] text-[#09090B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#18181B] sm:text-[14px]";

export const STARTER_SPACES = ["Team SOPs", "Engineering", "Client handovers"];
