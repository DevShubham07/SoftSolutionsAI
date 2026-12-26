"use client";

import { createLoadGuard, useLiveChanges } from "@/components/client/use-live-changes";
import { roleLabel, groupByRole } from "@/lib/roles";
import {
  Activity,
  AlarmClock,
  Archive,
  ArrowLeft,
  ArrowRight,
  ArchiveRestore,
  ArrowUpRight,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  FolderKanban,
  GripVertical,
  History,
  Inbox,
  Layers,
  ListTodo,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  PencilLine,
  Plus,
  Search,
  ShieldCheck,
  SquareKanban,
  Timer,
  User as UserIcon,
  UserPlus,
  UserX,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { CardDetailPanel } from "@/components/client/card-detail-modal";
import { QuickMoveDock } from "@/components/client/quick-move-dock";
import { BoardShareModal } from "@/components/client/board-share-modal";
import { ClaudeMcpModal } from "@/components/client/claude-mcp-modal";
import { OpenInClaudeMenu } from "@/components/client/open-in-claude-menu";
import { ResizableSidebar } from "@/components/client/resizable-sidebar";
import { InlineBoardName } from "@/components/client/inline-board-name";
import { DescriptionEditor } from "@/components/client/description-editor";
import { AdminReportsView } from "@/components/client/admin-reports-view";
import { AdminTeamView } from "@/components/client/admin-team-view";
import { loginHrefForCurrentPage } from "@/lib/client-links";
import { buildAdminClaudePrompt } from "@/lib/claude-prompt";
import {
  Avatar,
  BoardCardTile,
  BoardSkeleton,
  BrandMark,
  DueChip,
  EmptyState,
  Field,
  IconBadge,
  Panel,
  PRIORITY,
  PriorityIcon,
  SPRING,
  SidebarHeading,
  StatCard,
  avatarColor,
  defaultDueForPriority,
  dueQuickPicks,
  initials,
  listTheme,
  localYmd,
} from "@/components/client/board-ui";
import { NotificationsMenu } from "@/components/client/notifications-menu";
import {
  ADMIN_TAB_META,
  ADMIN_TABS,
  AdminNav,
  DocsSpacesNav,
  type AdminTab,
  adminTabHref,
  boardHref,
  isAdminTab,
} from "@/components/client/admin-nav";
import { DocsWorkspace } from "@/components/client/docs/lazy";
import { useIssueLinks } from "@/components/client/mentions";
import { type DocsHandle, type DocsPlace, clearDocsTree, pushDocsUrl } from "@/components/client/docs/store";
import type { AdminUserSummary, BoardCard } from "@/lib/client-storage";

type Priority = "Low" | "Medium" | "High" | "Urgent";

/** Issue being composed in the Create issue popup (quick-add hands its title over to this). */
interface CreateDraft {
  boardId: string;
  list: string;
  title: string;
  description: string;
  assigneeId: string;
  priority: Priority;
  dueDate: string;
  dueTouched?: boolean;
  dueLabel: string;
  clientEditable: boolean;
}

const createInputClass =
  "w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] outline-none transition placeholder:text-[#A1A1AA] hover:border-[#D4D4D8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#BFDBFE]";

interface BoardSummary {
  boardId: string;
  clientName: string;
  lists: string[];
  totalCards: number;
  completedCards: number;
  overdueCards: number;
  statusCounts: Record<string, number>;
  updatedAt: string;
}

interface AdminTicket extends BoardCard {
  boardId: string;
  clientName: string;
  boardLists: string[];
  ticketKey: string;
}

interface AdminOverviewResponse {
  stamp?: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin";
  };
  boards: BoardSummary[];
  archivedBoards?: ArchivedBoardSummary[];
  tickets: AdminTicket[];
  users: AdminUserSummary[];
}

interface ArchivedBoardSummary {
  boardId: string;
  clientName: string;
  archivedAt: string;
  archivedBy: string | null;
  totalCards: number;
  totalComments: number;
}

type BoardAction =
  | { kind: "rename"; boardId: string; clientName: string }
  | { kind: "archive"; boardId: string; clientName: string; totalCards: number }
  | { kind: "delete"; boardId: string; clientName: string; totalCards: number; totalComments: number };

type NavTab = AdminTab | "docs";
const isNavTab = (value: string | null): value is NavTab => value === "docs" || isAdminTab(value);

type AttentionReason = "new" | "unassigned" | "overdue";

interface AttentionItem {
  ticket: AdminTicket;
  reasons: AttentionReason[];
  score: number;
  waitingSince: string | null;
  lastClientComment: string | null;
  lastClientCommentId?: string;
  overdueDays: number;
}

interface FeedItem {
  kind: "comment" | "history";
  id: string;
  ticket: AdminTicket;
  actorName: string;
  actorRole: string;
  text: string;
  timestamp: string;
  isReply?: boolean;
}

/* Dates: due dates are plain YYYY-MM-DD strings; "today" is compared in the same form. */
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400000
  );
}

function monthShort(ymd: string) {
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });
}

function dayNum(ymd: string) {
  return Number(ymd.slice(8, 10));
}

function dueRelative(ymd: string, today: string): string {
  const d = daysBetween(today, ymd);
  if (d < 0) return `${-d}d late`;
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  return `in ${d}d`;
}

function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function localDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (localDay(iso) === localDay(now.toISOString())) return "Today";
  if (localDay(iso) === localDay(yesterday.toISOString())) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

