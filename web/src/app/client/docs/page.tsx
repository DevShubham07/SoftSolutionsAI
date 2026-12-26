"use client";

import {
  BookOpen,
  ChartColumn,
  ChevronDown,
  ChevronRight,
  Copy,
  FolderInput,
  History,
  LayoutDashboard,
  Link2,
  ListTodo,
  LogOut,
  Menu,
  MoreHorizontal,
  PencilLine,
  Plus,
  RotateCcw,
  Search,
  SquareKanban,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminNav, DocsNavLink, DocsSpacesMenu, SpaceBadge, boardHref, itemClass, setDocsSpacesOpen } from "@/components/client/admin-nav";
import { Avatar, BoardSkeleton, BrandMark, EmptyState, SidebarHeading, initials } from "@/components/client/board-ui";
import { ConfirmDialog, CreateDialog, MoveDialog, SpaceDialog } from "@/components/client/docs/dialogs";
import type { DocHeading } from "@/components/client/docs/doc-editor";
import { DocsHome, PageIcon, SearchResults, SpaceHome } from "@/components/client/docs/home";
import { CommentsPanel, HistoryPanel, OnThisPage } from "@/components/client/docs/page-parts";
import {
  type Me,
  type Page,
  type PageSummary,
  type SearchHit,
  type Space,
  type Version,
  type VersionMeta,
  ago,
  api,
  btn,
  btnPrimary,
  fullDate,
  iconBtn,
  setTask,
} from "@/components/client/docs/shared";
import type { DocTemplate } from "@/components/client/docs/templates";
import { ResizableSidebar } from "@/components/client/resizable-sidebar";
import { loginHrefForCurrentPage } from "@/lib/client-links";

// The editor library is large: load it only when a page is opened, not with the docs home.
const TextLoading = () => <div className="h-40 animate-pulse rounded-lg bg-[#F4F4F5]" />;
const DocViewer = dynamic(() => import("@/components/client/docs/doc-editor").then((m) => m.DocViewer), {
  ssr: false,
  loading: TextLoading,
});
const DocEditor = dynamic(() => import("@/components/client/docs/doc-editor").then((m) => m.DocEditor), {
  ssr: false,
  loading: TextLoading,
});

/** The board page's own menu, for team members. */
const MEMBER_LINKS = [
  { view: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={15} /> },
  { view: "kanban", label: "Board", icon: <SquareKanban size={15} /> },
  { view: "issues", label: "Issues", icon: <ListTodo size={15} /> },
  { view: "summary", label: "Reports", icon: <ChartColumn size={15} /> },
];

/** What is being written. `page` is null for a new page, which is only created when it's published. */
type Draft = {
  id: number;
  page: Page | null;
  spaceId: string;
  parentId: string | null;
  baseVersion: number;
  startTitle: string;
  startBody: string;
  title: string;
  body: string;
  bodyChanged: boolean;
};

type Dialog =
  | { kind: "space" }
  | { kind: "create"; spaceId: string; parentId: string | null }
  | { kind: "move" }
  | { kind: "delete" }
  | { kind: "deleteSpace"; space: Space };

// The page reads ?page= and ?space= from the URL, which are only known at request time.
export default function DocsPage() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <DocsWorkspace />
    </Suspense>
  );
}

