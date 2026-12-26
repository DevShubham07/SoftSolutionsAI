"use client";

/* What the sidebar and the docs workspace share: the spaces and page tree, and which page the URL names. */

import { useSyncExternalStore } from "react";
import { clearMentions } from "@/components/client/mentions";
import { type Board, type Me, type PageSummary, type Space, api } from "./shared";

export type DocsTree = { user: Me; spaces: Space[]; boards: Board[]; pages: PageSummary[] };

let tree: DocsTree | null = null;
const treeListeners = new Set<() => void>();

function setTree(next: DocsTree | null) {
  tree = next;
  treeListeners.forEach((l) => l());
}

/** Kept between visits, so Docs opens at once and refreshes behind the scenes. */
export async function loadDocsTree(): Promise<void> {
  try {
    setTree(await api<DocsTree>());
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 401 || status === 403) setTree(null);
    throw err;
  }
}

export function updateDocsPages(change: (pages: PageSummary[]) => PageSummary[]) {
  if (tree) setTree({ ...tree, pages: change(tree.pages) });
}

/** On sign-out: the next person on this browser must not see the last one's docs. */
export function clearDocsTree() {
  clearMentions();
  setTree(null);
}

export function useDocsTree(): DocsTree | null {
  return useSyncExternalStore(
    (l) => {
      treeListeners.add(l);
      return () => {
        treeListeners.delete(l);
      };
    },
    () => tree,
    () => null
  );
}

export type DocsPlace = { page?: string | null; space?: string | null };

const urlListeners = new Set<() => void>();

/** Points the URL at a docs place without loading a route. `set` adds the host page's own parameters. */
export function pushDocsUrl(to: DocsPlace, set: Record<string, string> = {}) {
  const params = new URLSearchParams(window.location.search);
  for (const key of ["page", "space", "cardId", "commentId"]) params.delete(key);
  for (const [key, value] of Object.entries(set)) params.set(key, value);
  if (to.page) params.set("page", to.page);
  else if (to.space) params.set("space", to.space);
  const next = `${window.location.pathname}?${params.toString()}`;
  if (next !== `${window.location.pathname}${window.location.search}`) {
    // "entry" is the board page's mark for its own history steps.
    window.history.pushState({ portal: "entry" }, "", next);
  }
  urlListeners.forEach((l) => l());
}

export function useDocsUrl(): { page: string | null; space: string | null } {
  const search = useSyncExternalStore(
    (l) => {
      urlListeners.add(l);
      window.addEventListener("popstate", l);
      return () => {
        urlListeners.delete(l);
        window.removeEventListener("popstate", l);
      };
    },
    () => window.location.search,
    () => ""
  );
  const params = new URLSearchParams(search);
  return { page: params.get("page"), space: params.get("space") };
}

/** What the page around the docs workspace can ask of it. */
export type DocsHandle = {
  /** False when the person wants to keep writing. */
  leave: () => boolean;
  go: (to: DocsPlace) => void;
  create: () => void;
};