function formatMinutes(total: number): string {
  if (!total || total <= 0) return "0m";
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ""}` : `${m}m`;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

export default function AdminPanelPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [dashboardPane, setDashboardPane] = useState<
    "total" | "completed" | "overdue" | "projects" | "new" | "today" | "unassigned" | null
  >(null);
  const [paneProjectId, setPaneProjectId] = useState<string | null>(null);
  const [paneSearch, setPaneSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  // Docs open in place of the main area; they draw their page tree into the sidebar (desktop and phone menu).
  const docsHandle = useRef<DocsHandle | null>(null);
  const [docsSlot, setDocsSlot] = useState<HTMLElement | null>(null);
  const [docsDrawerSlot, setDocsDrawerSlot] = useState<HTMLElement | null>(null);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  // Quick filter inside a project's detail pane: "done" | "open" | "overdue" | "list:<name>".
  // Stored with its project id so it resets automatically when another project is opened.
  const [paneFilterState, setPaneFilterState] = useState<{ projectId: string; key: string } | null>(
    null
  );
  const paneProjectFilter =
    paneFilterState && paneFilterState.projectId === paneProjectId ? paneFilterState.key : null;
  const setPaneProjectFilter = (key: string | null) =>
    setPaneFilterState(key && paneProjectId ? { projectId: paneProjectId, key } : null);
  const [issuesView, setIssuesView] = useState<"board" | "list">("board");
  const [shareTarget, setShareTarget] = useState<{ boardId: string; clientName: string } | null>(null);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [createBoardOpen, setCreateBoardOpen] = useState(false);
  const [boardAction, setBoardAction] = useState<BoardAction | null>(null);
  const [boardActionBusy, setBoardActionBusy] = useState(false);
  const [boardActionError, setBoardActionError] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [renameText, setRenameText] = useState("");
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [filterBoard, setFilterBoard] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterAssignee, setFilterAssignee] = useState("all");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const [kanbanBoardFilter, setKanbanBoardFilter] = useState<string>("all");
  const [quickFilter, setQuickFilter] = useState<"all" | "mine" | "unassigned" | "overdue">("all");

  useEffect(() => {
    document.title = "Admin Dashboard — SoftSolutionsAI";
  }, []);

  // The open tab lives in the URL (?tab=…) so every admin screen can be linked to,
  // bookmarked, and navigated with the browser Back/Forward buttons.
  const selectTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    setDashboardPane(null);
    setPaneProjectId(null);
    const nextHref = adminTabHref(tab);
    if (`${window.location.pathname}${window.location.search}` !== nextHref) {
      window.history.pushState(null, "", nextHref);
    }
    window.scrollTo({ top: 0 });
  }, []);
  const [addingInList, setAddingInList] = useState<string | null>(null);
  const [createBoardId, setCreateBoardId] = useState<string>("");
  const [newTitle, setNewTitle] = useState("");
  const [newClientEditable, setNewClientEditable] = useState(true);
  const [createDraft, setCreateDraft] = useState<CreateDraft | null>(null);
  const [addingCustomList, setAddingCustomList] = useState(false);
  const [customListName, setCustomListName] = useState("");
  const [customListTargetBoard, setCustomListTargetBoard] = useState("all");
  const [dragCard, setDragCard] = useState<{ boardId: string; cardId: string } | null>(null);
  const [dragSourceList, setDragSourceList] = useState<string | null>(null);
  const [dropTargetList, setDropTargetList] = useState<string | null>(null);
  // Where a dragged issue would land: before the issue at `index` in a column (index = length: at the end).
  const [dragSlot, setDragSlot] = useState<{ list: string; index: number } | null>(null);

  const [attentionFilter, setAttentionFilter] = useState<"all" | AttentionReason>("all");
  const [feedFilter, setFeedFilter] = useState<"all" | "comment" | "history">("all");
  const [feedClientsOnly, setFeedClientsOnly] = useState(false);
  const [feedLimit, setFeedLimit] = useState(15);

  const [selectedTicketKey, setSelectedTicketKey] = useState<string | null>(null);
  const [highlightCommentId, setHighlightCommentId] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (tabParam === "kanban") {
        setActiveTab("tasks");
        setIssuesView("board");
      } else if (isNavTab(tabParam)) {
        setActiveTab(tabParam);
      } else {
        setActiveTab("dashboard");
      }
      setSearch(""); // the box searches docs on one side and issues on the other
      setDashboardPane(null);
      setPaneProjectId(null);
      setSelectedTicketKey(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function openBoardAction(action: BoardAction) {
    setBoardAction(action);
    setBoardActionError("");
    setDeleteConfirmText("");
    setRenameText(action.kind === "rename" ? action.clientName : "");
  }

  /** Renames a board from its card on the Boards tab. Returns false (field stays open) on failure. */
  async function renameBoardInline(boardId: string, name: string): Promise<boolean> {
    setErrorMsg("");
    try {
      const res = await fetch("/api/board", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "rename_board", boardId, name }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(err.error || "Could not rename board");
        return false;
      }
      await loadOverview();
      return true;
    } catch {
      setErrorMsg("Network error, please try again");
      return false;
    }
  }

  /** Archive, restore or permanently delete a board. Returns true when it worked. */
  async function runBoardAction(
    action: "archive_board" | "restore_board" | "delete_board" | "rename_board",
    boardId: string,
    confirmName?: string
  ): Promise<boolean> {
    setBoardActionBusy(true);
    setBoardActionError("");
    try {
      const res = await fetch("/api/board", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(
          action === "rename_board" ? { action, boardId, name: confirmName } : { action, boardId, confirmName }
        ),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setBoardActionError(err.error || "Something went wrong. Nothing was changed.");
        return false;
      }
      // Don't leave filters pointing at a board that just left the active list.
      if (action === "archive_board" || action === "delete_board") {
        setFilterBoard((cur) => (cur === boardId ? "all" : cur));
        setKanbanBoardFilter((cur) => (cur === boardId ? "all" : cur));
      }
      await loadOverview();
      return true;
    } catch {
      setBoardActionError("Network error. Nothing was changed.");
      return false;
    } finally {
      setBoardActionBusy(false);
    }
  }

  useEffect(() => {
    if (!boardAction) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || boardActionBusy) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && el.tagName === "INPUT" && (el as HTMLInputElement).value) {
        el.blur();
        return;
      }
      setBoardAction(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [boardAction, boardActionBusy]);

  const [loadGuard] = useState(createLoadGuard);
  /** `canApply` marks a background refresh: it is dropped when it comes at a bad moment. */
  const loadOverview = useCallback(async (canApply?: () => boolean) => {
    const stillWanted = loadGuard.start(canApply);
    const res = await fetch("/api/admin/overview", { credentials: "same-origin" });
    if (canApply && res.status >= 500) return; // the next check tries again
    if (res.status === 401) {
      router.replace(loginHrefForCurrentPage());
      return;
    }
    if (res.status === 403) {
      // A client opened an admin link: carry the issue/comment over to their board view.
      router.replace(`/client/board${window.location.search}`);
      return;
    }
    if (!res.ok) {
      setLoading(false);
      setErrorMsg("Failed to load admin overview.");
      return;
    }
    const json = (await res.json()) as AdminOverviewResponse;
    if (!stillWanted()) return;
    setData(json);
    setLoading(false);
  }, [router, loadGuard]);

  // Issues mentioned in comments and docs open here.
  useIssueLinks((boardId, cardId) => {
    setHighlightCommentId(null);
    setSelectedTicketKey(`${boardId}:${cardId}`);
  });

  // Issues that other people create, move or edit show up on their own.
  useLiveChanges({ boardId: null, stamp: data?.stamp, busy: saving, reload: loadOverview });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialBoard = params.get("boardId");
    const initialCard = params.get("cardId");
    const initialComment = params.get("commentId");
    const initialTab = params.get("tab");
    void (async () => {
      await loadOverview();
      if (initialTab === "kanban") {
        setActiveTab("tasks");
        setIssuesView("board");
      } else if (isNavTab(initialTab)) {
        setActiveTab(initialTab);
      }
      if (initialBoard && initialCard) {
        setSelectedTicketKey(`${initialBoard}:${initialCard}`);
      }
      if (initialComment) {
        setHighlightCommentId(initialComment);
      }
    })();
  }, [loadOverview]);

  async function mutateTicket(boardId: string, payload: Record<string, unknown>): Promise<boolean> {
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ boardId, ...payload }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(err.error || "Could not update ticket");
        return false;
      }
      await loadOverview();
      return true;
    } catch {
      setErrorMsg("Network error, please try again");
      return false;
    } finally {
      setSaving(false);
    }
  }

  /** Active people who can be assigned on a board: every admin, plus clients with access to it. */
  function usersForBoard(boardId: string) {
    return (data?.users || []).filter(
      (u) =>
        u.active !== false &&
        (u.role === "admin" || u.boardId === boardId || (u.boardIds || []).includes(boardId))
    );
  }

  function openCreateDraft(boardId: string, list: string, title: string, clientEditable: boolean) {
    const lists = data?.boards.find((b) => b.boardId === boardId)?.lists || [];
    setErrorMsg("");
    setCreateDraft({
      boardId,
      list: lists.includes(list) ? list : lists[0] || list,
      title,
      description: "",
      assigneeId: data?.user?.id || "",
      priority: "Medium",
      dueDate: defaultDueForPriority("Medium"),
      dueTouched: false,
      dueLabel: "",
      clientEditable,
    });
  }

  async function submitCreateDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!createDraft || !createDraft.title.trim()) return;
    const d = createDraft;
    const ok = await mutateTicket(d.boardId, {
      action: "create",
      list: d.list,
      title: d.title.trim(),
      description: d.description.trim(),
      priority: d.priority,
      ...(d.assigneeId ? { assigneeId: d.assigneeId } : {}),
      ...(d.dueDate ? { dueDate: d.dueDate } : {}),
      ...(d.dueLabel.trim() ? { dueLabel: d.dueLabel.trim() } : {}),
      clientEditable: d.clientEditable,
    });
    if (ok) setCreateDraft(null);
  }

  // Create popup: Escape first leaves a focused field, then closes.
  useEffect(() => {
    if (!createDraft) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) {
        el.blur();
        return;
      }
      setCreateDraft(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createDraft]);

  async function handleAddCustomList(e: React.FormEvent) {
    e.preventDefault();
    if (!customListName.trim() || !data) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const targets =
        customListTargetBoard === "all"
          ? data.boards.map((b) => b.boardId)
          : [customListTargetBoard];
      for (const bId of targets) {
        const res = await fetch("/api/board", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            boardId: bId,
            action: "add_list",
            name: customListName.trim(),
          }),
        });
        if (!res.ok && res.status !== 409) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setErrorMsg(err.error || "Could not add custom list");
          return;
        }
      }
      setCustomListName("");
      setAddingCustomList(false);
      await loadOverview();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCustomList(listName: string) {
    if (!data) return;
    const targets = data.boards.filter((b) => b.lists.includes(listName));
    if (targets.length === 0) return;
    if (!window.confirm(`Delete custom list "${listName}"? Any tasks in it will move to the first list.`)) {
      return;
    }
    setSaving(true);
    setErrorMsg("");
    try {
      for (const b of targets) {
        await fetch("/api/board", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            boardId: b.boardId,
            action: "delete_list",
            name: listName,
          }),
        });
      }
      await loadOverview();
    } finally {
      setSaving(false);
    }
  }

  /** Call before showing another tab. False when the person wants to keep writing their docs page. */
  function leaveDocs(): boolean {
    if (activeTab !== "docs") return true;
    if (docsHandle.current && !docsHandle.current.leave()) return false;
    setSearch("");
    return true;
  }

  function openDocs(place: DocsPlace = {}) {
    if (activeTab === "docs") {
      docsHandle.current?.go(place);
      return;
    }
    pushDocsUrl(place, { tab: "docs" });
    setActiveTab("docs");
    setDashboardPane(null);
    setPaneProjectId(null);
    setSelectedTicketKey(null);
    setSearch("");
    window.scrollTo({ top: 0 });
  }

  async function handleLogout() {
    if (!leaveDocs()) return;
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    clearDocsTree();
    router.replace("/client");
  }

  // "/" focuses search, like the client board.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Mobile nav drawer: close on Escape, lock page scroll while open.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileNavOpen]);

  if (loading) {
    return <BoardSkeleton />;
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] p-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFECEB] text-[#C9372C]">
          <ShieldCheck size={28} />
        </div>
        <p className="mt-4 text-base font-semibold text-[#09090B]">{errorMsg || "Admin access required."}</p>
        <Link
          href="/client/board"
          className="mt-5 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#27272A]"
        >
          Back to board
        </Link>
      </div>
    );
  }

  const today = localYmd();
  const activeTickets = data.tickets.filter((t) => !t.archived);
  const totalTasks = activeTickets.length;
  const completedTasks = data.boards.reduce((acc, b) => acc + b.completedCards, 0);
  const overdueTasks = data.boards.reduce((acc, b) => acc + b.overdueCards, 0);
  const totalProjects = data.boards.length;
  const completionPct = Math.round((completedTasks / (totalTasks || 1)) * 100);

  const allStatuses = Array.from(new Set(data.boards.flatMap((b) => b.lists)));
  const isDoneList = (l: string) => l.toLowerCase() === "done";

  const q = search.trim().toLowerCase();
  const filteredTickets = data.tickets.filter((t) => {
    if (!showArchived && t.archived) return false;
    if (filterBoard !== "all" && t.boardId !== filterBoard) return false;
    if (filterStatus !== "all" && t.list !== filterStatus) return false;
    if (filterAssignee === "unassigned" && t.assignee) return false;
    if (
      filterAssignee !== "all" &&
      filterAssignee !== "unassigned" &&
      t.assignee?.userId !== filterAssignee
    ) {
      return false;
    }
    if (onlyOverdue && !(t.dueDate && t.dueDate < today && t.list.toLowerCase() !== "done")) {
      return false;
    }
    if (q) {
      const hay = `${t.ticketKey} ${t.title} ${t.clientName} ${t.dueLabel || ""} ${t.assignee?.name || ""
        }`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredBoards = data.boards.filter((b) =>
    q ? `${b.clientName} ${b.boardId}`.toLowerCase().includes(q) : true
  );

  const selectedTicket =
    data.tickets.find((t) => `${t.boardId}:${t.id}` === selectedTicketKey) || null;

  const issueFiltersActive =
    filterBoard !== "all" || filterStatus !== "all" || filterAssignee !== "all" || onlyOverdue;

  const navCounts: Partial<Record<NavTab, number>> = {
    projects: totalProjects,
    tasks: totalTasks,
    teams: data.users.length,
  };
  const navItems: { id: NavTab; label: string; icon: ReactNode; count?: number }[] = ADMIN_TABS.map((id) => ({
    id,
    label: ADMIN_TAB_META[id].label,
    icon: ADMIN_TAB_META[id].icon,
    count: navCounts[id],
  }));

  const docsOpen = activeTab === "docs";
  const pageTitle: Record<NavTab, string> = {
    docs: "Docs",
    dashboard: `${getGreeting()}, ${data.user.name.split(" ")[0]}`,
    projects: "Boards",
    tasks: "All issues",
    reports: "Reports & analytics",
    teams: "Team & access",
  };
  const crumb = navItems.find((n) => n.id === activeTab)?.label || "";

  const openTicket = (t: AdminTicket, commentId?: string) => {
    setHighlightCommentId(commentId || null);
    setSelectedTicketKey(`${t.boardId}:${t.id}`);
  };

  /* ---------- Dashboard: needs your attention ---------- */
  const matchesSearch = (t: AdminTicket) =>
    !q ||
    `${t.ticketKey} ${t.title} ${t.clientName} ${t.assignee?.name || ""}`.toLowerCase().includes(q);

  const attentionItems: AttentionItem[] = activeTickets
    .filter(matchesSearch)
    .map((t) => {
      const done = isDoneList(t.list);
      const reasons: AttentionReason[] = [];
      const comments = [...(t.comments || [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const last = comments[comments.length - 1];
      const createdByClient =
        t.createdByRole === "client" || (!t.createdByRole && t.history?.[0]?.actorRole === "client");
      if (!done && createdByClient && !t.assignee) reasons.push("new");
      else if (!done && !t.assignee && (t.priority === "Urgent" || t.priority === "High")) reasons.push("unassigned");
      if (!done && t.dueDate && t.dueDate < today) reasons.push("overdue");
      const score =
        reasons.reduce((n, r) => n + (r === "overdue" ? 3 : 2), 0) +
        (t.priority === "Urgent" ? 2 : t.priority === "High" ? 1 : 0);
      return {
        ticket: t,
        reasons,
        score,
        waitingSince: last && last.authorRole === "client" ? last.createdAt : null,
        lastClientComment: last && last.authorRole === "client" ? last.body : null,
        lastClientCommentId: last && last.authorRole === "client" ? last.id : undefined,
        overdueDays: t.dueDate && t.dueDate < today ? daysBetween(t.dueDate, today) : 0,
      };
    })
    .filter((item) => item.reasons.length > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.waitingSince || "9999").localeCompare(b.waitingSince || "9999") ||
        b.overdueDays - a.overdueDays
    );

  const attentionCounts: Record<AttentionReason, number> = {
    new: attentionItems.filter((i) => i.reasons.includes("new")).length,
    unassigned: attentionItems.filter((i) => i.reasons.includes("unassigned")).length,
    overdue: attentionItems.filter((i) => i.reasons.includes("overdue")).length,
  };
  const keyOf = (t: AdminTicket) => `${t.boardId}:${t.id}`;
  const newRequestKeys = new Set(
    attentionItems.filter((i) => i.reasons.includes("new")).map((i) => keyOf(i.ticket))
  );
  const unassignedPriorityKeys = new Set(
    attentionItems.filter((i) => i.reasons.includes("unassigned")).map((i) => keyOf(i.ticket))
  );
  const dueTodayTickets = activeTickets.filter((t) => t.dueDate === today && !isDoneList(t.list));
  // Closes the side pane and scrolls to a dashboard panel, optionally filtering it.
  const jumpToDashSection = (id: string, filter?: AttentionReason) => {
    if (filter) setAttentionFilter(filter);
    setDashboardPane(null);
    window.setTimeout(
      () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      120
    );
  };
  const shownAttention =
    attentionFilter === "all"
      ? attentionItems
      : attentionItems.filter((i) => i.reasons.includes(attentionFilter));

  /* ---------- Dashboard: due soon ---------- */
  const in7 = addDays(today, 7);
  const in30 = addDays(today, 30);
  const dueOpen = activeTickets
    .filter((t) => matchesSearch(t) && t.dueDate && !isDoneList(t.list) && (t.dueDate as string) <= in30)
    .sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string));
  const deadlineGroups = [
    {
      id: "overdue",
      label: "Overdue",
      color: "#DC2626",
      soft: "#FEF2F2",
      border: "#FECACA",
      items: dueOpen.filter((t) => (t.dueDate as string) < today),
    },
    {
      id: "today",
      label: "Today",
      color: "#D97706",
      soft: "#FFFBEB",
      border: "#FDE68A",
      items: dueOpen.filter((t) => t.dueDate === today),
    },
    {
      id: "week",
      label: "Next 7 days",
      color: "#2563EB",
      soft: "#EFF6FF",
      border: "#BFDBFE",
      items: dueOpen.filter((t) => (t.dueDate as string) > today && (t.dueDate as string) <= in7),
    },
    {
      id: "later",
      label: "Within 30 days",
      color: "#7C3AED",
      soft: "#F5F3FF",
      border: "#DDD6FE",
      items: dueOpen.filter((t) => (t.dueDate as string) > in7),
    },
  ];

  /* ---------- Dashboard: recent activity ---------- */
  const allFeed: FeedItem[] = data.tickets
    .filter(matchesSearch)
    .flatMap((t) => [
      ...(t.comments || []).map((c) => ({
        kind: "comment" as const,
        id: c.id,
        ticket: t,
        actorName: c.authorName,
        actorRole: c.authorRole,
        text: c.body,
        timestamp: c.createdAt,
        isReply: Boolean(c.parentId),
      })),
      ...(t.history || []).map((h) => ({
        kind: "history" as const,
        id: h.id,
        ticket: t,
        actorName: h.actorName,
        actorRole: h.actorRole,
        text: h.details,
        timestamp: h.timestamp,
      })),
    ])
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const feedItems = allFeed.filter(
    (i) => (feedFilter === "all" || i.kind === feedFilter) && (!feedClientsOnly || i.actorRole === "client")
  );
  const feedDays: { key: string; label: string; items: FeedItem[] }[] = [];
  for (const item of feedItems.slice(0, feedLimit)) {
    const key = localDay(item.timestamp);
    let day = feedDays[feedDays.length - 1];
    if (!day || day.key !== key) {
      day = { key, label: dayLabel(item.timestamp), items: [] };
      feedDays.push(day);
    }
    day.items.push(item);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] text-[15px] text-[#09090B]">
      {/* ============================ TOP BAR ============================ */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-[#E4E4E7] bg-white/90 px-3 backdrop-blur-md sm:px-5">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open menu"
          aria-expanded={mobileNavOpen}
          className="-ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B] lg:hidden"
        >
          <Menu size={18} />
        </button>
        <div className="shrink-0">
          <BrandMark area="Admin console" />
        </div>

        <div className="mx-auto hidden min-w-0 max-w-xl flex-1 items-center sm:flex">
          <label className="group relative flex w-full items-center">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 text-[#71717A] transition group-focus-within:text-[#18181B]"
            />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={docsOpen ? "Search docs" : "Search issues, keys, clients…"}
              aria-label="Search"
              className="h-9 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-9 pr-9 text-[13px] text-[#09090B] outline-none transition placeholder:text-[#A1A1AA] hover:border-[#D4D4D8] hover:bg-white focus:border-[#18181B] focus:bg-white"
            />
            <kbd className="pointer-events-none absolute right-3 hidden rounded border border-[#E4E4E7] bg-white px-1.5 text-xs font-semibold text-[#71717A] sm:block">
              /
            </kbd>
          </label>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:ml-0 sm:gap-2">
          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            aria-label="Search"
            className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition hover:bg-[#F4F4F5] sm:hidden ${
              search ? "text-[#09090B]" : "text-[#52525B]"
            }`}
          >
            <Search size={18} />
            {search && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#2563EB]" />}
          </button>
          {docsOpen && (
              <button
                type="button"
                onClick={() => docsHandle.current?.create()}
                title="Write a new docs page"
                className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#18181B] px-3.5 text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-[#27272A]"
              >
                <Plus size={15} strokeWidth={2} />
                <span className="hidden sm:inline">New page</span>
              </button>
          )}
          <OpenInClaudeMenu
            onOpenMcp={() => setShowMcpModal(true)}
            getPrompt={() =>
              buildAdminClaudePrompt({
                boards: data.boards,
                tickets: activeTickets,
                url: typeof window !== "undefined" ? `${window.location.origin}/client/admin` : undefined,
              })
            }
          />

          <NotificationsMenu
            onOpenNotification={async (n) => {
              if (n.pageId) return openDocs({ page: n.pageId });
              if (!n.boardId || !n.cardId) return;
              await loadOverview();
              setSelectedTicketKey(`${n.boardId}:${n.cardId}`);
              setHighlightCommentId(n.commentId);
            }}
          />

          <Link
            href="/client/profile"
            title="View & edit profile"
            className="ml-1 hidden items-center gap-2.5 rounded-xl border-l border-[#E4E4E7] py-1 pr-2 pl-3 transition hover:bg-[#F4F4F5] md:flex"
          >
            <Avatar name={data.user.name} size={34} className="shadow-sm ring-2 ring-white" />
            <div className="leading-tight">
              <p className="max-w-36 truncate text-sm font-semibold text-[#09090B]">{data.user.name}</p>
              <p className="text-xs text-[#71717A]">Administrator</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#FFECEB] hover:text-[#C9372C]"
          >
            <LogOut size={18} />
          </button>
        </div>

        {/* Mobile: search expands over the header */}
        <AnimatePresence>
          {mobileSearchOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="absolute inset-0 z-10 flex items-center gap-2 bg-white px-3 sm:hidden"
            >
              <label className="relative flex min-w-0 flex-1 items-center">
                <Search size={15} className="pointer-events-none absolute left-3 text-[#71717A]" />
                <input
                  type="search"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setMobileSearchOpen(false)}
                  placeholder={docsOpen ? "Search docs" : "Search issues, keys, clients…"}
                  aria-label="Search"
                  className="h-9 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-9 pr-3 text-[16px] text-[#09090B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:bg-white sm:text-[13px]"
                />
              </label>
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="h-9 shrink-0 cursor-pointer rounded-lg px-2.5 text-[13px] font-medium text-[#52525B] transition hover:bg-[#F4F4F5]"
              >
                Cancel
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* ============================ SIDEBAR ============================ */}
        {(() => {
          const renderSidebar = (closeNav: () => void, docsSlotRef: (el: HTMLElement | null) => void) => {
            const goToDocs = (spaceId?: string) => {
              openDocs({ space: spaceId });
              closeNav();
            };
            return (
            <>
            <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2">
              <Avatar name={data.user.name} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[#09090B]">{data.user.name}</p>
                <p className="truncate text-[11px] font-medium text-[#71717A]">
                  {data.user.role === "admin" ? "Administrator" : "Client"} · {totalProjects}{" "}
                  {totalProjects === 1 ? "board" : "boards"}
                </p>
              </div>
            </div>
          <AdminNav
            activeTab={activeTab === "docs" ? null : activeTab}
            activeBoardId={null}
            docsActive={docsOpen}
            onOpenDocs={() => goToDocs()}
            docsSection={docsOpen ? <div ref={docsSlotRef} /> : <DocsSpacesNav onOpen={goToDocs} />}
            boards={data.boards}
            counts={navCounts}
            onSelectTab={(tab) => {
                  if (!leaveDocs()) return;
                  selectTab(tab);
                  closeNav();
                }}
            onCreateBoard={() => {
                  setCreateBoardOpen(true);
                  closeNav();
                }}
            onInviteBoard={(b) => {
                  setShareTarget({ boardId: b.boardId, clientName: b.clientName });
                  closeNav();
                }}
          />

          <SidebarHeading>Overall progress</SidebarHeading>
          <button
            type="button"
            onClick={() => {
              if (!leaveDocs()) return;
              setPaneSearch("");
              setPaneProjectId(null);
              setDashboardPane((p) => (p === "completed" ? null : "completed"));
            }}
            className={`w-full cursor-pointer rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:border-[#16A34A]/50 hover:bg-[#F0FDF4]/50 ${
              dashboardPane === "completed"
                ? "border-[#16A34A] bg-[#F0FDF4]/60"
                : "border-[#E4E4E7] bg-white"
            }`}
          >
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-[#52525B]">Completed</span>
              <span className="text-sm font-bold text-[#1F845A]">{completionPct}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
              <motion.div
                className="h-full rounded-full bg-[#22A06B]"
                initial={{ width: 0 }}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <p className="mt-2 text-xs text-[#71717A]">
              {completedTasks} of {totalTasks} issues done
            </p>
          </button>
            </>
            );
          };
          return (
            <>
              <ResizableSidebar>{renderSidebar(() => {}, setDocsSlot)}</ResizableSidebar>

              <AnimatePresence>
                {mobileNavOpen && (
                  <div className="fixed inset-0 z-50 lg:hidden">
                    <motion.div
                      className="absolute inset-0 bg-[#09090B]/40 backdrop-blur-[2px]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      onClick={() => setMobileNavOpen(false)}
                    />
                    <motion.aside
                      role="dialog"
                      aria-modal="true"
                      aria-label="Navigation"
                      className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col bg-white shadow-2xl"
                      initial={{ x: "-100%" }}
                      animate={{ x: 0 }}
                      exit={{ x: "-100%" }}
                      transition={{ type: "spring", stiffness: 380, damping: 36 }}
                    >
                      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E4E4E7] px-3">
                        <BrandMark area="Admin console" />
                        <button
                          type="button"
                          onClick={() => setMobileNavOpen(false)}
                          aria-label="Close menu"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                        >
                          <X size={18} />
                        </button>
                      </div>
                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
                        {renderSidebar(closeMobileNav, setDocsDrawerSlot)}
                      </div>
                    </motion.aside>
                  </div>
                )}
              </AnimatePresence>
            </>
          );
        })()}

        {/* ============================ MAIN ============================ */}
        {docsOpen && (
          <main className="min-w-0 flex-1 bg-white px-4 sm:px-8">
            <DocsWorkspace
              query={search}
              onQuery={setSearch}
              sidebarSlots={[docsSlot, docsDrawerSlot]}
              onNavigate={closeMobileNav}
              handle={docsHandle}
            />
          </main>
        )}
        <main className={docsOpen ? "hidden" : "min-w-0 flex-1 p-4 sm:p-6"}>
          <div
            className={`mb-4 flex flex-col gap-3 border-b border-[#E4E4E7] pb-4 sm:flex-row sm:items-end sm:justify-between ${
              activeTab === "dashboard" ? "hidden" : ""
            }`}
          >
            <div>
              <nav className="flex items-center gap-1.5 text-xs text-[#71717A]">
                <span>Admin console</span>
                <span className="text-[#D4D4D8]">/</span>
                <span className="font-medium text-[#52525B]">{crumb}</span>
              </nav>
              <AnimatePresence mode="wait">
                <motion.h1
                  key={activeTab + pageTitle[activeTab]}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="mt-1 text-xl font-semibold tracking-tight text-[#09090B] sm:text-2xl"
                >
                  {pageTitle[activeTab]}
                </motion.h1>
              </AnimatePresence>
            </div>

          </div>

          <AnimatePresence>
            {errorMsg && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#F8B4AE] bg-[#FFECEB] px-4 py-3 text-sm text-[#AE2E24]">
                  <span className="flex items-center gap-2 font-medium">
                    <CircleAlert size={16} className="shrink-0" aria-hidden />
                    {errorMsg}
                  </span>
                  <button
                    type="button"
                    onClick={() => setErrorMsg("")}
                    aria-label="Dismiss error"
                    className="cursor-pointer rounded p-1 hover:bg-white/60"
                  >
                    <X size={16} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* =========================== DASHBOARD =========================== */}
          {activeTab === "dashboard" && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              {/* Split header: greeting + actions on the left, 2x2 stats on the right */}
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-5">
                  <div>
                    <nav className="flex items-center gap-1.5 text-xs text-[#71717A]">
                      <span>Admin console</span>
                      <span className="text-[#D4D4D8]">/</span>
                      <span className="font-medium text-[#09090B]">Dashboard</span>
                    </nav>
                    <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#09090B] sm:text-2xl">
                      {pageTitle.dashboard}
                    </h1>
                    <div className="mt-1">
                      <LiveClock />
                    </div>
                  </div>
                  {/* Today at a glance: what needs doing, each item jumps to where it's handled */}
                  {(() => {
                    const dueTodayCount = dueTodayTickets.length;
                    const openPane = (pane: "new" | "overdue" | "today" | "unassigned") => {
                      setPaneSearch("");
                      setPaneProjectId(null);
                      setDashboardPane(pane);
                    };
                    const chips = [
                      {
                        key: "new",
                        n: attentionCounts.new,
                        label: attentionCounts.new === 1 ? "new client request" : "new client requests",
                        icon: <Inbox size={13} />,
                        color: "#7C3AED",
                        soft: "#F5F3FF",
                        onClick: () => openPane("new"),
                      },
                      {
                        key: "overdue",
                        n: attentionCounts.overdue,
                        label: "overdue",
                        icon: <AlarmClock size={13} />,
                        color: "#DC2626",
                        soft: "#FEF2F2",
                        onClick: () => openPane("overdue"),
                      },
                      {
                        key: "today",
                        n: dueTodayCount,
                        label: "due today",
                        icon: <CalendarClock size={13} />,
                        color: "#D97706",
                        soft: "#FFFBEB",
                        onClick: () => openPane("today"),
                      },
                      {
                        key: "unassigned",
                        n: attentionCounts.unassigned,
                        label: "high priority unassigned",
                        icon: <UserPlus size={13} />,
                        color: "#2563EB",
                        soft: "#EFF6FF",
                        onClick: () => openPane("unassigned"),
                      },
                    ].filter((c) => c.n > 0);
                    return (
                      <div className="border-t border-[#E4E4E7] pt-4">
                        <div className="mb-2.5 flex items-center justify-between gap-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                            Today at a glance
                          </p>
                          <p className="text-[11px] font-medium tabular-nums text-[#71717A]">
                            <span className="text-[#16A34A]">{completionPct}%</span> complete
                          </p>
                        </div>
                        {chips.length === 0 ? (
                          <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#16A34A]">
                            <CheckCircle2 size={15} /> Nothing urgent — you&apos;re all caught up.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {chips.map((c) => (
                              <button
                                key={c.key}
                                type="button"
                                onClick={c.onClick}
                                aria-label={`${c.n} ${c.label}`}
                                aria-pressed={dashboardPane === c.key}
                                style={{ "--chip": c.color, "--chip-soft": c.soft } as CSSProperties}
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#52525B] transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--chip)] hover:bg-[var(--chip-soft)] hover:text-[var(--chip)] hover:shadow-xs aria-pressed:border-[var(--chip)] aria-pressed:bg-[var(--chip-soft)] aria-pressed:text-[var(--chip)]"
                              >
                                <span className="text-[var(--chip)]">{c.icon}</span>
                                <span className="font-semibold tabular-nums text-[#09090B]">{c.n}</span>
                                {c.label}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#E4E4E7]">
                          <motion.div
                            className="h-full rounded-full bg-[#22A06B]"
                            initial={{ width: 0 }}
                            animate={{ width: `${completionPct}%` }}
                            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>

              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  icon={<Layers size={16} />}
                  label="Total issues"
                  value={totalTasks}
                  color="#2563EB"
                  active={dashboardPane === "total"}
                  onClick={() => {
                    setPaneSearch("");
                    setDashboardPane((p) => (p === "total" ? null : "total"));
                  }}
                />
                <StatCard
                  icon={<CheckCircle2 size={16} />}
                  label="Completed"
                  value={completedTasks}
                  color="#16A34A"
                  active={dashboardPane === "completed"}
                  onClick={() => {
                    setPaneSearch("");
                    setDashboardPane((p) => (p === "completed" ? null : "completed"));
                  }}
                />
                <StatCard
                  icon={<AlarmClock size={16} />}
                  label="Overdue"
                  value={overdueTasks}
                  color="#DC2626"
                  active={dashboardPane === "overdue"}
                  onClick={() => {
                    setPaneSearch("");
                    setDashboardPane((p) => (p === "overdue" ? null : "overdue"));
                  }}
                />
                <StatCard
                  icon={<Building2 size={16} />}
                  label="Client projects"
                  value={totalProjects}
                  color="#7C3AED"
                  active={dashboardPane === "projects"}
                  onClick={() => {
                    setPaneSearch("");
                    setPaneProjectId(null);
                    setDashboardPane((p) => (p === "projects" ? null : "projects"));
                  }}
                />
              </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* -------------------- NEEDS YOUR ATTENTION -------------------- */}
                <Panel id="dash-attention" className="lg:col-span-7">
                  <PanelHeader
                    icon={<BellRing size={17} />}
                    color="#C9372C"
                    soft="#FFECEB"
                    title="Needs your attention"
                    count={attentionItems.length}
                  />
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: "All", n: attentionItems.length },
                        { id: "new", label: "New from clients", n: attentionCounts.new },
                        { id: "unassigned", label: "Unassigned priority", n: attentionCounts.unassigned },
                        { id: "overdue", label: "Overdue", n: attentionCounts.overdue },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={attentionFilter === f.id}
                        onClick={() => setAttentionFilter(f.id)}
                        className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${attentionFilter === f.id ? "font-semibold text-[#09090B]" : "bg-[#FAFAFA] font-medium text-[#52525B] hover:bg-[#F4F4F5]"
                          }`}
                      >
                        {attentionFilter === f.id && (
                          <motion.span
                            layoutId="attention-pill"
                            transition={SPRING}
                            className="absolute inset-0 rounded-full bg-[#E4E4E7]"
                          />
                        )}
                        <span className="relative">{f.label}</span>
                        <span
                          className={`relative rounded-full px-1.5 text-[11px] font-medium tabular-nums ${attentionFilter === f.id ? "bg-white text-[#09090B]" : f.n > 0 ? "text-[#52525B]" : "text-[#A1A1AA]"
                            }`}
                        >
                          {f.n}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* No data-lenis-prevent / overscroll-contain: with Lenis allowNestedScroll the list scrolls
                      while it can, then the wheel hands off to the page at either end. */}
                  <div className="-mx-2.5 mt-3 divide-y divide-[#F1F1F4] lg:max-h-[26rem] lg:overflow-y-auto lg:pr-1">
                    {shownAttention.length === 0 ? (
                      <div className="flex flex-col items-center py-10 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFFF1] text-[#1F845A]">
                          <CheckCircle2 size={24} />
                        </span>
                        <p className="mt-3 text-sm font-semibold text-[#09090B]">You&apos;re all caught up</p>
                        <p className="mt-0.5 text-sm text-[#71717A]">Nothing here needs action right now.</p>
                      </div>
                    ) : (
                      <AnimatePresence initial={false}>
                        {shownAttention.map((item, i) => {
                          const t = item.ticket;
                          const canAssignMe =
                            !t.assignee && data.users.some((u) => u.id === data.user.id);
                          // Accent follows the most urgent reason: overdue first, then the first listed one.
                          const accent = REASON_META[item.reasons.includes("overdue") ? "overdue" : item.reasons[0]]?.color || "#A1A1AA";
                          return (
                            <motion.div
                              key={`${t.boardId}:${t.id}`}
                              layout
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.28, delay: Math.min(i, 10) * 0.03, ease: [0.16, 1, 0.3, 1] }}
                              className="py-1"
                            >
                              {/* The whole row opens the issue; the Assign menu sits beside it as a
                                  sibling (not nested inside it) so both stay reachable by keyboard and touch. */}
                              <div className="group relative flex items-start gap-3 overflow-hidden rounded-lg px-2.5 py-2 transition-colors duration-150 hover:bg-[#F7F9FC]">
                                {/* Reason-coloured accent that grows in on hover */}
                                <span
                                  aria-hidden
                                  className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
                                  style={{ background: accent }}
                                />
                                <span className="mt-0.5 shrink-0">
                                  <PriorityIcon priority={t.priority} />
                                </span>
                                <div className="min-w-0 flex-1 transition-transform duration-200 ease-out group-hover:translate-x-0.5">
                                  <button
                                    type="button"
                                    onClick={() => openTicket(t, item.lastClientCommentId)}
                                    className="flex w-full min-w-0 cursor-pointer items-baseline gap-2 text-left after:absolute after:inset-0 after:rounded-lg after:content-['']"
                                  >
                                    <span className="shrink-0 font-mono text-[11px] font-medium text-[#71717A]">{t.ticketKey}</span>
                                    <span className="line-clamp-2 text-[13px] font-medium text-[#18181B] transition-colors duration-150 group-hover:text-[#2563EB] sm:line-clamp-1">
                                      {t.title}
                                    </span>
                                  </button>
                                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                                    <span className="inline-flex min-w-0 items-center gap-1 text-xs text-[#71717A]">
                                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: avatarColor(t.clientName) }} />
                                      <span className="truncate">{t.clientName}</span>
                                    </span>
                                    {item.reasons.map((r) => (
                                      <ReasonChip key={r} reason={r} item={item} />
                                    ))}
                                  </div>
                                  {item.lastClientComment && (
                                    <p className="mt-1.5 line-clamp-1 border-l-2 border-[#E4E4E7] pl-2 text-sm text-[#52525B]">
                                      &ldquo;{item.lastClientComment}&rdquo;
                                    </p>
                                  )}
                                </div>
                                <div className="relative z-[1] flex shrink-0 items-center gap-2">
                                  {t.assignee ? (
                                    <Avatar name={t.assignee.name} size={28} />
                                  ) : (
                                    <AssignMenu
                                      ticketKey={t.ticketKey}
                                      users={usersForBoard(t.boardId)}
                                      currentUserId={canAssignMe ? data.user.id : null}
                                      disabled={saving}
                                      onAssign={(userId) =>
                                        void mutateTicket(t.boardId, {
                                          action: "assign",
                                          cardId: t.id,
                                          assigneeId: userId,
                                        })
                                      }
                                    />
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    )}
                  </div>
                </Panel>

                {/* -------------------- DUE SOON -------------------- */}
                <Panel id="dash-due" className="lg:col-span-5">
                  <PanelHeader
                    icon={<CalendarClock size={17} />}
                    color="#D97706"
                    soft="#FFFBEB"
                    title="Due soon"
                    count={deadlineGroups.reduce((n, g) => n + g.items.length, 0)}
                  />
                  <div className="-mx-2.5 mt-3 space-y-4 lg:max-h-[29rem] lg:overflow-y-auto lg:pr-1">
                    {deadlineGroups.every((g) => g.items.length === 0) ? (
                      <EmptyState icon={<CalendarClock size={22} />} text="No open issues due in the next 30 days." />
                    ) : (
                      deadlineGroups
                        .filter((g) => g.items.length > 0)
                        .map((g) => (
                          <div key={g.id}>
                            <p className="mb-1 flex items-center gap-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: g.color }}>
                              <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
                              {g.label}
                              <span
                                className="rounded-full px-1.5 text-[10px] tabular-nums"
                                style={{ background: g.soft, color: g.color }}
                              >
                                {g.items.length}
                              </span>
                            </p>
                            <div className="divide-y divide-[#F1F1F4]">
                              {g.items.map((t, i) => (
                                <motion.div
                                  key={`${t.boardId}:${t.id}`}
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.28, delay: Math.min(i, 10) * 0.03, ease: [0.16, 1, 0.3, 1] }}
                                  className="py-1"
                                >
                                <button
                                  type="button"
                                  onClick={() => openTicket(t)}
                                  className="group relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-lg px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-[#F7F9FC]"
                                >
                                  <span
                                    aria-hidden
                                    className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
                                    style={{ background: g.color }}
                                  />
                                  <div
                                    className="flex w-11 shrink-0 flex-col items-center overflow-hidden rounded-md border bg-white leading-tight transition duration-200 ease-out group-hover:-translate-y-px group-hover:shadow-[0_2px_6px_-2px_rgba(16,24,40,0.15)]"
                                    style={{ borderColor: g.border }}
                                  >
                                    <span
                                      className="w-full py-px text-center text-[10px] font-semibold uppercase text-white"
                                      style={{ background: g.color }}
                                    >
                                      {monthShort(t.dueDate as string)}
                                    </span>
                                    <span
                                      className="w-full py-0.5 text-center text-sm font-semibold tabular-nums"
                                      style={{ background: g.soft, color: g.color }}
                                    >
                                      {dayNum(t.dueDate as string)}
                                    </span>
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[13px] font-medium text-[#18181B] transition-colors duration-150 group-hover:text-[#2563EB]">
                                      {t.title}
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#71717A]">
                                      <span className="font-mono text-[11px] font-medium">{t.ticketKey}</span>
                                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: avatarColor(t.clientName) }} />
                                      {t.clientName}
                                      {t.dueLabel && <span className="font-medium text-[#52525B]">· {t.dueLabel}</span>}
                                    </p>
                                  </div>
                                  <span
                                    className="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                                    style={{ color: g.color, background: g.soft, borderColor: g.border }}
                                  >
                                    {dueRelative(t.dueDate as string, today)}
                                  </span>
                                  {t.assignee ? (
                                    <Avatar name={t.assignee.name} size={24} />
                                  ) : (
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#B3B9C4] text-[#A1A1AA]">
                                      <UserIcon size={11} />
                                    </span>
                                  )}
                                </button>
                                </motion.div>
                              ))}
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </Panel>

                {/* -------------------- RECENT ACTIVITY -------------------- */}
                <Panel className="lg:col-span-7">
                  <PanelHeader icon={<Activity size={17} />} color="#18181B" soft="#F4F4F5" title="Recent activity" />
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "all", label: "All", icon: <Layers size={13} /> },
                        { id: "comment", label: "Comments", icon: <MessageSquare size={13} /> },
                        { id: "history", label: "Changes", icon: <History size={13} /> },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={feedFilter === f.id}
                        onClick={() => {
                          setFeedFilter(f.id);
                          setFeedLimit(15);
                        }}
                        className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${feedFilter === f.id ? "font-semibold text-[#09090B]" : "bg-[#FAFAFA] font-medium text-[#52525B] hover:bg-[#F4F4F5]"
                          }`}
                      >
                        {feedFilter === f.id && (
                          <motion.span layoutId="feed-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-[#E4E4E7]" />
                        )}
                        <span className="relative">{f.icon}</span>
                        <span className="relative">{f.label}</span>
                      </button>
                    ))}
                    <span className="mx-0.5 hidden h-4 w-px bg-[#E4E4E7] sm:block" aria-hidden />
                    <button
                      type="button"
                      aria-pressed={feedClientsOnly}
                      onClick={() => setFeedClientsOnly((v) => !v)}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${feedClientsOnly
                        ? "border-[#18181B] bg-[#F4F4F5] font-semibold text-[#09090B]"
                        : "border-[#E4E4E7] bg-white font-medium text-[#52525B] hover:bg-[#FAFAFA]"
                        }`}
                    >
                      <Building2 size={13} /> Clients only
                    </button>
                  </div>

                  <div className="mt-4 lg:max-h-[32rem] lg:overflow-y-auto lg:pr-1">
                    {feedItems.length === 0 ? (
                      <EmptyState icon={<Activity size={22} />} text="No activity yet." />
                    ) : (
                      <div className="space-y-5">
                        {feedDays.map((day) => (
                          <div key={day.key}>
                            <p className="z-10 mb-2 bg-white py-1 text-[11px] font-semibold uppercase tracking-wider text-[#71717A] lg:sticky lg:top-0">
                              {day.label}
                            </p>
                            <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-[#E4E4E7]">
                              {day.items.map((item) => (
                                <motion.li
                                  key={`${item.kind}-${item.id}`}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  className="relative flex gap-3"
                                >
                                  <Avatar name={item.actorName} size={32} className="relative ring-4 ring-white" />
                                  <button
                                    type="button"
                                    onClick={() => openTicket(item.ticket, item.kind === "comment" ? item.id : undefined)}
                                    className="min-w-0 flex-1 cursor-pointer rounded-lg px-2 py-1 text-left transition hover:bg-[#FAFAFA]"
                                  >
                                    <p className="text-[13px] text-[#52525B]">
                                      <span className="font-medium text-[#09090B]">{item.actorName}</span>
                                      {item.actorRole === "client" && (
                                        <span className="ml-1.5 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#52525B]">
                                          Client
                                        </span>
                                      )}{" "}
                                      {item.kind === "comment"
                                        ? item.isReply
                                          ? "replied on"
                                          : "commented on"
                                        : "updated"}{" "}
                                      <span className="font-mono text-[11px] font-medium text-[#18181B]">{item.ticket.ticketKey}</span>{" "}
                                      <span className="text-[#09090B]">{item.ticket.title}</span>
                                    </p>
                                    {item.kind === "comment" ? (
                                      <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[13px] text-[#09090B]">
                                        {item.text}
                                      </p>
                                    ) : (
                                      <p className="mt-0.5 text-xs text-[#52525B]">{item.text}</p>
                                    )}
                                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#71717A]">
                                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: avatarColor(item.ticket.clientName) }} />
                                      {item.ticket.clientName} · {timeAgo(item.timestamp)}
                                    </p>
                                  </button>
                                </motion.li>
                              ))}
                            </ol>
                          </div>
                        ))}
                        {feedItems.length > feedLimit && (
                          <button
                            type="button"
                            onClick={() => setFeedLimit((n) => n + 15)}
                            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E7] py-2 text-sm font-semibold text-[#52525B] transition hover:bg-[#FAFAFA]"
                          >
                            <ChevronDown size={16} /> Show more ({feedItems.length - feedLimit} older)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </Panel>

                {/* -------------------- CLIENT PROJECTS -------------------- */}
                <Panel className="lg:col-span-5 lg:self-start">
                  <PanelHeader
                    icon={<FolderKanban size={17} />}
                    color="#52525B"
                    soft="#F4F4F5"
                    title="Client projects"
                    action={<LinkButton onClick={() => selectTab("projects")}>All projects</LinkButton>}
                  />
                  <div className="mt-3 space-y-3">
                    {filteredBoards.length === 0 ? (
                      <EmptyState icon={<FolderKanban size={22} />} text="No matching projects." />
                    ) : (
                      filteredBoards.map((b) => (
                        <ProjectSummary
                          key={b.boardId}
                          board={b}
                          compact
                          active={dashboardPane === "projects" && paneProjectId === b.boardId}
                          onOpen={() => {
                            setPaneSearch("");
                            setDashboardPane("projects");
                            setPaneProjectId(b.boardId);
                          }}
                        />
                      ))
                    )}
                  </div>
                </Panel>
              </div>
            </motion.div>
          )}

          {/* =========================== ALL ISSUES (BOARD + LIST) =========================== */}
          {activeTab === "tasks" && issuesView === "board" && (() => {
            const combinedLists = Array.from(new Set(data.boards.flatMap((b) => b.lists)));
            const boardScopeTickets = data.tickets.filter(
              (t) =>
                (kanbanBoardFilter === "all" || t.boardId === kanbanBoardFilter) &&
                (showArchived ? true : !t.archived) &&
                (!q ||
                  `${t.ticketKey} ${t.title} ${t.clientName} ${t.assignee?.name || ""}`
                    .toLowerCase()
                    .includes(q))
            );
            const quickCounts = {
              all: boardScopeTickets.length,
              mine: boardScopeTickets.filter((t) => t.assignee?.userId === data.user.id).length,
              unassigned: boardScopeTickets.filter((t) => !t.assignee).length,
              overdue: boardScopeTickets.filter(
                (t) => Boolean(t.dueDate && t.dueDate < today && !isDoneList(t.list))
              ).length,
            };
            const boardTickets = boardScopeTickets.filter((t) => {
              if (quickFilter === "mine") return t.assignee?.userId === data.user.id;
              if (quickFilter === "unassigned") return !t.assignee;
              if (quickFilter === "overdue") return Boolean(t.dueDate && t.dueDate < today && !isDoneList(t.list));
              return true;
            });
            const defaultCreateBoard =
              (kanbanBoardFilter !== "all" ? kanbanBoardFilter : createBoardId) ||
              data.boards[0]?.boardId ||
              "";

            const resetDrag = () => {
              setDragCard(null);
              setDragSourceList(null);
              setDropTargetList(null);
              setDragSlot(null);
            };

            /** Moves an issue straight away on screen; the save follows and reloads the real order. */
            const moveIssueLocally = (boardId: string, cardId: string, list: string, position: number) => {
              setData((prev) => {
                if (!prev) return prev;
                const moving = prev.tickets.find((t) => t.boardId === boardId && t.id === cardId);
                if (!moving) return prev;
                const target = prev.tickets
                  .filter((t) => t.boardId === boardId && t.list === list && !t.archived && t.id !== cardId)
                  .sort((a, b) => a.position - b.position);
                target.splice(Math.max(0, Math.min(position, target.length)), 0, { ...moving, list });
                const pos = new Map(target.map((t, i) => [t.id, i]));
                return {
                  ...prev,
                  tickets: prev.tickets.map((t) =>
                    t.boardId === boardId && pos.has(t.id) ? { ...t, list, position: pos.get(t.id)! } : t
                  ),
                };
              });
            };

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setKanbanBoardFilter("all")}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${kanbanBoardFilter === "all"
                      ? "border-[#18181B] bg-[#F4F4F5] font-semibold text-[#09090B]"
                      : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#FAFAFA]"
                      }`}
                  >
                    All boards <span className="ml-1 opacity-70">{totalTasks}</span>
                  </button>
                  {data.boards.map((b) => (
                    <button
                      key={b.boardId}
                      type="button"
                      onClick={() => setKanbanBoardFilter(b.boardId)}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${kanbanBoardFilter === b.boardId
                        ? "border-[#18181B] bg-[#F4F4F5] font-semibold text-[#09090B]"
                        : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#FAFAFA]"
                        }`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: avatarColor(b.clientName) }} />
                      {b.clientName}
                      <span className="opacity-70">{b.totalCards}</span>
                    </button>
                  ))}
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setIssuesView("board")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white px-2.5 py-1 font-semibold text-[#09090B] shadow-2xs"
                      >
                        <SquareKanban size={13} /> Board
                      </button>
                      <button
                        type="button"
                        onClick={() => setIssuesView("list")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[#71717A] hover:text-[#09090B]"
                      >
                        <ListTodo size={13} /> List
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomListTargetBoard(kanbanBoardFilter);
                        setAddingCustomList((v) => !v);
                      }}
                      className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA]"
                    >
                      <Plus size={14} />
                      Add list
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowArchived((v) => !v)}
                      className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${showArchived
                        ? "border-[#18181B] bg-[#F4F4F5] text-[#09090B]"
                        : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#FAFAFA]"
                        }`}
                    >
                      <Archive size={14} />
                      {showArchived ? "Hide archived" : "Show archived"}
                    </button>
                  </div>
                </div>

                {/* Quick filter pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All", icon: <Layers size={14} />, tone: "" },
                      { id: "mine", label: "Assigned to me", icon: <UserIcon size={14} />, tone: "" },
                      { id: "unassigned", label: "Unassigned", icon: <UserX size={14} />, tone: "" },
                      { id: "overdue", label: "Overdue", icon: <AlarmClock size={14} />, tone: "#DC2626" },
                    ] as const
                  ).map((f) => {
                    const on = quickFilter === f.id;
                    const n = quickCounts[f.id];
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setQuickFilter(on && f.id !== "all" ? "all" : f.id)}
                        className={`flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition-all duration-150 active:scale-[0.97] ${
                          on
                            ? "border-[#18181B] bg-[#18181B] text-white shadow-xs"
                            : "border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#D4D4D8] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                        }`}
                      >
                        <span className="flex" style={{ color: on ? "#FFFFFF" : f.tone || "#71717A" }}>
                          {f.icon}
                        </span>
                        {f.label}
                        <span
                          className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                            on
                              ? "bg-white/20 text-white"
                              : n > 0 && f.tone
                                ? "bg-[#FEF2F2] text-[#DC2626]"
                                : "bg-[#F4F4F5] text-[#71717A]"
                          }`}
                        >
                          {n}
                        </span>
                      </button>
                    );
                  })}
                  {quickFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setQuickFilter("all")}
                      className="flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-[#18181B] hover:bg-[#F4F4F5]"
                    >
                      <X size={14} /> Clear
                    </button>
                  )}
                </div>

                {addingCustomList && (
                  <form
                    onSubmit={handleAddCustomList}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white p-3"
                  >
                    <input
                      type="text"
                      value={customListName}
                      onChange={(e) => setCustomListName(e.target.value)}
                      placeholder="Custom list name (e.g. Blocked, QA, Client Approval)"
                      maxLength={40}
                      className="min-w-56 flex-1 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                      autoFocus
                    />
                    <select
                      value={customListTargetBoard}
                      onChange={(e) => setCustomListTargetBoard(e.target.value)}
                      className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-[#09090B]"
                    >
                      <option value="all">All client boards</option>
                      {data.boards.map((b) => (
                        <option key={b.boardId} value={b.boardId}>
                          {b.clientName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={saving || !customListName.trim()}
                      className="cursor-pointer rounded-lg bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Create list
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCustomList(false);
                        setCustomListName("");
                      }}
                      className="cursor-pointer rounded-lg border border-[#E4E4E7] px-3 py-1.5 text-xs text-[#52525B]"
                    >
                      Cancel
                    </button>
                  </form>
                )}

                <div className="-mx-4 flex items-stretch gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
                  {combinedLists.map((listName, colIdx) => {
                    const colTickets = boardTickets
                      .filter((t) => t.list === listName)
                      .sort((a, b) => a.position - b.position);
                    const isDropTarget = dropTargetList === listName;
                    const theme = listTheme(listName);
                    const isDoneCol = isDoneList(listName);

                    // Black drop line: hidden where dropping wouldn't move the issue.
                    const draggedIdx = dragCard
                      ? colTickets.findIndex((t) => t.id === dragCard.cardId && t.boardId === dragCard.boardId)
                      : -1;
                    const rawSlot = dragCard && dragSlot?.list === listName ? dragSlot.index : null;
                    const slotIndex =
                      rawSlot !== null && draggedIdx >= 0 && (rawSlot === draggedIdx || rawSlot === draggedIdx + 1)
                        ? null
                        : rawSlot;
                    // Line -> the index the server expects among the dragged issue's board's issues in this
                    // list (not archived, not counting itself). Uses the full list, so filtered-out issues
                    // don't throw it off.
                    const positionAt = (slot: number) => {
                      if (!dragCard) return 0;
                      const full = data.tickets
                        .filter(
                          (t) =>
                            t.boardId === dragCard.boardId && t.list === listName && !t.archived && t.id !== dragCard.cardId
                        )
                        .sort((a, b) => a.position - b.position);
                      const inFull = (t: { id: string; boardId: string }) =>
                        t.boardId === dragCard.boardId ? full.findIndex((f) => f.id === t.id) : -1;
                      const next = colTickets.slice(slot).find((t) => inFull(t) >= 0);
                      if (next) return inFull(next);
                      const prev = [...colTickets.slice(0, slot)].reverse().find((t) => inFull(t) >= 0);
                      return prev ? inFull(prev) + 1 : full.length;
                    };

                    return (
                      <motion.section
                        key={listName}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: colIdx * 0.05, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        aria-label={`${listName} column`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropTargetList !== listName) setDropTargetList(listName);
                          // Below the last issue or in empty space: the line goes at the end.
                          if (dragCard && !(e.target as Element).closest?.("[data-drop-item]")) {
                            const end = colTickets.length;
                            if (dragSlot?.list !== listName || dragSlot.index !== end) {
                              setDragSlot({ list: listName, index: end });
                            }
                          }
                        }}
                        onDragLeave={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                            setDropTargetList(null);
                            if (dragSlot?.list === listName) setDragSlot(null);
                          }
                        }}
                        onDrop={async (e) => {
                          e.preventDefault();
                          setDropTargetList(null);
                          if (dragCard) {
                            const { boardId, cardId } = dragCard;
                            const lineHidden = slotIndex === null && rawSlot !== null;
                            const position = positionAt(slotIndex ?? colTickets.length);
                            resetDrag();
                            if (lineHidden) return; // already there
                            moveIssueLocally(boardId, cardId, listName, position);
                            const ok = await mutateTicket(boardId, {
                              action: "move",
                              cardId,
                              list: listName,
                              position,
                            });
                            if (!ok) void loadOverview(); // undo the on-screen move
                          } else if (dragSourceList && dragSourceList !== listName) {
                            const src = dragSourceList;
                            setDragSourceList(null);
                            const affectedBoards = Array.from(
                              new Set(
                                boardTickets
                                  .filter((t) => t.list === src && !t.archived)
                                  .map((t) => t.boardId)
                              )
                            );
                            for (const bId of affectedBoards) {
                              await mutateTicket(bId, {
                                action: "bulk_move",
                                sourceList: src,
                                targetList: listName,
                              });
                            }
                          }
                        }}
                        className="group/col flex w-[300px] shrink-0 flex-col rounded-xl transition-[background-color,box-shadow] duration-200 xl:w-auto xl:min-w-[260px] xl:flex-1"
                        style={{
                          background: isDropTarget
                            ? theme.soft
                            : dragCard && draggedIdx < 0
                              ? `${theme.soft}80`
                              : "#F4F4F5",
                          boxShadow: isDropTarget
                            ? `0 0 0 2px ${theme.color}`
                            : dragCard && draggedIdx < 0
                              ? `0 0 0 1.5px ${theme.color}55`
                              : undefined,
                        }}
                      >
                        <div className="h-1 rounded-t-xl" style={{ background: theme.color }} aria-hidden />
                        <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: theme.color }} />
                            <div className="group/title relative min-w-0">
                              <h2
                                title={listName}
                                className="-mx-1 truncate rounded-md px-1 py-0.5 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 group-hover/title:bg-white/80"
                                style={{ color: theme.text }}
                              >
                                {listName}
                              </h2>
                              <span
                                role="tooltip"
                                className="pointer-events-none absolute top-full left-0 z-30 mt-2 -translate-y-1 scale-95 whitespace-nowrap rounded-lg bg-[#18181B] px-2.5 py-1.5 text-[11px] font-medium normal-case tracking-normal text-white opacity-0 shadow-lg transition-all duration-150 ease-out group-hover/title:translate-y-0 group-hover/title:scale-100 group-hover/title:opacity-100"
                              >
                                <span
                                  aria-hidden
                                  className="absolute -top-1 left-3 h-2 w-2 rotate-45 bg-[#18181B]"
                                />
                                <span className="relative">{listName}</span>
                              </span>
                            </div>
                            <motion.span
                              key={colTickets.length}
                              initial={{ scale: 1.4 }}
                              animate={{ scale: 1 }}
                              className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                              style={{ color: theme.text }}
                            >
                              {colTickets.length}
                            </motion.span>
                          </div>
                          <div className="flex items-center gap-0.5 opacity-70 transition group-hover/col:opacity-100">
                            {colTickets.length > 0 && (
                              <button
                                type="button"
                                draggable
                                onDragStart={(e) => {
                                  setDragCard(null);
                                  setDragSourceList(listName);
                                  e.dataTransfer.effectAllowed = "move";
                                }}
                                onDragEnd={resetDrag}
                                title={`Drag onto another column to move all ${colTickets.length} issues`}
                                aria-label={`Move all issues in ${listName}`}
                                className="flex h-7 cursor-grab items-center rounded-md px-1.5 text-[#52525B] transition hover:bg-white active:cursor-grabbing"
                              >
                                <GripVertical size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setAddingInList(listName);
                                setNewTitle("");
                              }}
                              title={`Add issue to ${listName}`}
                              aria-label={`Add issue to ${listName}`}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#52525B] transition hover:bg-white"
                            >
                              <Plus size={16} />
                            </button>
                            {!["to do", "in progress", "in review", "done"].includes(listName.toLowerCase()) && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDeleteCustomList(listName)}
                                title={`Delete custom list "${listName}"`}
                                aria-label={`Delete custom list ${listName}`}
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#DC2626] transition hover:bg-white disabled:opacity-50"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        <AnimatePresence>
                          {isDropTarget && dragSourceList && dragSourceList !== listName && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="mx-2 mb-2 overflow-hidden"
                            >
                              <div
                                className="rounded-lg border-2 border-dashed bg-white/70 px-3 py-3 text-center text-sm font-semibold"
                                style={{ borderColor: theme.color, color: theme.text }}
                              >
                                Drop to move every issue from &ldquo;{dragSourceList}&rdquo;
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className="flex min-h-[72px] flex-col gap-2 px-2 pb-1">
                          <AnimatePresence initial={false}>
                            {colTickets.map((t, idx) => (
                              <BoardCardTile
                                key={`${t.boardId}:${t.id}`}
                                card={t}
                                cardKey={t.ticketKey}
                                projectName={kanbanBoardFilter === "all" ? t.clientName : undefined}
                                today={today}
                                isDone={isDoneCol}
                                index={idx}
                                draggable
                                isDragging={dragCard?.cardId === t.id && dragCard.boardId === t.boardId}
                                showDropLine={false}
                                dropLine={
                                  slotIndex === idx
                                    ? "before"
                                    : slotIndex === colTickets.length && idx === colTickets.length - 1
                                      ? "after"
                                      : null
                                }
                                dropColor={theme.color}
                                columnColor={theme.color}
                                onOpen={() => openTicket(t)}
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  setDragSourceList(null);
                                  setDragCard({ boardId: t.boardId, cardId: t.id });
                                  e.dataTransfer.effectAllowed = "move";
                                }}
                                onDragEnd={resetDrag}
                                onDragOver={(e) => {
                                  if (!dragCard) return;
                                  e.preventDefault();
                                  if (dragCard.cardId === t.id && dragCard.boardId === t.boardId) {
                                    if (dragSlot) setDragSlot(null); // over itself: it wouldn't move
                                    return;
                                  }
                                  // Top half: line above this issue. Bottom half: below it.
                                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                  const index = idx + (e.clientY > r.top + r.height / 2 ? 1 : 0);
                                  if (dragSlot?.list !== listName || dragSlot.index !== index) {
                                    setDragSlot({ list: listName, index });
                                  }
                                }}
                                onDrop={() => {
                                  /* handled by the column, so every drop lands at the line */
                                }}
                              />
                            ))}
                          </AnimatePresence>
                          {colTickets.length === 0 && slotIndex === 0 && (
                            <div aria-hidden className="pointer-events-none flex items-center">
                              <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
                              <span className="h-[3px] flex-1 rounded-full bg-[#18181B]" />
                              <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
                            </div>
                          )}
                          {colTickets.length === 0 && addingInList !== listName && (
                            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#E4E4E7] px-3 py-6 text-center">
                              <Inbox size={22} className="text-[#B3B9C4]" />
                              <p className="mt-1.5 text-sm text-[#71717A]">Drop issues here</p>
                            </div>
                          )}
                        </div>

                        <div className="p-2">
                          {addingInList === listName ? (
                            <motion.form
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!newTitle.trim() || !defaultCreateBoard) return;
                                // Hand the title over to the full Create issue popup instead of creating straight away.
                                openCreateDraft(defaultCreateBoard, listName, newTitle.trim(), newClientEditable);
                                setNewTitle("");
                                setNewClientEditable(true);
                                setAddingInList(null);
                              }}
                              className="space-y-2"
                            >
                              {kanbanBoardFilter === "all" && data.boards.length > 1 && (
                                <select
                                  value={defaultCreateBoard}
                                  onChange={(e) => setCreateBoardId(e.target.value)}
                                  aria-label="Client board"
                                  className="w-full rounded-lg border-2 border-[#E4E4E7] bg-white px-2.5 py-1.5 text-sm text-[#09090B] outline-none focus:border-[#388BFF]"
                                >
                                  {data.boards.map((b) => (
                                    <option key={b.boardId} value={b.boardId}>
                                      {b.clientName}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <textarea
                                value={newTitle}
                                onChange={(e) => setNewTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    e.currentTarget.form?.requestSubmit();
                                  }
                                  if (e.key === "Escape") setAddingInList(null);
                                }}
                                placeholder="What needs to be done?"
                                rows={2}
                                className="w-full resize-none rounded-lg border-2 border-[#388BFF] bg-white px-3 py-2 text-sm text-[#09090B] shadow-sm outline-none placeholder:text-[#A1A1AA]"
                                autoFocus
                              />
                              <label className="flex cursor-pointer items-center gap-2 text-sm text-[#52525B]">
                                <input
                                  type="checkbox"
                                  checked={newClientEditable}
                                  onChange={(e) => setNewClientEditable(e.target.checked)}
                                  className="h-4 w-4 accent-[#18181B]"
                                />
                                Client can edit
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="submit"
                                  disabled={!newTitle.trim()}
                                  className="cursor-pointer rounded-lg bg-[#18181B] px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  Add issue
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingInList(null);
                                    setNewTitle("");
                                  }}
                                  aria-label="Cancel"
                                  className="cursor-pointer rounded-lg p-1.5 text-[#52525B] transition hover:bg-[#E4E4E7]"
                                >
                                  <X size={18} />
                                </button>
                              </div>
                            </motion.form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAddingInList(listName)}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#52525B] transition hover:bg-[#E4E4E7]/70 hover:text-[#09090B]"
                            >
                              <Plus size={17} />
                              Create issue
                            </button>
                          )}
                        </div>
                      </motion.section>
                    );
                  })}
                </div>
                <QuickMoveDock
                  active={Boolean(dragCard)}
                  lists={combinedLists}
                  currentList={
                    dragCard
                      ? data.tickets.find(
                          (t) => t.id === dragCard.cardId && t.boardId === dragCard.boardId
                        )?.list ?? null
                      : null
                  }
                  getTheme={listTheme}
                  onMoveTo={async (targetList) => {
                    if (!dragCard) return;
                    const { boardId, cardId } = dragCard;
                    resetDrag();
                    const destCount = data.tickets.filter(
                      (t) => t.boardId === boardId && t.list === targetList && !t.archived && t.id !== cardId
                    ).length;
                    moveIssueLocally(boardId, cardId, targetList, destCount);
                    const ok = await mutateTicket(boardId, {
                      action: "move",
                      cardId,
                      list: targetList,
                      position: destCount,
                    });
                    if (!ok) void loadOverview();
                  }}
                />
              </div>
            );
          })()}

          {/* =========================== BOARDS (PROJECTS) =========================== */}
          {activeTab === "projects" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              {filteredBoards.length === 0 ? (
                <Panel>
                  <EmptyState icon={<FolderKanban size={22} />} text="No matching projects." />
                </Panel>
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
                  {filteredBoards.map((b, i) => (
                    <motion.div
                      key={b.boardId}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      whileHover={{ y: -2 }}
                      // The whole card opens the board; its name (rename), buttons and links keep their own clicks.
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
                        if (window.getSelection()?.toString()) return;
                        router.push(boardHref(b.boardId));
                      }}
                      className="flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-xs transition-all hover:border-[#D4D4D8] hover:shadow-md"
                    >
                      <div className="flex flex-1 flex-col p-5">
                        <ProjectSummary board={b} onRename={(name) => renameBoardInline(b.boardId, name)} />

                        <div className="mt-4 grid grid-cols-2 gap-2">
                          {b.lists.map((l) => {
                            const theme = listTheme(l);
                            return (
                              <div
                                key={l}
                                className="flex items-center justify-between gap-2 rounded-lg border border-[#F4F4F5] bg-[#FAFAFA] px-3 py-2 text-xs"
                              >
                                <span className="flex min-w-0 items-center gap-2 font-medium text-[#52525B]">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ background: theme.color }}
                                    aria-hidden
                                  />
                                  <span className="truncate">{l}</span>
                                </span>
                                <span className="font-semibold tabular-nums text-[#09090B]">
                                  {b.statusCounts[l] || 0}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#F4F4F5] pt-4">
                          <button
                            type="button"
                            onClick={() => {
                              setFilterBoard(b.boardId);
                              selectTab("tasks");
                            }}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                          >
                            <ListTodo size={14} />
                            Issues ({b.totalCards})
                          </button>
                          <div className="flex shrink-0 items-center gap-2">
                            <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() =>
                                openBoardAction({ kind: "rename", boardId: b.boardId, clientName: b.clientName })
                              }
                              title="Rename board"
                              aria-label={`Rename board ${b.clientName}`}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#F4F4F5] hover:text-[#52525B]"
                            >
                              <PencilLine size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openBoardAction({
                                  kind: "archive",
                                  boardId: b.boardId,
                                  clientName: b.clientName,
                                  totalCards: b.totalCards,
                                })
                              }
                              title="Archive board"
                              aria-label={`Archive board ${b.clientName}`}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#F4F4F5] hover:text-[#52525B]"
                            >
                              <Archive size={14} />
                            </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShareTarget({ boardId: b.boardId, clientName: b.clientName })}
                              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA]"
                            >
                              <UserPlus size={13} />
                              Invite
                            </button>
                            <Link
                              href={boardHref(b.boardId)}
                              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#18181B] px-3 text-xs font-semibold text-white transition hover:bg-[#27272A]"
                            >
                              Open board <ArrowRight size={13} />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: filteredBoards.length * 0.05 }}
                    whileHover={{ y: -3, scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setCreateBoardOpen(true)}
                    className="group flex h-full min-h-[268px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#E4E4E7] bg-[#FAFAFA]/60 p-6 text-center transition-all duration-200 hover:border-[#18181B]/40 hover:bg-white hover:shadow-[0_10px_25px_-8px_rgba(9,9,11,0.1)]"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white text-[#52525B] shadow-2xs transition-all duration-300 group-hover:scale-110 group-hover:rotate-90 group-hover:border-[#18181B] group-hover:bg-[#18181B] group-hover:text-white">
                      <Plus size={20} strokeWidth={2} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#09090B]">Create new board</p>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        Set up a new Board
                      </p>
                    </div>
                  </motion.button>
                </div>
              )}

              {(data?.archivedBoards?.length || 0) > 0 && (
                <section className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white">
                  <button
                    type="button"
                    onClick={() => setArchivedOpen((v) => !v)}
                    aria-expanded={archivedOpen}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#FAFAFA]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Archive size={15} className="text-[#A1A1AA]" />
                      <span className="text-sm font-semibold text-[#18181B]">Archived boards</span>
                      <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#52525B]">
                        {data?.archivedBoards?.length}
                      </span>
                      <span className="hidden text-xs text-[#A1A1AA] sm:inline">
                        Hidden from clients and Claude · read-only
                      </span>
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-[#A1A1AA] transition-transform duration-200 ${archivedOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {archivedOpen && (
                      <motion.ul
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="divide-y divide-[#F1F1F4] overflow-hidden border-t border-[#F1F1F4]"
                      >
                        {data?.archivedBoards?.map((ab) => (
                          <li
                            key={ab.boardId}
                            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#FAFAFA]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[#3F3F46]">{ab.clientName}</p>
                              <p className="mt-0.5 text-xs text-[#A1A1AA]">
                                Archived {timeAgo(ab.archivedAt)}
                                {ab.archivedBy ? ` by ${ab.archivedBy}` : ""} · {ab.totalCards}{" "}
                                {ab.totalCards === 1 ? "issue" : "issues"} · {ab.totalComments}{" "}
                                {ab.totalComments === 1 ? "comment" : "comments"}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={boardActionBusy}
                                onClick={() => void runBoardAction("restore_board", ab.boardId)}
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#FAFAFA] disabled:opacity-50"
                              >
                                <ArchiveRestore size={13} /> Restore
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openBoardAction({
                                    kind: "delete",
                                    boardId: ab.boardId,
                                    clientName: ab.clientName,
                                    totalCards: ab.totalCards,
                                    totalComments: ab.totalComments,
                                  })
                                }
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                              >
                                <Trash2 size={13} /> Delete permanently
                              </button>
                            </div>
                          </li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                  {boardActionError && !boardAction && (
                    <p className="border-t border-[#F1F1F4] px-5 py-2.5 text-xs text-[#DC2626]">{boardActionError}</p>
                  )}
                </section>
              )}
            </motion.div>
          )}

          {/* =========================== ISSUES (LIST) =========================== */}
          {activeTab === "tasks" && issuesView === "list" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white p-2.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="inline-flex h-8 items-center rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => setIssuesView("board")}
                    className="inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[#71717A] transition-colors duration-150 hover:text-[#18181B]"
                  >
                    <SquareKanban size={14} /> Board
                  </button>
                  <button
                    type="button"
                    onClick={() => setIssuesView("list")}
                    className="inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md bg-white px-2.5 font-medium text-[#18181B] shadow-[0_1px_2px_rgba(16,24,40,0.08)]"
                  >
                    <ListTodo size={14} /> List
                  </button>
                </div>
                <span className="mx-1 hidden h-5 w-px bg-[#E4E4E7] sm:block" aria-hidden />
                <FilterSelect value={filterBoard} onChange={setFilterBoard} label="Board">
                  <option value="all">All boards</option>
                  {data.boards.map((b) => (
                    <option key={b.boardId} value={b.boardId}>
                      {b.clientName}
                    </option>
                  ))}
                </FilterSelect>
                <FilterSelect value={filterStatus} onChange={setFilterStatus} label="Status">
                  <option value="all">All statuses</option>
                  {allStatuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </FilterSelect>
                <FilterSelect value={filterAssignee} onChange={setFilterAssignee} label="Assignee">
                  <option value="all">All assignees</option>
                  <option value="unassigned">Unassigned</option>
                  {data.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </FilterSelect>
                <ToggleChip active={onlyOverdue} onClick={() => setOnlyOverdue((v) => !v)} tone="red">
                  <AlarmClock size={14} /> Overdue only
                </ToggleChip>
                <ToggleChip active={showArchived} onClick={() => setShowArchived((v) => !v)} tone="purple">
                  <Archive size={14} /> Show archived
                </ToggleChip>
                {issueFiltersActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterBoard("all");
                      setFilterStatus("all");
                      setFilterAssignee("all");
                      setOnlyOverdue(false);
                    }}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[13px] text-[#52525B] transition-colors duration-150 hover:bg-[#F4F4F5] hover:text-[#18181B]"
                  >
                    <X size={14} /> Clear
                  </button>
                )}
                <span className="ml-auto pr-1.5 text-[13px] text-[#71717A]">
                  <span className="font-medium text-[#27272A] tabular-nums">{filteredTickets.length}</span>{" "}
                  {filteredTickets.length === 1 ? "issue" : "issues"}
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E4E4E7] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <table className="w-full min-w-[900px] text-left text-[13px] text-[#3F3F46]">
                  <thead className="bg-[#FAFAFA] text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]">
                    <tr className="border-b border-[#EDEDF0]">
                      <th className="w-[112px] py-2.5 pr-3 pl-5 font-medium">Key</th>
                      <th className="min-w-[220px] px-3 py-2.5 font-medium">Summary</th>
                      <th className="px-3 py-2.5 font-medium">Project</th>
                      <th className="w-[150px] px-3 py-2.5 font-medium">Status</th>
                      <th className="w-[220px] px-3 py-2.5 font-medium">Assignee</th>
                      <th className="w-[110px] px-3 py-2.5 font-medium">Due</th>
                      <th className="w-[96px] py-2.5 pr-5 pl-3 font-medium">Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTickets.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <EmptyState icon={<Search size={22} />} text="No issues match the current filters." />
                        </td>
                      </tr>
                    ) : (
                      filteredTickets.map((t, i) => {
                        const totalMins = (t.worklogs || []).reduce(
                          (acc, w) => acc + (w.timeSpentMinutes || 0),
                          0
                        );
                        const theme = listTheme(t.list);
                        const commentCount = t.comments?.length || 0;
                        return (
                          <motion.tr
                            key={`${t.boardId}:${t.id}`}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: t.archived ? 0.6 : 1, y: 0 }}
                            transition={{ duration: 0.28, delay: Math.min(i, 14) * 0.025, ease: [0.16, 1, 0.3, 1] }}
                            // The whole row opens the issue; the status and assignee pickers keep their own clicks.
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest("select, button, a, input, label")) return;
                              openTicket(t);
                            }}
                            className="group cursor-pointer border-b border-[#F1F1F4] transition-colors duration-150 last:border-0 hover:bg-[#F7F9FC]"
                          >
                            <td className="relative whitespace-nowrap py-3 pr-3 pl-5">
                              {/* Status-coloured accent that grows in on row hover */}
                              <span
                                aria-hidden
                                className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
                                style={{ background: theme.color }}
                              />
                              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium tabular-nums text-[#71717A] transition-colors duration-150 group-hover:text-[#3F3F46]">
                                <PriorityIcon priority={t.priority} size={13} />
                                {t.ticketKey}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => openTicket(t)}
                                className="cursor-pointer text-left text-[13.5px] leading-snug font-medium text-[#18181B] transition-colors duration-150 hover:text-[#2563EB]"
                              >
                                {t.title}
                                <ArrowUpRight
                                  size={14}
                                  aria-hidden
                                  className="ml-1 inline -translate-x-1 align-[-2px] text-[#2563EB] opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                                />
                              </button>
                              {t.clientEditable === false && (
                                <Lock size={12} className="ml-1.5 inline text-[#B45309]" aria-label="Locked for client" />
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-[#52525B]">
                              <span className="inline-flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full" style={{ background: avatarColor(t.clientName) }} />
                                {t.clientName}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <span className="relative inline-flex items-center">
                                <span
                                  aria-hidden
                                  className="pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full"
                                  style={{ background: theme.color }}
                                />
                                <select
                                  value={t.list}
                                  disabled={saving}
                                  aria-label={`Status of ${t.ticketKey}`}
                                  onChange={(e) =>
                                    mutateTicket(t.boardId, {
                                      action: "move",
                                      cardId: t.id,
                                      list: e.target.value,
                                    })
                                  }
                                  className="cursor-pointer appearance-none rounded-full py-1 pr-7 pl-6 text-[12px] font-medium outline-none transition duration-150 hover:brightness-[0.97] focus-visible:ring-2 focus-visible:ring-[#93C5FD] disabled:opacity-60 [&>option]:bg-white [&>option]:text-[#18181B]"
                                  style={{
                                    background: theme.soft,
                                    color: theme.text,
                                    boxShadow: `inset 0 0 0 1px ${theme.color}40`,
                                  }}
                                >
                                  {t.boardLists.map((l) => (
                                    <option key={l} value={l}>
                                      {l}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown
                                  size={12}
                                  aria-hidden
                                  className="pointer-events-none absolute right-2.5"
                                  style={{ color: theme.text }}
                                />
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                {t.assignee ? (
                                  <Avatar name={t.assignee.name} size={22} />
                                ) : (
                                  <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-dashed border-[#C4C9D2] text-[#A1A1AA]">
                                    <UserIcon size={11} />
                                  </span>
                                )}
                                <span className="relative inline-flex items-center">
                                  <select
                                    value={t.assignee?.userId || ""}
                                    disabled={saving}
                                    aria-label={`Assignee of ${t.ticketKey}`}
                                    onChange={(e) =>
                                      mutateTicket(t.boardId, {
                                        action: "assign",
                                        cardId: t.id,
                                        assigneeId: e.target.value || null,
                                      })
                                    }
                                    title={t.assignee?.name || "Unassigned"}
                                    className={`w-44 max-w-44 cursor-pointer appearance-none truncate rounded-md py-1 pr-6 pl-1.5 text-[13px] outline-none transition-colors duration-150 hover:bg-[#EEF1F5] focus-visible:ring-2 focus-visible:ring-[#93C5FD] disabled:opacity-60 [&>option]:text-[#18181B] ${
                                      t.assignee ? "text-[#27272A]" : "text-[#A1A1AA]"
                                    }`}
                                  >
                                    <option value="">Unassigned</option>
                                    {data.users.map((u) => (
                                      <option key={u.id} value={u.id}>
                                        {u.name}
                                      </option>
                                    ))}
                                  </select>
                                  <ChevronDown
                                    size={12}
                                    aria-hidden
                                    className="pointer-events-none absolute right-1.5 text-[#A1A1AA] opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                                  />
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              {t.dueLabel || t.dueDate ? (
                                <DueChip dueDate={t.dueDate} dueLabel={t.dueLabel} today={today} isDone={isDoneList(t.list)} />
                              ) : (
                                <span className="text-[#D4D4D8]">—</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-5 pl-3 text-[12px] tabular-nums">
                              <span className="inline-flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    // Open the issue scrolled to its latest comment.
                                    const latest = [...(t.comments || [])]
                                      .filter((c) => !c.parentId)
                                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
                                    openTicket(t, latest?.id);
                                  }}
                                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 -mx-1.5 transition-colors duration-150 hover:bg-[#EEF1F5] hover:text-[#2563EB] ${
                                    commentCount > 0 ? "text-[#52525B]" : "text-[#C4C4CC]"
                                  }`}
                                  title={commentCount > 0 ? "Open comments" : "No comments yet"}
                                  aria-label={`${commentCount} ${commentCount === 1 ? "comment" : "comments"} on ${t.ticketKey}`}
                                >
                                  <MessageSquare size={13} /> {commentCount}
                                </button>
                                {totalMins > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[#52525B]" title="Time logged">
                                    <Timer size={13} /> {formatMinutes(totalMins)}
                                  </span>
                                )}
                              </span>
                            </td>
                          </motion.tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* =========================== REPORTS =========================== */}
          {activeTab === "reports" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <AdminReportsView
                boards={data.boards}
                tickets={activeTickets}
                today={today}
                onSelectTicket={(t) => setSelectedTicketKey(`${t.boardId}:${t.id}`)}
                onJumpToIssues={(opts) => {
                  setFilterBoard(opts?.boardId || "all");
                  setFilterStatus(opts?.status || "all");
                  setFilterAssignee(opts?.assignee || "all");
                  setOnlyOverdue(Boolean(opts?.onlyOverdue));
                  selectTab("tasks");
                }}
              />
            </motion.div>
          )}

          {/* =========================== TEAMS =========================== */}
          {activeTab === "teams" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <AdminTeamView
                users={data.users}
                boards={data.boards}
                archivedBoards={(data.archivedBoards || []).map((b) => ({ boardId: b.boardId, clientName: b.clientName }))}
                currentUserId={data.user.id}
                onUsersUpdated={loadOverview}
              />
            </motion.div>
          )}
        </main>

        {/* ============================ THIRD PANE (SLIDE-OVER DRAWER) ============================ */}
        <AnimatePresence>
          {dashboardPane !== null && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setDashboardPane(null)}
                className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]"
              />
              <motion.aside
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 40 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                aria-label="Dashboard details"
                className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
              >
                {(() => {
                  const paneMeta = {
                    total: {
                      title: "Total issues",
                      count: totalTasks,
                      color: "#2563EB",
                      soft: "#EFF6FF",
                      icon: <Layers size={15} />,
                      openLabel: "Open all issues",
                      onOpenFull: () => {
                        setFilterBoard("all");
                        setFilterStatus("all");
                        setFilterAssignee("all");
                        setOnlyOverdue(false);
                        selectTab("tasks");
                      },
                    },
                    completed: {
                      title: "Completed issues",
                      count: completedTasks,
                      color: "#16A34A",
                      soft: "#F0FDF4",
                      icon: <CheckCircle2 size={15} />,
                      openLabel: "Open completed",
                      onOpenFull: () => {
                        setFilterBoard("all");
                        setFilterAssignee("all");
                        setOnlyOverdue(false);
                        setFilterStatus(allStatuses.find((s) => isDoneList(s)) || "Done");
                        selectTab("tasks");
                      },
                    },
                    overdue: {
                      title: "Overdue issues",
                      count: overdueTasks,
                      color: "#DC2626",
                      soft: "#FEF2F2",
                      icon: <AlarmClock size={15} />,
                      openLabel: "Open overdue",
                      onOpenFull: () => {
                        setFilterBoard("all");
                        setFilterStatus("all");
                        setFilterAssignee("all");
                        setOnlyOverdue(true);
                        selectTab("tasks");
                      },
                    },
                    new: {
                      title: "New client requests",
                      count: attentionCounts.new,
                      color: "#7C3AED",
                      soft: "#F5F3FF",
                      icon: <Inbox size={15} />,
                      openLabel: "Show in Needs your attention",
                      onOpenFull: () => jumpToDashSection("dash-attention", "new"),
                    },
                    today: {
                      title: "Due today",
                      count: dueTodayTickets.length,
                      color: "#D97706",
                      soft: "#FFFBEB",
                      icon: <CalendarClock size={15} />,
                      openLabel: "Show in Due soon",
                      onOpenFull: () => jumpToDashSection("dash-due"),
                    },
                    unassigned: {
                      title: "High priority, unassigned",
                      count: attentionCounts.unassigned,
                      color: "#2563EB",
                      soft: "#EFF6FF",
                      icon: <UserPlus size={15} />,
                      openLabel: "Show in Needs your attention",
                      onOpenFull: () => jumpToDashSection("dash-attention", "unassigned"),
                    },
                    projects: {
                      title: "Client projects",
                      count: totalProjects,
                      color: "#7C3AED",
                      soft: "#F5F3FF",
                      icon: <Building2 size={15} />,
                      openLabel: "Open all boards",
                      onOpenFull: () => selectTab("projects"),
                    },
                  }[dashboardPane];

                  const selectedPaneProject =
                    dashboardPane === "projects" && paneProjectId
                      ? data.boards.find((b) => b.boardId === paneProjectId) || null
                      : null;

                  const pq = paneSearch.trim().toLowerCase();
                  const paneTickets =
                    dashboardPane === "projects"
                      ? selectedPaneProject
                        ? activeTickets
                            .filter((t) => {
                              if (t.boardId !== selectedPaneProject.boardId) return false;
                              const f = paneProjectFilter;
                              if (f === "done" && !isDoneList(t.list)) return false;
                              if (f === "open" && isDoneList(t.list)) return false;
                              if (
                                f === "overdue" &&
                                !(t.dueDate && t.dueDate < today && !isDoneList(t.list))
                              ) {
                                return false;
                              }
                              if (f?.startsWith("list:") && t.list !== f.slice(5)) return false;
                              if (!pq) return true;
                              return `${t.ticketKey} ${t.title} ${t.list} ${t.assignee?.name || ""}`
                                .toLowerCase()
                                .includes(pq);
                            })
                            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                        : []
                      : activeTickets
                          .filter((t) => {
                            if (dashboardPane === "completed" && !isDoneList(t.list)) return false;
                            if (dashboardPane === "new" && !newRequestKeys.has(`${t.boardId}:${t.id}`)) return false;
                            if (
                              dashboardPane === "unassigned" &&
                              !unassignedPriorityKeys.has(`${t.boardId}:${t.id}`)
                            ) {
                              return false;
                            }
                            if (dashboardPane === "today" && !(t.dueDate === today && !isDoneList(t.list))) {
                              return false;
                            }
                            if (
                              dashboardPane === "overdue" &&
                              !(t.dueDate && t.dueDate < today && !isDoneList(t.list))
                            ) {
                              return false;
                            }
                            if (!pq) return true;
                            return `${t.ticketKey} ${t.title} ${t.clientName} ${t.list} ${t.assignee?.name || ""}`
                              .toLowerCase()
                              .includes(pq);
                          })
                          .sort((a, b) => {
                            if (dashboardPane === "overdue") {
                              return (a.dueDate || "").localeCompare(b.dueDate || "");
                            }
                            return b.updatedAt.localeCompare(a.updatedAt);
                          });

                  const paneBoards =
                    dashboardPane === "projects" && !selectedPaneProject
                      ? data.boards.filter((b) =>
                          !pq ? true : `${b.clientName} ${b.boardId}`.toLowerCase().includes(pq)
                        )
                      : [];

                  if (selectedPaneProject) {
                    const projPct = Math.round(
                      (selectedPaneProject.completedCards / (selectedPaneProject.totalCards || 1)) * 100
                    );
                    const openCount = Math.max(
                      0,
                      selectedPaneProject.totalCards - selectedPaneProject.completedCards
                    );
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPaneProjectId(null);
                                setPaneSearch("");
                              }}
                              aria-label="Back to projects"
                              className="cursor-pointer rounded-lg p-1.5 text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                            >
                              <ArrowLeft size={16} />
                            </button>
                            <div className="min-w-0">
                              <h2 className="truncate text-sm font-semibold text-[#09090B]">
                                {selectedPaneProject.clientName}
                              </h2>
                              <p className="truncate font-mono text-[11px] text-[#71717A]">
                                {selectedPaneProject.boardId}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDashboardPane(null);
                              setPaneProjectId(null);
                            }}
                            aria-label="Close detail pane"
                            className="cursor-pointer rounded-lg p-1.5 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <div className="border-b border-[#F4F4F5] bg-[#FAFAFA] px-4 py-3">
                          <div className="grid grid-cols-3 gap-2 text-center">
                            {(
                              [
                                {
                                  key: "done",
                                  label: "Progress",
                                  value: `${projPct}%`,
                                  color: "#16A34A",
                                  soft: "#F0FDF4",
                                  valueColor: "#16A34A",
                                  title: "Show completed issues",
                                },
                                {
                                  key: "open",
                                  label: "Open",
                                  value: openCount,
                                  color: "#2563EB",
                                  soft: "#EFF6FF",
                                  valueColor: "#09090B",
                                  title: "Show open issues",
                                },
                                {
                                  key: "overdue",
                                  label: "Overdue",
                                  value: selectedPaneProject.overdueCards,
                                  color: "#DC2626",
                                  soft: "#FEF2F2",
                                  valueColor:
                                    selectedPaneProject.overdueCards > 0 ? "#DC2626" : "#09090B",
                                  title: "Show overdue issues",
                                },
                              ] as const
                            ).map((stat) => {
                              const active = paneProjectFilter === stat.key;
                              return (
                                <button
                                  key={stat.key}
                                  type="button"
                                  title={stat.title}
                                  aria-pressed={active}
                                  onClick={() => setPaneProjectFilter(active ? null : stat.key)}
                                  style={
                                    {
                                      "--accent": stat.color,
                                      "--accent-soft": stat.soft,
                                    } as CSSProperties
                                  }
                                  className={`cursor-pointer rounded-lg border px-2 py-2 transition hover:-translate-y-px hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:shadow-sm ${
                                    active
                                      ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                                      : "border-[#E4E4E7] bg-white"
                                  }`}
                                >
                                  <p
                                    className="text-[10px] font-medium uppercase tracking-wider"
                                    style={{ color: active ? stat.color : "#71717A" }}
                                  >
                                    {stat.label}
                                  </p>
                                  <p
                                    className="mt-0.5 text-sm font-semibold tabular-nums"
                                    style={{ color: stat.valueColor }}
                                  >
                                    {stat.value}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {selectedPaneProject.lists.map((l) => {
                              const theme = listTheme(l);
                              const count = selectedPaneProject.statusCounts[l] || 0;
                              const key = `list:${l}`;
                              const active = paneProjectFilter === key;
                              return (
                                <button
                                  key={l}
                                  type="button"
                                  aria-pressed={active}
                                  title={`Show ${l} issues`}
                                  onClick={() => setPaneProjectFilter(active ? null : key)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-inset transition hover:ring-1 hover:brightness-95"
                                  style={
                                    {
                                      background: active ? theme.text : theme.soft,
                                      color: active ? "#FFFFFF" : theme.text,
                                      "--tw-ring-color": theme.text,
                                    } as CSSProperties
                                  }
                                >
                                  {l}
                                  <span className="tabular-nums opacity-75">{count}</span>
                                </button>
                              );
                            })}
                            {paneProjectFilter && (
                              <button
                                type="button"
                                onClick={() => setPaneProjectFilter(null)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                              >
                                <X size={10} /> Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="border-b border-[#F4F4F5] px-4 py-2.5">
                          <label className="relative flex items-center">
                            <Search size={13} className="pointer-events-none absolute left-2.5 text-[#71717A]" />
                            <input
                              type="search"
                              value={paneSearch}
                              onChange={(e) => setPaneSearch(e.target.value)}
                              placeholder="Filter project issues…"
                              className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
                            />
                          </label>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
                          {paneTickets.length === 0 ? (
                            <p className="py-8 text-center text-xs text-[#71717A]">
                              No issues in this project.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {paneTickets.map((t) => {
                                const theme = listTheme(t.list);
                                const isOverdue = Boolean(
                                  t.dueDate && t.dueDate < today && !isDoneList(t.list)
                                );
                                return (
                                  <button
                                    key={`${t.boardId}:${t.id}`}
                                    type="button"
                                    onClick={() => setSelectedTicketKey(`${t.boardId}:${t.id}`)}
                                    style={
                                      {
                                        "--accent": theme.text,
                                        "--accent-soft": theme.soft,
                                      } as CSSProperties
                                    }
                                    className="group w-full cursor-pointer rounded-xl border border-[#E4E4E7] bg-white p-3 text-left transition hover:-translate-y-px hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:shadow-sm"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono text-[11px] font-semibold text-[#71717A] transition group-hover:text-[var(--accent)]">
                                        {t.ticketKey}
                                      </span>
                                      <span
                                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                        style={{ background: theme.soft, color: theme.text }}
                                      >
                                        {t.list}
                                      </span>
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-[13px] font-medium text-[#09090B]">
                                      {t.title}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#71717A]">
                                      <span className="flex items-center gap-1.5 truncate">
                                        <PriorityIcon priority={t.priority} />
                                        {t.assignee ? (
                                          <span className="truncate">{t.assignee.name}</span>
                                        ) : (
                                          <span>Unassigned</span>
                                        )}
                                      </span>
                                      {t.dueDate && (
                                        <span
                                          className={`shrink-0 font-medium ${
                                            isOverdue ? "text-[#DC2626]" : "text-[#71717A]"
                                          }`}
                                        >
                                          {dueRelative(t.dueDate, today)}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="border-t border-[#E4E4E7] px-4 py-2.5">
                          <Link
                            href={boardHref(selectedPaneProject.boardId)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#27272A]"
                          >
                            Open full board <ArrowRight size={13} />
                          </Link>
                        </div>
                      </>
                    );
                  }

                  return (
                    <>
                      <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                            style={{ background: paneMeta.soft, color: paneMeta.color }}
                          >
                            {paneMeta.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h2 className="truncate text-sm font-semibold text-[#09090B]">
                                {paneMeta.title}
                              </h2>
                              <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold text-[#52525B] tabular-nums">
                                {paneMeta.count}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDashboardPane(null)}
                          aria-label="Close detail pane"
                          className="cursor-pointer rounded-lg p-1.5 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <div className="border-b border-[#F4F4F5] px-4 py-2.5">
                        <label className="relative flex items-center">
                          <Search size={13} className="pointer-events-none absolute left-2.5 text-[#71717A]" />
                          <input
                            type="search"
                            value={paneSearch}
                            onChange={(e) => setPaneSearch(e.target.value)}
                            placeholder={
                              dashboardPane === "projects" ? "Filter projects…" : "Filter issues…"
                            }
                            className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
                          />
                        </label>
                      </div>

                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
                        {dashboardPane === "projects" ? (
                          paneBoards.length === 0 ? (
                            <p className="py-8 text-center text-xs text-[#71717A]">No matching projects.</p>
                          ) : (
                            <div className="space-y-2">
                              {paneBoards.map((b) => {
                                const pct = Math.round((b.completedCards / (b.totalCards || 1)) * 100);
                                return (
                                  <div
                                    key={b.boardId}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => {
                                      setPaneSearch("");
                                      setPaneProjectId(b.boardId);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        setPaneSearch("");
                                        setPaneProjectId(b.boardId);
                                      }
                                    }}
                                    className="cursor-pointer rounded-xl border border-[#E4E4E7] bg-white p-3 transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="truncate text-[13px] font-semibold text-[#09090B]">
                                          {b.clientName}
                                        </p>
                                        <p className="truncate font-mono text-[11px] text-[#71717A]">
                                          {b.boardId}
                                        </p>
                                      </div>
                                      <Link
                                        href={boardHref(b.boardId)}
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-1 text-[11px] font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
                                      >
                                        Open <ArrowRight size={11} />
                                      </Link>
                                    </div>
                                    <div className="mt-2.5 flex items-center gap-2">
                                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                                        <div
                                          className="h-full rounded-full bg-[#16A34A]"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                      <span className="text-[11px] font-semibold text-[#52525B] tabular-nums">
                                        {pct}%
                                      </span>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-[11px] text-[#71717A]">
                                      <span>
                                        {b.completedCards} of {b.totalCards} done
                                      </span>
                                      {b.overdueCards > 0 && (
                                        <span className="font-medium text-[#DC2626]">
                                          {b.overdueCards} overdue
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        ) : paneTickets.length === 0 ? (
                          <p className="py-8 text-center text-xs text-[#71717A]">No matching issues.</p>
                        ) : (
                          <div className="space-y-2">
                            {paneTickets.map((t) => {
                              const theme = listTheme(t.list);
                              const isOverdue = Boolean(t.dueDate && t.dueDate < today && !isDoneList(t.list));
                              return (
                                <button
                                  key={`${t.boardId}::${t.id}`}
                                  type="button"
                                  onClick={() => setSelectedTicketKey(`${t.boardId}:${t.id}`)}
                                  className="w-full cursor-pointer rounded-xl border border-[#E4E4E7] bg-white p-3 text-left transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[#71717A]">
                                      {t.ticketKey} · {t.clientName}
                                    </span>
                                    <span
                                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                      style={{ background: theme.soft, color: theme.text }}
                                    >
                                      {t.list}
                                    </span>
                                  </div>
                                  <p className="mt-1 line-clamp-2 text-[13px] font-medium text-[#09090B]">
                                    {t.title}
                                  </p>
                                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#71717A]">
                                    <span className="flex items-center gap-1.5 truncate">
                                      <PriorityIcon priority={t.priority} />
                                      {t.assignee ? (
                                        <span className="truncate">{t.assignee.name}</span>
                                      ) : (
                                        <span>Unassigned</span>
                                      )}
                                    </span>
                                    {t.dueDate && (
                                      <span
                                        className={`shrink-0 font-medium ${
                                          isOverdue ? "text-[#DC2626]" : "text-[#71717A]"
                                        }`}
                                      >
                                        {dueRelative(t.dueDate, today)}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-[#E4E4E7] px-4 py-2.5">
                        <button
                          type="button"
                          onClick={paneMeta.onOpenFull}
                          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#27272A]"
                        >
                          {paneMeta.openLabel} <ArrowRight size={13} />
                        </button>
                      </div>
                    </>
                  );
                })()}
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selectedTicket && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => {
                setSelectedTicketKey(null);
                setHighlightCommentId(null);
              }}
              className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[1px]"
            />
            <motion.aside
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={
                selectedTicket.ticketKey
                  ? `${selectedTicket.ticketKey}: ${selectedTicket.title}`
                  : selectedTicket.title
              }
              initial={{ opacity: 0, x: 48 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 48 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-3xl flex-col overflow-y-auto overscroll-contain border-l border-[#E4E4E7] bg-white p-5 shadow-2xl sm:p-6"
            >
              <CardDetailPanel
                key={`${selectedTicket.boardId}:${selectedTicket.id}`}
                card={selectedTicket}
                boardId={selectedTicket.boardId}
                clientName={selectedTicket.clientName}
                ticketKey={selectedTicket.ticketKey}
                highlightCommentId={highlightCommentId}
                lists={selectedTicket.boardLists}
                assignableUsers={data.users.filter(
                  (u) =>
                    u.active !== false &&
                    (u.role === "admin" ||
                      u.boardId === selectedTicket.boardId ||
                      (u.boardIds || []).includes(selectedTicket.boardId))
                )}
                userRole="admin"
                saving={saving}
                onClose={() => {
                  setSelectedTicketKey(null);
                  setHighlightCommentId(null);
                }}
                onMutate={(payload) => mutateTicket(selectedTicket.boardId, payload)}
                moveTargets={data.boards.map((b) => ({ boardId: b.boardId, clientName: b.clientName }))}
                onMoveToBoard={async (toBoardId) => {
                  const moved = await mutateTicket(selectedTicket.boardId, {
                    action: "move_to_board",
                    cardId: selectedTicket.id,
                    toBoardId,
                  });
                  if (moved) {
                    setSelectedTicketKey(null);
                    setHighlightCommentId(null);
                  }
                }}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ============================ CREATE ISSUE POPUP ============================ */}
      <AnimatePresence>
        {createDraft && data && (() => {
          const d = createDraft;
          const board = data.boards.find((b) => b.boardId === d.boardId);
          const boardLists = board?.lists || [];
          const people = usersForBoard(d.boardId);
          const set = (patch: Partial<CreateDraft>) => setCreateDraft((prev) => (prev ? { ...prev, ...patch } : prev));
          return (
            <motion.div
              key="create-issue"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0B1220]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) setCreateDraft(null);
              }}
            >
              <motion.form
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 16, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                onSubmit={submitCreateDraft}
                role="dialog"
                aria-modal="true"
                aria-labelledby="admin-create-issue-title"
                data-lenis-prevent
                className="max-h-[92vh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
              >
                <div className="flex items-center justify-between border-b border-[#EDEDF0] px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    <IconBadge color="#2563EB" soft="#EFF6FF">
                      <Plus size={18} />
                    </IconBadge>
                    <div>
                      <h2 id="admin-create-issue-title" className="text-[15px] font-semibold text-[#18181B]">
                        Create issue
                      </h2>
                      <p className="text-xs text-[#71717A]">Review the details, then create.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateDraft(null)}
                    aria-label="Close"
                    className="cursor-pointer rounded-lg p-2 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#18181B]"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-5 px-6 py-5">
                  <Field label="Summary" required>
                    <input
                      type="text"
                      value={d.title}
                      onChange={(e) => set({ title: e.target.value })}
                      placeholder="What needs to be done?"
                      required
                      autoFocus
                      className={`${createInputClass} text-[15px]`}
                    />
                  </Field>

                  <Field label="Description">
                    <DescriptionEditor value={d.description} onChange={(v) => set({ description: v })} />
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Client board">
                      <select
                        value={d.boardId}
                        onChange={(e) => {
                          const nextLists = data.boards.find((b) => b.boardId === e.target.value)?.lists || [];
                          const stillAllowed = usersForBoard(e.target.value).some((u) => u.id === d.assigneeId);
                          set({
                            boardId: e.target.value,
                            list: nextLists.includes(d.list) ? d.list : nextLists[0] || d.list,
                            assigneeId: stillAllowed ? d.assigneeId : "",
                          });
                        }}
                        className={`${createInputClass} cursor-pointer`}
                      >
                        {data.boards.map((b) => (
                          <option key={b.boardId} value={b.boardId}>
                            {b.clientName}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Status">
                      <select
                        value={d.list}
                        onChange={(e) => set({ list: e.target.value })}
                        className={`${createInputClass} cursor-pointer`}
                      >
                        {boardLists.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field label="Assignee">
                    <select
                      value={d.assigneeId}
                      onChange={(e) => set({ assigneeId: e.target.value })}
                      className={`${createInputClass} cursor-pointer`}
                    >
                      <option value="">Unassigned</option>
                      {groupByRole(people).map((g) => (
                        <optgroup key={g.role} label={g.label}>
                          {g.people.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({roleLabel(u.role)})
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </Field>

                  <Field label="Priority">
                    <div className="grid grid-cols-4 gap-2">
                      {(["Low", "Medium", "High", "Urgent"] as const).map((p) => {
                        const meta = PRIORITY[p];
                        const active = d.priority === p;
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() =>
                              set({
                                priority: p,
                                ...(d.dueTouched ? {} : { dueDate: defaultDueForPriority(p) }),
                              })
                            }
                            aria-pressed={active}
                            className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[13px] font-medium transition"
                            style={
                              active
                                ? { borderColor: meta.color, background: meta.soft, color: meta.color }
                                : { borderColor: "#E4E4E7", color: "#52525B" }
                            }
                          >
                            <meta.Icon size={15} strokeWidth={2.5} style={{ color: meta.color }} />
                            {p}
                          </button>
                        );
                      })}
                    </div>
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Due date">
                      <input
                        type="date"
                        value={d.dueDate}
                        onChange={(e) => set({ dueDate: e.target.value, dueTouched: true })}
                        className={createInputClass}
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {dueQuickPicks().map((pick) => {
                          const active = d.dueDate === pick.value;
                          return (
                            <button
                              key={pick.label}
                              type="button"
                              onClick={() => set({ dueDate: pick.value, dueTouched: true })}
                              className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                                active
                                  ? "border-[#18181B] bg-[#18181B] text-white"
                                  : "border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B] hover:border-[#D4D4D8] hover:text-[#09090B]"
                              }`}
                            >
                              {pick.label}
                            </button>
                          );
                        })}
                        {d.dueDate && (
                          <button
                            type="button"
                            onClick={() => set({ dueDate: "", dueTouched: true })}
                            className="cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#DC2626]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </Field>
                    <Field label="Milestone name">
                      <input
                        type="text"
                        value={d.dueLabel}
                        onChange={(e) => set({ dueLabel: e.target.value })}
                        placeholder="e.g. UAT, Launch"
                        className={createInputClass}
                      />
                    </Field>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] px-4 py-3 transition hover:bg-[#FAFAFA]">
                    <span>
                      <span className="block text-sm font-medium text-[#18181B]">Client can edit</span>
                      <span className="block text-xs text-[#71717A]">Turn off to lock this issue for the client.</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={d.clientEditable}
                      onChange={(e) => set({ clientEditable: e.target.checked })}
                      className="h-5 w-5 cursor-pointer accent-[#18181B]"
                    />
                  </label>
                </div>

                <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-[#EDEDF0] bg-white px-6 py-4">
                  {errorMsg ? (
                    <span className="text-xs text-[#B91C1C]" role="alert">
                      {errorMsg}
                    </span>
                  ) : (
                    <span className="hidden text-xs text-[#71717A] sm:inline">
                      Press <kbd className="rounded border border-[#E4E4E7] px-1 font-medium">Esc</kbd> to cancel
                    </span>
                  )}
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCreateDraft(null)}
                      className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-[#52525B] transition hover:bg-[#F4F4F5]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !d.title.trim()}
                      className="cursor-pointer rounded-lg bg-[#18181B] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {saving ? "Creating…" : "Create issue"}
                    </button>
                  </div>
                </div>
              </motion.form>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {shareTarget && data?.user && (
        <BoardShareModal
          boardId={shareTarget.boardId}
          boardName={shareTarget.clientName}
          currentUserId={data.user.id}
          currentUserRole="admin"
          onClose={() => setShareTarget(null)}
          onMembersChanged={() => void loadOverview()}
        />
      )}

      {showMcpModal && <ClaudeMcpModal onClose={() => setShowMcpModal(false)} />}

      {boardAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          onClick={() => !boardActionBusy && setBoardAction(null)}
        >
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="board-action-title"
            className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  boardAction.kind === "delete" ? "bg-[#FEF2F2] text-[#DC2626]" : "bg-[#F4F4F5] text-[#52525B]"
                }`}
              >
                {boardAction.kind === "delete" ? (
                  <TriangleAlert size={17} />
                ) : boardAction.kind === "rename" ? (
                  <PencilLine size={16} />
                ) : (
                  <Archive size={17} />
                )}
              </span>
              <div className="min-w-0">
                <h2 id="board-action-title" className="text-[15px] font-semibold text-[#18181B]">
                  {boardAction.kind === "delete"
                    ? "Delete board permanently?"
                    : boardAction.kind === "rename"
                    ? "Rename board"
                    : "Archive this board?"}
                </h2>
                <p className="mt-0.5 truncate text-sm text-[#71717A]">{boardAction.clientName}</p>
              </div>
            </div>

            {boardAction.kind === "rename" ? (
              <form
                id="rename-board-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const name = renameText.replace(/\s+/g, " ").trim();
                  if (!name || name === boardAction.clientName || boardActionBusy) return;
                  if (await runBoardAction("rename_board", boardAction.boardId, name)) setBoardAction(null);
                }}
                className="mt-4"
              >
                <label className="block">
                  <span className="mb-1.5 block text-xs text-[#52525B]">Board name</span>
                  <input
                    type="text"
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    maxLength={60}
                    autoFocus
                    required
                    autoComplete="off"
                    className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#18181B] outline-none transition focus:border-[#93C5FD] focus:ring-2 focus:ring-[#DBEAFE]"
                  />
                </label>
                <p className="mt-2 text-xs text-[#A1A1AA]">
                  Everyone on the board sees the new name. Links and issue keys stay the same.
                </p>
              </form>
            ) : boardAction.kind === "archive" ? (
              <ul className="mt-4 space-y-2 rounded-xl bg-[#FAFAFA] px-4 py-3 text-[13px] text-[#52525B]">
                <li>• Clients lose access, and its invite and share links stop working.</li>
                <li>• It leaves the sidebar, dashboard, issue lists and reports.</li>
                <li>
                  •{" "}
                  {boardAction.totalCards === 0
                    ? "Everything on it is kept, read-only."
                    : `Its ${boardAction.totalCards} open ${boardAction.totalCards === 1 ? "issue is" : "issues are"} kept, with all comments and history, read-only.`}
                </li>
                <li>• You can restore it any time from <span className="font-medium text-[#18181B]">Archived boards</span>. Invite links stay revoked.</li>
              </ul>
            ) : (
              <>
                <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]">
                  This deletes <strong className="font-semibold">{boardAction.totalCards}</strong>{" "}
                  {boardAction.totalCards === 1 ? "issue" : "issues"} and{" "}
                  <strong className="font-semibold">{boardAction.totalComments}</strong>{" "}
                  {boardAction.totalComments === 1 ? "comment" : "comments"}, with all history and time logs, its
                  invites and notifications, and everyone&apos;s access. <strong className="font-semibold">This can&apos;t be undone.</strong>
                </div>
                <label className="mt-4 block">
                  <span className="mb-1.5 block text-xs text-[#52525B]">
                    Type <span className="font-semibold text-[#18181B]">{boardAction.clientName}</span> to confirm
                  </span>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#18181B] outline-none transition focus:border-[#FCA5A5] focus:ring-2 focus:ring-[#FEE2E2]"
                  />
                </label>
              </>
            )}

            {boardActionError && <p className="mt-3 text-xs text-[#DC2626]">{boardActionError}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={boardActionBusy}
                onClick={() => setBoardAction(null)}
                className="h-9 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#52525B] hover:bg-[#FAFAFA] disabled:opacity-50"
              >
                Cancel
              </button>
              {boardAction.kind === "rename" ? (
                <button
                  type="submit"
                  form="rename-board-form"
                  disabled={
                    boardActionBusy ||
                    !renameText.trim() ||
                    renameText.replace(/\s+/g, " ").trim() === boardAction.clientName
                  }
                  className="h-9 cursor-pointer rounded-lg bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {boardActionBusy ? "Saving…" : "Save name"}
                </button>
              ) : boardAction.kind === "archive" ? (
                <button
                  type="button"
                  disabled={boardActionBusy}
                  autoFocus
                  onClick={async () => {
                    if (await runBoardAction("archive_board", boardAction.boardId)) setBoardAction(null);
                  }}
                  className="h-9 cursor-pointer rounded-lg bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-50"
                >
                  {boardActionBusy ? "Archiving…" : "Archive board"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={boardActionBusy || deleteConfirmText.trim() !== boardAction.clientName.trim()}
                  onClick={async () => {
                    if (await runBoardAction("delete_board", boardAction.boardId, deleteConfirmText.trim()))
                      setBoardAction(null);
                  }}
                  className="h-9 cursor-pointer rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {boardActionBusy ? "Deleting…" : "Delete permanently"}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {createBoardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          onClick={() => setCreateBoardOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-sm font-semibold text-[#09090B]">Create new board</h2>
              <button
                type="button"
                onClick={() => setCreateBoardOpen(false)}
                className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5]"
              >
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const name = newBoardName.trim();
                if (!name || creatingBoard) return;
                setCreatingBoard(true);
                try {
                  const res = await fetch("/api/board", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ clientName: name }),
                  });
                  if (res.ok) {
                    setNewBoardName("");
                    setCreateBoardOpen(false);
                    await loadOverview();
                  } else {
                    const err = (await res.json().catch(() => ({}))) as { error?: string };
                    setErrorMsg(err.error || "Could not create board");
                  }
                } finally {
                  setCreatingBoard(false);
                }
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#09090B]">
                  Board name
                </label>
                <input
                  type="text"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder="Board Name"
                  maxLength={60}
                  autoFocus
                  required
                  className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateBoardOpen(false)}
                  className="h-9 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#52525B] hover:bg-[#FAFAFA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingBoard || !newBoardName.trim()}
                  className="h-9 cursor-pointer rounded-lg bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-50"
                >
                  {creatingBoard ? "Creating…" : "Create board"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AnimatePresence>
        {saving && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center"
            role="status"
          >
            <span className="flex items-center gap-2.5 rounded-full bg-[#09090B] px-4 py-2.5 text-sm font-medium text-white shadow-xl">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Saving changes…
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------------------------------------------- */

/** Date and time for the dashboard header. Lives in its own component so the
 *  ticking clock re-renders only itself, not the whole console, and it updates
 *  once a minute: seconds are noise on a work screen. */
function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let interval = 0;
    const tick = () => setNow(new Date());
    const init = window.setTimeout(() => {
      tick();
      // Align to the next minute boundary, then tick every minute.
      interval = window.setTimeout(function next() {
        tick();
        interval = window.setTimeout(next, 60_000 - (Date.now() % 60_000));
      }, 60_000 - (Date.now() % 60_000));
    }, 0);
    return () => {
      window.clearTimeout(init);
      window.clearTimeout(interval);
    };
  }, []);
  if (!now) return null;
  return (
    <p className="text-xs font-medium tabular-nums text-[#71717A]">
      <time dateTime={now.toISOString()}>
        {now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
        <span className="mx-1.5 text-[#D4D4D8]" aria-hidden>
          ·
        </span>
        <span className="text-[#52525B]">
          {now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
        </span>
      </time>
    </p>
  );
}

function ProjectSummary({
  board,
  compact,
  active,
  onOpen,
  onRename,
}: {
  board: BoardSummary;
  compact?: boolean;
  /** When set (full-size cards), the board name is click-to-rename. Returns false to keep the field open. */
  onRename?: (name: string) => Promise<boolean>;
  /** Highlights the card whose detail pane is open. */
  active?: boolean;
  /** When set, clicking a compact card opens its detail pane instead of navigating to the board. */
  onOpen?: () => void;
}) {
  const pct = Math.round((board.completedCards / (board.totalCards || 1)) * 100);
  const total = board.totalCards || 1;
  return (
    // Compact cards are wholly clickable: the board link stretches over the card,
    // so the hover state no longer promises a click only the name answers.
    <div
      className={
        compact
          ? `relative rounded-lg border p-3.5 transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA] ${
              active ? "border-[#18181B] bg-[#FAFAFA] ring-1 ring-[#18181B]" : "border-[#E4E4E7]"
            }`
          : ""
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex shrink-0 items-center justify-center rounded-lg font-bold text-white ${compact ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm"
              }`}
            style={{ background: avatarColor(board.clientName) }}
          >
            {initials(board.clientName)}
          </span>
          <div className="min-w-0">
            {compact && onOpen ? (
              <button
                type="button"
                onClick={onOpen}
                aria-expanded={active}
                className="block max-w-full cursor-pointer truncate text-left text-sm font-bold text-[#09090B] transition after:absolute after:inset-0 after:rounded-lg after:content-[''] hover:text-[#18181B] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#388BFF]"
              >
                {board.clientName}
              </button>
            ) : onRename && !compact ? (
              <InlineBoardName
                name={board.clientName}
                canEdit
                wrap
                onRename={onRename}
                className="max-w-full text-base font-bold text-[#09090B]"
              />
            ) : (
              <Link
                href={boardHref(board.boardId)}
                className={`block truncate font-bold text-[#09090B] transition hover:text-[#18181B] ${compact ? "text-sm after:absolute after:inset-0 after:rounded-lg after:content-['']" : "text-base"
                  }`}
              >
                {board.clientName}
              </Link>
            )}
            <p className="truncate text-xs text-[#71717A]">{board.boardId}</p>
          </div>
        </div>
        {board.overdueCards > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FFECEB] px-2 py-1 text-xs font-bold text-[#AE2E24]">
            <AlarmClock size={13} /> {board.overdueCards} overdue
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="font-medium text-[#52525B]">
          {board.completedCards} of {board.totalCards} done
        </span>
        <span className="font-bold text-[#1F845A]">{pct}%</span>
      </div>
      {/* Stacked status bar */}
      <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
        {board.lists.map((l, i) => {
          const count = board.statusCounts[l] || 0;
          if (!count) return null;
          return (
            <motion.div
              key={l}
              title={`${l}: ${count}`}
              className="h-full"
              style={{ background: listTheme(l).color }}
              initial={{ width: 0 }}
              animate={{ width: `${(count / total) * 100}%` }}
              transition={{ delay: i * 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            />
          );
        })}
      </div>
    </div>
  );
}

function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold text-[#18181B] transition hover:bg-[#F4F4F5]"
    >
      {children}
      <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
    </button>
  );
}

/**
 * "Assign" button for an unassigned issue: opens a small menu with "Assign to me" first,
 * then everyone who can be assigned on that board. Rendered with fixed positioning so the
 * scrollable attention list doesn't clip it.
 */
function AssignMenu({
  ticketKey,
  users,
  currentUserId,
  disabled,
  onAssign,
}: {
  ticketKey: string;
  users: { id: string; name: string; role: "admin" | "member" | "client" }[];
  currentUserId: string | null;
  disabled?: boolean;
  onAssign: (userId: string) => void;
}) {
  const [pos, setPos] = useState<{ top: number; right: number; up: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  const me = currentUserId ? users.find((u) => u.id === currentUserId) : undefined;
  const others = users.filter((u) => u.id !== currentUserId);

  function toggle() {
    if (open) return setPos(null);
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const up = window.innerHeight - r.bottom < 280;
    setPos({ top: up ? r.top - 6 : r.bottom + 6, right: window.innerWidth - r.right, up });
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !btnRef.current?.contains(target)) close();
    };
    // Capture phase + preventDefault so a surrounding panel doesn't also react to this Escape.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
      btnRef.current?.focus();
    };
    const onScroll = (e: Event) => {
      if (!menuRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function pick(id: string) {
    setPos(null);
    onAssign(id);
  }

  const itemClass =
    "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] text-[#27272A] transition-colors duration-150 hover:bg-[#F4F6FA] focus-visible:bg-[#F4F6FA] focus-visible:outline-none";

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Assign ${ticketKey}`}
        title="Assign"
        className={`flex h-8 w-8 cursor-pointer items-center justify-center gap-1 rounded-full border border-dashed bg-white text-xs font-medium transition-colors duration-150 disabled:cursor-wait disabled:opacity-50 sm:h-7 sm:w-auto sm:pr-2 sm:pl-2 ${
          open
            ? "border-solid border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]"
            : "border-[#C4C9D2] text-[#52525B] hover:border-solid hover:border-[#93C5FD] hover:bg-[#F5F8FF] hover:text-[#1D4ED8]"
        }`}
      >
        <UserPlus size={14} className="shrink-0" />
        <span className="hidden sm:inline">Assign</span>
        <ChevronDown
          size={12}
          className={`hidden shrink-0 transition-transform duration-200 sm:inline ${open ? "rotate-180" : ""}`}
        />
      </button>
      {typeof document !== "undefined" &&
        createPortal(
      <AnimatePresence>
        {pos && (
          <motion.div
            ref={menuRef}
            role="menu"
            aria-label={`Assign ${ticketKey}`}
            initial={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="fixed z-[80] w-60 rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)]"
            style={{
              right: pos.right,
              ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
              transformOrigin: pos.up ? "bottom right" : "top right",
            }}
            data-lenis-prevent
          >
            {me && (
              <>
                <button type="button" role="menuitem" onClick={() => pick(me.id)} className={itemClass}>
                  <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                    <UserPlus size={12} />
                  </span>
                  <span className="font-medium text-[#1D4ED8]">Assign to me</span>
                </button>
                {others.length > 0 && <div className="my-1 h-px bg-[#F1F1F4]" />}
              </>
            )}
            {others.length > 0 && (
              <p className="px-2 pt-1 pb-1 text-[11px] font-medium uppercase tracking-[0.06em] text-[#A1A1AA]">
                Assign to
              </p>
            )}
            <div className="max-h-56 overflow-y-auto overscroll-contain">
              {others.map((u) => (
                <button key={u.id} type="button" role="menuitem" onClick={() => pick(u.id)} className={itemClass}>
                  <Avatar name={u.name} size={22} />
                  <span className="min-w-0 flex-1 truncate">{u.name}</span>
                  <span className="shrink-0 text-[11px] text-[#A1A1AA]">{roleLabel(u.role)}</span>
                </button>
              ))}
            </div>
            {!me && others.length === 0 && (
              <p className="px-2 py-2 text-[13px] text-[#71717A]">No one has access to this board yet.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </>
  );
}

function FilterSelect({
  value,
  onChange,
  label,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  children: ReactNode;
}) {
  const active = value !== "all";
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`h-8 cursor-pointer rounded-lg border px-2.5 text-[13px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#93C5FD] ${active
        ? "border-[#BFDBFE] bg-[#EFF6FF] font-medium text-[#1D4ED8]"
        : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
        }`}
    >
      {children}
    </select>
  );
}

function ToggleChip({
  active,
  onClick,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  tone: "red" | "purple";
  children: ReactNode;
}) {
  const on =
    tone === "red"
      ? "border-[#FECACA] bg-[#FEF2F2] font-medium text-[#B91C1C]"
      : "border-[#DDD6FE] bg-[#F5F3FF] font-medium text-[#6D28D9]";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors duration-150 ${active ? on : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
        }`}
    >
      {children}
    </button>
  );
}

function PanelHeader({
  icon,
  color,
  soft,
  title,
  count,
  action,
}: {
  icon: ReactNode;
  color: string;
  soft: string;
  title: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#E4E4E7] pb-3">
      <div className="flex items-center gap-2">
        <IconBadge color={color} soft={soft}>
          {icon}
        </IconBadge>
        <h2 className="text-sm font-semibold text-[#09090B]">{title}</h2>
        {count !== undefined && count > 0 && (
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: soft, color }}>
            {count}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}

const REASON_META: Record<AttentionReason, { color: string; soft: string }> = {
  new: { color: "#3F3F46", soft: "#F4F4F5" },
  unassigned: { color: "#3F3F46", soft: "#F4F4F5" },
  overdue: { color: "#DC2626", soft: "#FEF2F2" },
};

function ReasonChip({ reason, item }: { reason: AttentionReason; item: AttentionItem }) {
  const meta = REASON_META[reason];
  const label =
    reason === "new"
      ? "New from client"
      : reason === "unassigned"
        ? `${item.ticket.priority} · unassigned`
        : `${item.overdueDays}d overdue`;
  const Icon =
    reason === "new" ? Inbox : reason === "unassigned" ? UserIcon : AlarmClock;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium"
      style={{ background: meta.soft, color: meta.color }}
    >
      <Icon size={12} strokeWidth={2.5} />
      {label}
    </span>
  );
}