function DocsWorkspace() {
  const router = useRouter();
  const params = useSearchParams();
  const currentId = params.get("page");
  const spaceParam = params.get("space");

  const [me, setMe] = useState<Me | null>(null);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [boards, setBoards] = useState<{ boardId: string; clientName: string }[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "forbidden" | "error">("loading");

  const [page, setPage] = useState<Page | null>(null);
  const [versions, setVersions] = useState<VersionMeta[]>([]);
  const [pageError, setPageError] = useState("");
  const [viewing, setViewing] = useState<Version | null>(null);
  const [headings, setHeadings] = useState<DocHeading[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<{ message: string; version: number } | null>(null);
  const draftIds = useRef(0);

  const [open, setOpen] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[] | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  const dirty = Boolean(draft && (draft.bodyChanged || draft.title !== draft.startTitle));

  /** False when the person wants to keep writing. */
  const leaveDraft = useCallback(() => {
    if (dirty && !window.confirm("Leave without publishing? Your changes will be lost.")) return false;
    setDraft(null);
    setConflict(null);
    return true;
  }, [dirty]);

  const go = useCallback(
    (to: { page?: string | null; space?: string }) => {
      if (!leaveDraft()) return;
      setMobileNavOpen(false);
      setQuery("");
      setResults(null);
      const q = to.page ? `?page=${encodeURIComponent(to.page)}` : to.space ? `?space=${encodeURIComponent(to.space)}` : "";
      router.push(`/client/docs${q}`);
    },
    [router, leaveDraft]
  );

  /* ---------- loading ---------- */

  const loadTree = useCallback(async () => {
    try {
      const data = await api<{ user: Me; spaces: Space[]; pages: PageSummary[] }>();
      setMe(data.user);
      setSpaces(data.spaces);
      setPages(data.pages);
      setLoadState("ready");
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        window.location.href = loginHrefForCurrentPage();
        return;
      }
      setLoadState(status === 403 ? "forbidden" : "error");
    }
  }, []);

  // Only the newest request may fill the screen: a slow answer for an earlier page is dropped.
  const wantedPage = useRef<string | null>(null);
  const loadPage = useCallback(async (pageId: string) => {
    wantedPage.current = pageId;
    try {
      const data = await api<{ page: Page; versions: VersionMeta[] }>({ query: `?pageId=${encodeURIComponent(pageId)}` });
      if (wantedPage.current !== pageId) return;
      setPage(data.page);
      setVersions(data.versions);
      setPageError("");
    } catch (err) {
      if (wantedPage.current !== pageId) return;
      setPage(null);
      setVersions([]);
      setPageError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await loadTree();
    })();
    void (async () => {
      // The boards only fill the sidebar: without them Docs still works.
      const nav = await api<{ boards: { boardId: string; clientName: string }[] }>({ query: "?nav=1" }).catch(() => null);
      if (nav) setBoards(nav.boards);
    })();
  }, [loadTree]);

  // Another page in the URL: drop the old one's view state. A draft stays open, so Back can't lose text.
  const [shownId, setShownId] = useState<string | null>(null);
  if (shownId !== currentId) {
    setShownId(currentId);
    setViewing(null);
    setHeadings([]);
    setHistoryOpen(false);
    setMenuOpen(false);
    setPageError("");
    if (!currentId) setPage(null);
  }
  useEffect(() => {
    if (!currentId) return;
    void (async () => {
      await loadPage(currentId);
    })();
  }, [currentId, loadPage]);

  // Keep the current page's ancestors open in the tree.
  const byId = useMemo(() => new Map(pages.map((p) => [p.pageId, p])), [pages]);
  const ancestorsOf = (start: PageSummary | undefined): PageSummary[] => {
    const out: PageSummary[] = [];
    let p = start?.parentId ? byId.get(start.parentId) : undefined;
    while (p && out.length < 200) {
      out.unshift(p);
      p = p.parentId ? byId.get(p.parentId) : undefined;
    }
    return out;
  };
  const current = currentId ? byId.get(currentId) : undefined;
  const ancestors = ancestorsOf(current);
  const ancestorKey = ancestors.map((a) => a.pageId).join(",");
  const [openedFor, setOpenedFor] = useState("");
  if (ancestorKey && openedFor !== ancestorKey) {
    setOpenedFor(ancestorKey);
    setOpen((prev) => new Set([...prev, ...ancestors.map((a) => a.pageId)]));
  }

  /* ---------- search ---------- */

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const data = await api<{ results: SearchHit[] }>({ query: `?q=${encodeURIComponent(q)}` });
        if (!stale) setResults(data.results);
      } catch {
        if (!stale) setResults([]);
      }
    }, 220);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable='true']");
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menuOpen]);

  /* ---------- writing ---------- */

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const publish = useCallback(
    async (overVersion?: number) => {
      if (!draft || saving) return;
      if (draft.page && !dirty) {
        setDraft(null);
        return;
      }
      if (!draft.title.trim()) {
        flash("Give the page a title first");
        return;
      }
      setSaving(true);
      setConflict(null);
      try {
        const data = await api<{ page: Page }>({
          method: "POST",
          body: draft.page
            ? {
                action: "savePage",
                pageId: draft.page.pageId,
                baseVersion: overVersion ?? draft.baseVersion,
                title: draft.title,
                body: draft.body,
              }
            : {
                action: "createPage",
                spaceId: draft.spaceId,
                parentId: draft.parentId,
                title: draft.title,
                body: draft.body,
              },
        });
        setPage(data.page);
        setDraft(null);
        setViewing(null);
        flash(draft.page ? "Changes published" : "Page published");
        void loadTree();
        void loadPage(data.page.pageId);
        if (data.page.pageId !== currentId) router.push(`/client/docs?page=${encodeURIComponent(data.page.pageId)}`);
      } catch (err) {
        const e = err as Error & { status?: number; data?: { page?: Page } };
        if (e.status === 409 && e.data?.page) setConflict({ message: e.message, version: e.data.page.version });
        else flash(e.message);
      } finally {
        setSaving(false);
      }
    },
    [draft, saving, dirty, flash, loadPage, loadTree, router, currentId]
  );

  // Counts ticks that could not be saved, to draw the page again as it really is.
  const [taskErrors, setTaskErrors] = useState(0);
  const ticking = useRef(false);
  /** Ticks a checkbox while reading the page. Returns false to undo the click. */
  function tickTask(index: number, total: number, checked: boolean): boolean {
    if (!page || ticking.current) return false;
    const body = setTask(page.body, index, total, checked);
    if (body === null) {
      flash("Open the page with Edit to change this checkbox");
      return false;
    }
    ticking.current = true;
    void (async () => {
      try {
        const data = await api<{ page: Page }>({
          method: "POST",
          body: { action: "savePage", pageId: page.pageId, baseVersion: page.version, title: page.title, body },
        });
        setPage((prev) => (prev?.pageId === data.page.pageId ? data.page : prev));
        if (wantedPage.current === page.pageId) void loadPage(page.pageId); // the new version, for the history
      } catch (err) {
        flash((err as Error).message);
        setTaskErrors((n) => n + 1);
        void loadPage(page.pageId);
      } finally {
        ticking.current = false;
      }
    })();
    return true;
  }

  useEffect(() => {
    if (!draft) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void publish();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draft, publish]);

  const startDraft = (d: Pick<Draft, "page" | "spaceId" | "parentId" | "baseVersion" | "title" | "body">) => {
    draftIds.current += 1;
    setConflict(null);
    setViewing(null);
    setHistoryOpen(false);
    setQuery("");
    setDraft({ ...d, id: draftIds.current, startTitle: d.title, startBody: d.body, bodyChanged: false });
    window.scrollTo({ top: 0 });
  };

  const startEdit = () =>
    page &&
    startDraft({
      page,
      spaceId: page.spaceId,
      parentId: page.parentId,
      baseVersion: page.version,
      title: page.title,
      body: page.body,
    });

  const startNew = (spaceId: string, parentId: string | null, t: Pick<DocTemplate, "title" | "body">) => {
    setDialog(null);
    setMobileNavOpen(false);
    startDraft({ page: null, spaceId, parentId, baseVersion: 0, title: t.title, body: t.body });
  };

  const askCreate = (spaceId?: string, parentId: string | null = null) => {
    if (!leaveDraft()) return;
    setMobileNavOpen(false);
    const target = spaceId ?? page?.spaceId ?? spaceParam ?? spaces[0]?.spaceId;
    if (!target) setDialog({ kind: "space" });
    else setDialog({ kind: "create", spaceId: target, parentId });
  };

  /* ---------- page actions ---------- */

  /** Runs a change on the server; true when it worked. */
  async function act(body: Record<string, unknown>, done?: string): Promise<boolean> {
    try {
      await api({ method: "POST", body });
      if (done) flash(done);
      return true;
    } catch (err) {
      flash((err as Error).message);
      return false;
    }
  }

  async function showVersion(v: VersionMeta) {
    if (!page) return;
    if (page.version === v.version) {
      setViewing(null);
      return;
    }
    try {
      const data = await api<{ version: Version }>({
        query: `?pageId=${encodeURIComponent(page.pageId)}&version=${v.version}`,
      });
      setViewing(data.version);
    } catch (err) {
      flash((err as Error).message);
    }
  }

  async function restore(v: Version) {
    if (!page) return;
    const ok = await act(
      { action: "restoreVersion", pageId: page.pageId, version: v.version, baseVersion: page.version },
      `Restored version ${v.version}`
    );
    if (!ok) return;
    await loadPage(page.pageId);
    setViewing(null);
    void loadTree();
  }

  async function toggleStar(p: PageSummary) {
    const starred = !p.starred;
    if (await act({ action: "setStar", pageId: p.pageId, starred })) {
      setPages((all) => all.map((x) => (x.pageId === p.pageId ? { ...x, starred } : x)));
    }
  }

  async function copyLink() {
    if (!page) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/client/docs?page=${encodeURIComponent(page.pageId)}`);
      flash("Link copied");
    } catch {
      flash("Couldn't copy the link");
    }
  }

  async function createSpace(name: string, description = "") {
    try {
      const data = await api<{ space: Space }>({ method: "POST", body: { action: "createSpace", name, description } });
      setDialog(null);
      await loadTree();
      setDocsSpacesOpen(true); // so the new space can be seen
      go({ space: data.space.spaceId });
    } catch (err) {
      flash((err as Error).message);
    }
  }

  /* ---------- render ---------- */

  if (loadState === "loading") return <BoardSkeleton />;

  if (loadState === "forbidden" || loadState === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] p-6">
        <div className="max-w-sm rounded-xl border border-[#E4E4E7] bg-white p-6 text-center">
          <BookOpen size={22} className="mx-auto text-[#71717A]" />
          <h1 className="mt-3 text-lg font-semibold text-[#09090B]">
            {loadState === "forbidden" ? "Docs are for the team" : "Couldn't load docs"}
          </h1>
          <p className="mt-1.5 text-[13px] text-[#52525B]">
            {loadState === "forbidden"
              ? "Team docs are only open to admins and team members."
              : "Check your connection and try again."}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {loadState === "error" && (
              <button type="button" className={btnPrimary} onClick={() => void loadTree()}>
                Try again
              </button>
            )}
            <Link href="/client/board" className={btn}>
              Back to boards
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = me?.role === "admin";
  const showSearch = !draft && query.trim().length > 0;
  const activeSpaceId = draft?.spaceId ?? page?.spaceId ?? current?.spaceId ?? spaceParam;
  const activeSpace = spaces.find((s) => s.spaceId === activeSpaceId);
  const children = (spaceId: string, parentId: string | null) =>
    pages.filter((p) => p.spaceId === spaceId && p.parentId === parentId);
  const spacePages = dialog?.kind === "deleteSpace" ? pages.filter((p) => p.spaceId === dialog.space.spaceId) : [];
  const starred = pages.filter((p) => p.starred);
  const shown = viewing ?? page;
  const readMinutes = page ? Math.max(1, Math.round(page.body.split(/\s+/).length / 200)) : 1;

  const renderTree = (p: PageSummary, depth: number): ReactNode => {
    const kids = children(p.spaceId, p.pageId);
    const isOpen = open.has(p.pageId);
    const active = p.pageId === (draft ? draft.page?.pageId : currentId) && !showSearch;
    return (
      <div key={p.pageId}>
        <div
          className={`group/pg flex items-center rounded-md pr-1 text-[13px] transition-colors ${
            active ? "bg-[#F4F4F5] font-semibold text-[#09090B]" : "text-[#52525B] hover:bg-[#F4F4F5]/70 hover:text-[#09090B]"
          }`}
          style={{ paddingLeft: 4 + depth * 14 }}
        >
          <button
            type="button"
            aria-label={`${isOpen ? "Collapse" : "Expand"} ${p.title}`}
            aria-expanded={isOpen}
            onClick={() =>
              setOpen((prev) => {
                const next = new Set(prev);
                if (!next.delete(p.pageId)) next.add(p.pageId);
                return next;
              })
            }
            className={`flex h-7 w-5 shrink-0 cursor-pointer items-center justify-center text-[#71717A] ${kids.length ? "" : "invisible"}`}
          >
            {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
          <button
            type="button"
            onClick={() => go({ page: p.pageId })}
            className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-left"
          >
            <PageIcon size={13} />
            <span className="truncate">{p.title || "Untitled"}</span>
          </button>
          <button
            type="button"
            title="Add a page inside"
            aria-label={`Add a page inside ${p.title}`}
            onClick={() => askCreate(p.spaceId, p.pageId)}
            className={`${iconBtn} opacity-0 group-hover/pg:opacity-100 focus-visible:opacity-100`}
          >
            <Plus size={13} />
          </button>
        </div>
        {isOpen && kids.map((k) => renderTree(k, depth + 1))}
      </div>
    );
  };

  const askDeleteSpace = (space: Space) => {
    if (!leaveDraft()) return;
    setMobileNavOpen(false);
    setDialog({ kind: "deleteSpace", space });
  };

  /** The docs part of the portal sidebar: starred pages, then each space with its page tree. */
  const docsNav = (
    <>
      {starred.length > 0 && (
        <>
          <SidebarHeading>Starred pages</SidebarHeading>
          {starred.map((p) => (
            <button key={p.pageId} type="button" onClick={() => go({ page: p.pageId })} className={itemClass(false)}>
              <PageIcon size={13} />
              <span className="truncate">{p.title || "Untitled"}</span>
            </button>
          ))}
        </>
      )}

      <DocsSpacesMenu
        count={spaces.length}
        action={
          <button type="button" onClick={() => setDialog({ kind: "space" })} title="New space" aria-label="New space" className={iconBtn}>
            <Plus size={13} />
          </button>
        }
      >
        {spaces.length === 0 && <p className="px-2.5 py-1 text-[12px] text-[#71717A]">No spaces yet.</p>}
        {spaces.map((s) => {
          const isActive = s.spaceId === activeSpaceId;
          // The space you're in is open; others open with their arrow.
          const isOpen = isActive ? !open.has(`closed:${s.spaceId}`) : open.has(`open:${s.spaceId}`);
          const flag = isActive ? `closed:${s.spaceId}` : `open:${s.spaceId}`;
          const top = children(s.spaceId, null);
          return (
            <div key={s.spaceId} className="mb-1">
              <div
                className={`group/sp flex items-center gap-1 rounded-lg pr-1 pl-1 ${
                  !draft && !currentId && spaceParam === s.spaceId ? "bg-[#F4F4F5]" : "hover:bg-[#F4F4F5]/70"
                }`}
              >
                <button
                  type="button"
                  aria-label={`${isOpen ? "Collapse" : "Expand"} ${s.name}`}
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpen((prev) => {
                      const next = new Set(prev);
                      if (!next.delete(flag)) next.add(flag);
                      return next;
                    })
                  }
                  className="flex h-8 w-5 shrink-0 cursor-pointer items-center justify-center text-[#71717A]"
                >
                  {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>
                <button
                  type="button"
                  onClick={() => go({ space: s.spaceId })}
                  className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <SpaceBadge space={s} />
                  <span className="truncate text-[13px] font-medium text-[#27272A]">{s.name}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    title={`Delete ${s.name}`}
                    aria-label={`Delete space ${s.name}`}
                    onClick={() => askDeleteSpace(s)}
                    className={`${iconBtn} opacity-0 group-hover/sp:opacity-100 hover:text-[#B91C1C] focus-visible:opacity-100`}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
                <button
                  type="button"
                  title={`New page in ${s.name}`}
                  aria-label={`New page in ${s.name}`}
                  onClick={() => askCreate(s.spaceId)}
                  className={iconBtn}
                >
                  <Plus size={13} />
                </button>
              </div>
              {isOpen && (
                <div className="mt-0.5 pl-2">
                  {top.map((p) => renderTree(p, 0))}
                  {top.length === 0 && <p className="py-1 pl-7 text-[12px] text-[#71717A]">No pages yet</p>}
                </div>
              )}
            </div>
          );
        })}
      </DocsSpacesMenu>
    </>
  );

  // The same sidebar as the admin and board pages. Its links leave this page, so ask about unpublished text first.
  const renderSidebar = () => (
    <div
      onClickCapture={(e) => {
        if (!(e.target as HTMLElement).closest("a") || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (!leaveDraft()) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        setMobileNavOpen(false);
        setQuery("");
      }}
    >
      {me && (
        <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2">
          <Avatar name={me.name} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[#09090B]">{me.name}</p>
            <p className="truncate text-[11px] font-medium text-[#71717A]">{isAdmin ? "Administrator" : "Team"}</p>
          </div>
        </div>
      )}
      {isAdmin ? (
        <AdminNav activeTab={null} activeBoardId={null} boards={boards} docs={docsNav} />
      ) : (
        <>
          <SidebarHeading>Planning</SidebarHeading>
          <nav className="space-y-0.5" aria-label="Planning">
            {MEMBER_LINKS.map((l) => (
              <Link key={l.view} href={`/client/board?view=${l.view}`} className={itemClass(false)}>
                <span className="text-[#71717A]">{l.icon}</span>
                <span className="flex-1 truncate">{l.label}</span>
              </Link>
            ))}
            <DocsNavLink active />
          </nav>
          {docsNav}
          {boards.length > 0 && (
            <>
              <SidebarHeading>Your boards</SidebarHeading>
              <nav className="space-y-0.5" aria-label="Your boards">
                {boards.map((b) => (
                  <Link key={b.boardId} href={boardHref(b.boardId)} className={itemClass(false)}>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#E4E4E7] bg-white text-[10px] font-semibold text-[#52525B]">
                      {initials(b.clientName)}
                    </span>
                    <span className="flex-1 truncate">{b.clientName}</span>
                  </Link>
                ))}
              </nav>
            </>
          )}
        </>
      )}
    </div>
  );

  const breadcrumb = (spaceId: string, trail: PageSummary[]) => {
    const s = spaces.find((x) => x.spaceId === spaceId);
    const crumb = "max-w-48 cursor-pointer truncate rounded px-1 py-0.5 hover:bg-[#F4F4F5] hover:text-[#09090B]";
    return (
      <nav aria-label="Breadcrumb" className="mr-auto flex min-w-0 items-center text-[13px] text-[#52525B]">
        {s && (
          <button type="button" onClick={() => go({ space: s.spaceId })} className={crumb}>
            {s.name}
          </button>
        )}
        {trail.map((a) => (
          <span key={a.pageId} className="hidden min-w-0 items-center sm:flex">
            <span aria-hidden className="text-[#A1A1AA]">
              /
            </span>
            <button type="button" onClick={() => go({ page: a.pageId })} className={crumb}>
              {a.title || "Untitled"}
            </button>
          </span>
        ))}
      </nav>
    );
  };

  const actionBar = "sticky top-14 z-20 -mx-4 flex h-14 items-center gap-2 border-b bg-white px-4 sm:-mx-8 sm:px-8";
  const menuItem = "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] text-[#27272A] hover:bg-[#F4F4F5]";
  const draftParent = draft?.parentId ? byId.get(draft.parentId) : undefined;

  let main: ReactNode;
  if (draft) {
    main = (
      <div key={draft.id}>
        <div className={`${actionBar} border-transparent`}>
          {breadcrumb(draft.spaceId, draftParent ? [...ancestorsOf(draftParent), draftParent] : [])}
          <span className="hidden text-[12px] text-[#71717A] md:inline">
            {dirty ? (draft.page ? "Unsaved changes" : "Not published yet") : draft.page ? "No changes" : "New page"}
          </span>
          <button type="button" className={btn} onClick={() => leaveDraft()}>
            Close
          </button>
          <button type="button" className={btnPrimary} onClick={() => void publish()} disabled={saving} title="Ctrl+S">
            {saving ? "Publishing…" : draft.page ? "Update" : "Publish"}
          </button>
        </div>
        {conflict && (
          <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">
            <span className="mr-auto">{conflict.message} Their text stays in the page history either way.</span>
            <button
              type="button"
              className={btn}
              onClick={() => {
                if (!leaveDraft()) return;
                if (draft.page) void loadPage(draft.page.pageId);
              }}
            >
              Use theirs
            </button>
            <button type="button" className={btnPrimary} onClick={() => void publish(conflict.version)}>
              Publish mine
            </button>
          </div>
        )}
        <DocEditor
          body={draft.startBody}
          autoFocus={Boolean(draft.page)}
          onChange={(body, bodyChanged) => setDraft((d) => (d ? { ...d, body, bodyChanged } : d))}
          onError={flash}
          title={
            <>
              <textarea
                value={draft.title}
                autoFocus={!draft.page}
                rows={1}
                onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                onChange={(e) => {
                  const title = e.target.value.replace(/\n/g, " ");
                  setDraft((d) => (d ? { ...d, title } : d));
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  document.querySelector<HTMLElement>(".doc-editing")?.focus();
                }}
                placeholder="Give this page a title"
                aria-label="Page title"
                maxLength={200}
                className="mt-1 field-sizing-content w-full resize-none border-0 bg-transparent p-0 text-[30px] leading-tight font-semibold tracking-tight text-[#09090B] outline-none placeholder:text-[#A1A1AA] sm:text-[34px]"
              />
            </>
          }
        />
      </div>
    );
  } else if (showSearch) {
    main = (
      <div className="py-8">
        <SearchResults query={query.trim()} results={results} spaces={spaces} onOpen={(id) => go({ page: id })} />
      </div>
    );
  } else if (!currentId) {
    main = (
      <div className="py-8">
        {spaceParam && activeSpace ? (
          <SpaceHome
            space={activeSpace}
            pages={pages}
            onOpen={(id) => go({ page: id })}
            onNewPage={() => askCreate(activeSpace.spaceId)}
            onDelete={isAdmin ? () => askDeleteSpace(activeSpace) : undefined}
          />
        ) : (
          <DocsHome
            spaces={spaces}
            pages={pages}
            onOpen={(id) => go({ page: id })}
            onOpenSpace={(id) => go({ space: id })}
            onNewSpace={() => setDialog({ kind: "space" })}
            onQuickSpace={(name) => void createSpace(name)}
          />
        )}
      </div>
    );
  } else if (pageError) {
    main = <EmptyState icon={<BookOpen size={18} />} text={pageError} />;
  } else if (!page || !shown || page.pageId !== currentId) {
    main = (
      <div className="mx-auto max-w-3xl space-y-4 pt-20">
        <div className="h-9 w-80 max-w-full animate-pulse rounded bg-[#E4E4E7]" />
        <TextLoading />
      </div>
    );
  } else {
    const kids = children(page.spaceId, page.pageId);
    main = (
      <div>
        <div className={`${actionBar} border-[#F4F4F5]`}>
          {breadcrumb(page.spaceId, ancestors)}
          <button type="button" className={btnPrimary} onClick={startEdit}>
            <PencilLine size={14} /> Edit
          </button>
          {current && (
            <button
              type="button"
              className={btn}
              aria-pressed={current.starred}
              title={current.starred ? "Remove star" : "Star this page"}
              aria-label="Star"
              onClick={() => void toggleStar(current)}
            >
              <Star size={15} className={current.starred ? "fill-[#F59E0B] text-[#F59E0B]" : ""} />
            </button>
          )}
          <button type="button" className={btn} onClick={() => void copyLink()} title="Copy link" aria-label="Copy link">
            <Link2 size={15} />
          </button>
          <div ref={menuRef} className="relative">
            <button
              type="button"
              className={btn}
              aria-label="More actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <MoreHorizontal size={15} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                onClick={() => setMenuOpen(false)}
                className="absolute top-full right-0 z-30 mt-1.5 w-52 rounded-lg border border-[#E4E4E7] bg-white p-1 shadow-xl"
              >
                <button type="button" role="menuitem" className={menuItem} onClick={() => setHistoryOpen(true)}>
                  <History size={15} /> Page history
                </button>
                <button type="button" role="menuitem" className={menuItem} onClick={() => askCreate(page.spaceId, page.pageId)}>
                  <Plus size={15} /> Add a page inside
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={menuItem}
                  onClick={() =>
                    startNew(page.spaceId, page.parentId, {
                      title: `Copy of ${page.title}`,
                      body: page.body,
                    })
                  }
                >
                  <Copy size={15} /> Make a copy
                </button>
                <button type="button" role="menuitem" className={menuItem} onClick={() => setDialog({ kind: "move" })}>
                  <FolderInput size={15} /> Move
                </button>
                {(isAdmin || page.createdBy.id === me?.id) && (
                  <button
                    type="button"
                    role="menuitem"
                    className={`${menuItem} text-[#B91C1C] hover:bg-[#FEF2F2]`}
                    onClick={() => setDialog({ kind: "delete" })}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* With the history open, the page moves aside so its Restore button stays in view. */}
        <div
          className={`grid gap-10 pt-8 pb-24 ${
            historyOpen ? "lg:mr-[19rem]" : "mx-auto max-w-5xl xl:grid-cols-[minmax(0,1fr)_200px]"
          }`}
        >
          <article className="mx-auto w-full max-w-3xl min-w-0">
            {viewing && (
              <div className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[13px] text-[#1E3A8A]">
                <span className="mr-auto">
                  Version {viewing.version} by {viewing.editedBy.name}, {fullDate(viewing.editedAt)}
                </span>
                <button type="button" className={btn} onClick={() => setViewing(null)}>
                  Back to current
                </button>
                <button type="button" className={btnPrimary} onClick={() => void restore(viewing)}>
                  <RotateCcw size={14} /> Restore
                </button>
              </div>
            )}
            <h1 className="mt-1 text-[30px] leading-tight font-semibold tracking-tight break-words text-[#09090B] sm:text-[34px]">
              {shown.title || "Untitled"}
            </h1>
            <div className="mt-3 flex items-center gap-2.5 text-[13px] text-[#71717A]">
              <Avatar name={page.createdBy.name} size={28} />
              <div className="leading-snug">
                <p>
                  By <span className="font-medium text-[#27272A]">{page.createdBy.name}</span>
                </p>
                <p>
                  <button type="button" onClick={() => setHistoryOpen(true)} className="cursor-pointer hover:underline">
                    Updated {ago(page.updatedAt)} by {page.updatedBy.name}
                  </button>{" "}
                  · {readMinutes} min read
                </p>
              </div>
            </div>

            <div className="mt-8">
              {shown.body.trim() ? (
                <DocViewer
                  key={`${page.pageId}:${viewing?.version ?? page.version}:${taskErrors}`}
                  body={shown.body}
                  onHeadings={setHeadings}
                  onTask={viewing ? undefined : tickTask}
                />
              ) : (
                <button
                  type="button"
                  onClick={startEdit}
                  className="w-full cursor-pointer rounded-xl border border-dashed border-[#D4D4D8] p-8 text-center text-[14px] text-[#52525B] hover:border-[#71717A] hover:text-[#09090B]"
                >
                  This page is empty. Click to start writing.
                </button>
              )}
            </div>

            {kids.length > 0 && (
              <section className="mt-12">
                <h2 className="mb-2 text-[15px] font-semibold">Pages inside</h2>
                <ul>
                  {kids.map((k) => (
                    <li key={k.pageId}>
                      <button
                        type="button"
                        onClick={() => go({ page: k.pageId })}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-left text-[14px] text-[#1D4ED8] hover:bg-[#F4F4F5]"
                      >
                        <PageIcon />
                        <span className="truncate">{k.title || "Untitled"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="mt-14">
              <CommentsPanel key={page.pageId} page={page} me={me} onChange={() => void loadPage(page.pageId)} flash={flash} />
            </div>
          </article>
          {!historyOpen && (
            <div className="hidden xl:block">{shown.body.trim() && <OnThisPage headings={headings} />}</div>
          )}
        </div>

        {historyOpen && (
          <HistoryPanel
            versions={versions}
            currentVersion={page.version}
            viewing={viewing?.version ?? null}
            onShow={(v) => {
              void showVersion(v);
              if (window.innerWidth < 1024) setHistoryOpen(false); // it covers the page on small screens
            }}
            onClose={() => setHistoryOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[15px] text-[#09090B]">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-[#E4E4E7] bg-white px-3 sm:px-5">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open menu"
          className="-ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#F4F4F5] lg:hidden"
        >
          <Menu size={18} />
        </button>
        <div className="shrink-0">
          <BrandMark area={isAdmin ? "Admin console" : "Team workspace"} />
        </div>
        <div className="mx-auto flex min-w-0 max-w-xl flex-1 items-center gap-2">
          <label className="relative flex min-w-0 flex-1 items-center">
            <Search size={15} className="pointer-events-none absolute left-3 text-[#71717A]" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              disabled={Boolean(draft)}
              onChange={(e) => {
                setQuery(e.target.value);
                setResults(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuery("");
                if (e.key === "Enter" && results?.length) go({ page: results[0].pageId });
              }}
              placeholder="Search docs"
              aria-label="Search docs"
              className="h-9 w-full rounded-lg border border-[#E4E4E7] bg-white pr-3 pl-9 text-[16px] text-[#09090B] outline-none transition placeholder:text-[#71717A] hover:bg-[#FAFAFA] focus:border-[#18181B] disabled:opacity-50 sm:text-[13px]"
            />
          </label>
          <button type="button" className={`${btnPrimary} shrink-0`} onClick={() => askCreate()} aria-label="Create a page">
            <Plus size={15} /> <span className="hidden sm:inline">Create</span>
          </button>
        </div>
        {me && (
          <Link
            href="/client/profile"
            title={`${me.name}, ${isAdmin ? "Administrator" : "Team"}`}
            onClick={(e) => !leaveDraft() && e.preventDefault()}
            className="hidden rounded-full md:block"
          >
            <Avatar name={me.name} size={30} />
          </Link>
        )}
        <button
          type="button"
          title="Sign out"
          aria-label="Sign out"
          onClick={async () => {
            if (!leaveDraft()) return;
            await fetch("/api/login", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
            router.replace("/client");
          }}
          className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#FFECEB] hover:text-[#C9372C] sm:flex"
        >
          <LogOut size={17} />
        </button>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <ResizableSidebar>{renderSidebar()}</ResizableSidebar>

        <AnimatePresence>
          {mobileNavOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                className="absolute inset-0 bg-[#09090B]/40 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileNavOpen(false)}
              />
              <motion.aside
                role="dialog"
                aria-modal="true"
                aria-label="Docs navigation"
                className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col bg-white shadow-2xl"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
              >
                <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E4E4E7] px-3">
                  <BrandMark area={isAdmin ? "Admin console" : "Team workspace"} />
                  <button type="button" onClick={() => setMobileNavOpen(false)} aria-label="Close menu" className={iconBtn}>
                    <X size={18} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
                  {renderSidebar()}
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        <main className="min-w-0 flex-1 px-4 sm:px-8">{main}</main>
      </div>

      {dialog?.kind === "space" && (
        <SpaceDialog onClose={() => setDialog(null)} onCreate={(name, description) => void createSpace(name, description)} />
      )}
      {dialog?.kind === "create" && (
        <CreateDialog
          spaces={spaces}
          pages={pages}
          spaceId={dialog.spaceId}
          parentId={dialog.parentId}
          onClose={() => setDialog(null)}
          onCreate={startNew}
        />
      )}
      {dialog?.kind === "move" && page && (
        <MoveDialog
          page={page}
          pages={pages}
          onClose={() => setDialog(null)}
          onMove={async (parentId) => {
            if (!(await act({ action: "movePage", pageId: page.pageId, parentId }, "Page moved"))) return;
            setDialog(null);
            void loadTree();
            void loadPage(page.pageId);
          }}
        />
      )}
      {dialog?.kind === "delete" && page && (
        <ConfirmDialog
          title={`Delete “${page.title}”?`}
          text={
            children(page.spaceId, page.pageId).length
              ? "This page and every page inside it will be removed from Docs."
              : "This page will be removed from Docs."
          }
          confirm="Delete page"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            if (!(await act({ action: "deletePage", pageId: page.pageId }, "Page deleted"))) return;
            setDialog(null);
            go(page.parentId ? { page: page.parentId } : { space: page.spaceId });
            void loadTree();
          }}
        />
      )}
      {dialog?.kind === "deleteSpace" && (
        <ConfirmDialog
          title={`Delete the space “${dialog.space.name}”?`}
          text={
            spacePages.length
              ? `This also removes the ${spacePages.length === 1 ? "1 page" : `${spacePages.length} pages`} in it, with comments, for everyone. You can't undo this here.`
              : "This space has no pages. It will be removed from Docs for everyone."
          }
          typeName={spacePages.length ? dialog.space.name : undefined}
          confirm="Delete space"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const body = { action: "deleteSpace", spaceId: dialog.space.spaceId, seenPages: spacePages.length };
            if (!(await act(body, "Space deleted"))) {
              void loadTree();
              return;
            }
            setDialog(null);
            // Stay where you are, unless that was in the deleted space.
            if (activeSpaceId === dialog.space.spaceId) go({});
            void loadTree();
          }}
        />
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[#18181B] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
