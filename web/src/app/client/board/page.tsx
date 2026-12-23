"use client";

import { ROLE_LABEL, groupByRole, isStaff, roleLabel as roleLabelOf } from "@/lib/roles";
import {
  Activity,
  AlarmClock,
  Archive,
  ArrowRight,
  ArrowRightLeft,
  ChartColumn,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  GripVertical,
  History,
  Inbox,
  Layers,
  LayoutDashboard,
  ListTodo,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Shield,
  SquareKanban,
  Trash2,
  TrendingUp,
  UserPlus,
  UserX,
  User as UserIcon,
  X,
} from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CSSProperties,
  DragEvent,
  FormEvent,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { CardDetailPanel } from "@/components/client/card-detail-modal";
import { QuickMoveDock } from "@/components/client/quick-move-dock";
import {
  Avatar,
  BoardCardTile,
  BoardSkeleton,
  BrandMark,
  DueChip,
  EmptyState,
  Field,
  IconBadge,
  MiniStat,
  PRIORITY,
  Panel,
  PriorityIcon,
  ProgressRing,
  SPRING,
  SidebarHeading,
  StatCard,
  UI,
  avatarColor,
  defaultDueForPriority,
  dueQuickPicks,
  formatMinutes,
  initials,
  listTheme,
  localYmd,
} from "@/components/client/board-ui";
import { NotificationsMenu } from "@/components/client/notifications-menu";
import { TeamDashboard } from "@/components/client/team-dashboard";
import { TeamReportsView } from "@/components/client/team-reports-view";
import { BoardShareModal } from "@/components/client/board-share-modal";
import { ClaudeMcpModal } from "@/components/client/claude-mcp-modal";
import { OpenInClaudeMenu } from "@/components/client/open-in-claude-menu";
import { ResizableSidebar } from "@/components/client/resizable-sidebar";
import { InlineBoardName } from "@/components/client/inline-board-name";
import { usePortalTitle } from "@/lib/use-portal-title";
import { DescriptionEditor } from "@/components/client/description-editor";
import { loginHrefForCurrentPage } from "@/lib/client-links";
import { buildBoardClaudePrompt } from "@/lib/claude-prompt";
import { AdminNav, DocsNavLink, DocsSpacesNav, boardHref } from "@/components/client/admin-nav";
import type { AssignableUser, BoardCard } from "@/lib/client-storage";

const DEFAULT_LISTS = ["To do", "In progress", "In review", "Done"] as const;

interface BoardResponse {
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin" | "member" | "client";
    boardId: string | null;
  };
  availableBoards: { boardId: string; clientName: string; totalCards?: number }[];
  allBoards?: { boardId: string; clientName: string; lists: string[]; cards: BoardCard[] }[];
  assignableUsers: AssignableUser[];
  board: {
    boardId: string;
    clientName: string;
    updatedAt: string;
    lists: string[];
    cards: BoardCard[];
  } | null;
}

type BoardView = "dashboard" | "kanban" | "issues" | "summary";

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}
type QuickFilter = "all" | "mine" | "unassigned" | "overdue";
type ActivityTab = "all" | "comments" | "history" | "worklog";

function formatTime(iso?: string) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const inputClass =
  "w-full rounded-lg border-2 border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-sm text-[#09090B] outline-none transition placeholder:text-[#A1A1AA] hover:bg-[#F4F4F5] focus:border-[#388BFF] focus:bg-white";

export default function ClientBoardPage() {
  const router = useRouter();
  const [data, setData] = useState<BoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const [view, setView] = useState<BoardView>("dashboard");
  // Clients with several boards see all of them together on the Board view unless they pick one.
  const [boardScope, setBoardScope] = useState<"all" | "board">("all");
  const [nowDate, setNowDate] = useState<Date | null>(null);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [mobileList, setMobileList] = useState<string>("To do");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  // Touch screens can't drag cards: the card's "Move" button opens this sheet instead.
  const [moveSheetCardId, setMoveSheetCardId] = useState<string | null>(null);
  const [mobileActivityOpen, setMobileActivityOpen] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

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
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data?.user?.role) return;
    const prefix =
      data.user.role === "admin"
        ? "Admin Dashboard"
        : data.user.role === "member"
          ? "Team Dashboard"
          : "Client Dashboard";
    document.title = `${prefix} — SoftSolutionsAI`;
  }, [data?.user?.role]);

  const [boardActivityTab, setBoardActivityTab] = useState<ActivityTab>("all");
  const [boardActivityNewest, setBoardActivityNewest] = useState(true);

  const [addingInList, setAddingInList] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createList, setCreateList] = useState("To do");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newDueTouched, setNewDueTouched] = useState(false);
  const [newDueLabel, setNewDueLabel] = useState("");
  const [newPriority, setNewPriority] = useState<"Low" | "Medium" | "High" | "Urgent">("Medium");
  const [newAssigneeId, setNewAssigneeId] = useState("");
  const [newClientEditable, setNewClientEditable] = useState(true);

  const [addingCustomList, setAddingCustomList] = useState(false);
  const [customListName, setCustomListName] = useState("");
  const [renamingList, setRenamingList] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [highlightCommentId, setHighlightCommentId] = useState<string | null>(null);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);

  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");
  const [boardCreateBusy, setBoardCreateBusy] = useState(false);
  const urlReadyRef = useRef(false);
  const lastPushRef = useRef(0);

  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dragSourceList, setDragSourceList] = useState<string | null>(null);
  const [dropTargetList, setDropTargetList] = useState<string | null>(null);
  // Where a dragged issue would land: a slot index in a column (0 = top).
  const [dragSlot, setDragSlot] = useState<{ list: string; index: number } | null>(null);
  const [clientPane, setClientPane] = useState<
    | "total"
    | "in_progress"
    | "completed"
    | "overdue"
    | `status:${string}`
    | `board:${string}`
    | `priority:${"Urgent" | "High" | "Medium" | "Low"}`
    | null
  >(null);
  const [paneSearch, setPaneSearch] = useState("");
  const [loadError, setLoadError] = useState<{ status: number; message: string } | null>(null);

  const loadBoard = useCallback(
    async (boardId?: string) => {
      const query = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
      const res = await fetch(`/api/board${query}`, { credentials: "same-origin" });
      if (res.status === 401) {
        router.replace(loginHrefForCurrentPage());
        return;
      }
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 404) {
          const authRes = await fetch("/api/login", { credentials: "same-origin" });
          const authJson = (await authRes.json().catch(() => ({}))) as {
            authenticated?: boolean;
            user?: { role?: string };
          };
          if (authJson.authenticated && authJson.user?.role === "admin") {
            router.replace(`/client/admin${window.location.search}`);
            return;
          }
        }
        setLoadError({
          status: res.status,
          message: errJson.error || "We couldn't load this board.",
        });
        setLoading(false);
        return;
      }
      const json = (await res.json()) as BoardResponse;
      if (!json.board) {
        setView("dashboard");
      }
      setLoadError(null);
      setData(json);
      setLoading(false);
      return json;
    },
    [router]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialBoard = params.get("boardId") || undefined;
    const initialView = params.get("view") as BoardView | null;
    const initialCard = params.get("cardId");
    const initialComment = params.get("commentId");
    const initialCreate = params.get("create") === "1";
    const initialScope = params.get("scope");
    if (initialCreate) {
      // One-shot: don't reopen the form on refresh.
      params.delete("create");
      window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
    }
    void (async () => {
      if (initialScope === "board") setBoardScope("board");
      if (initialView && ["dashboard", "kanban", "issues", "summary"].includes(initialView)) {
        setView(initialView);
      } else if (initialBoard) {
        setView("kanban");
      }
      const loaded = await loadBoard(initialBoard);
      if (initialCreate && loaded?.board) {
        setCreateList(loaded.board.lists[0] || "To do");
        setShowCreateModal(true);
      }
      if (initialCard) {
        setSelectedCardId(initialCard);
        setActiveIssueId(initialCard);
      }
      if (initialComment) {
        setHighlightCommentId(initialComment);
      }
      urlReadyRef.current = true;
    })();
  }, [loadBoard]);

  useEffect(() => {
    if (!urlReadyRef.current || !data?.board?.boardId) return;
    const params = new URLSearchParams(window.location.search);
    params.set("boardId", data.board.boardId);
    params.set("view", view);
    if (boardScope === "board") params.set("scope", "board");
    else params.delete("scope");
    if (selectedCardId) params.set("cardId", selectedCardId);
    else params.delete("cardId");
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const isClient = data.user.role !== "admin";

    // Clients: put a "floor" entry under the first page. Back from the first page lands on it,
    // and the popstate handler below turns that into "stay on the Dashboard" instead of
    // leaving the portal for the sign-in page. Skipped when already set up (refresh, Strict Mode).
    const st = window.history.state as { portal?: string } | null;
    if (isClient && !st?.portal) {
      window.history.replaceState({ ...(st || {}), portal: "floor" }, "", currentUrl);
      window.history.pushState({ portal: "entry" }, "", nextUrl);
      lastPushRef.current = Date.now();
      return;
    }
    if (nextUrl === currentUrl) return;
    // Each page change inside the portal is its own Back step. Changes within a moment of the
    // last one (e.g. a board loading, then its issue opening) are folded into that step.
    if (Date.now() - lastPushRef.current < 400) {
      window.history.replaceState(window.history.state, "", nextUrl);
    } else {
      window.history.pushState({ portal: "entry" }, "", nextUrl);
    }
    lastPushRef.current = Date.now();
  }, [data?.board?.boardId, data?.user.role, view, selectedCardId, boardScope]);

  // Browser Back/Forward: show the page the URL now names.
  const currentBoardIdRef = useRef<string | null>(null);
  useEffect(() => {
    currentBoardIdRef.current = data?.board?.boardId || null;
  }, [data?.board?.boardId]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const params = new URLSearchParams(window.location.search);
      const state = e.state as { portal?: string } | null;
      if (state?.portal === "floor") {
        // Reached the bottom of the portal's history: stay, on the Dashboard.
        params.set("view", "dashboard");
        params.delete("cardId");
        params.delete("commentId");
        window.history.pushState({ portal: "entry" }, "", `${window.location.pathname}?${params.toString()}`);
        lastPushRef.current = Date.now();
        setView("dashboard");
        setSelectedCardId(null);
        setHighlightCommentId(null);
        return;
      }
      lastPushRef.current = Date.now(); // the URL is already right: don't push for the state below
      const nextView = params.get("view") as BoardView | null;
      if (nextView && ["dashboard", "kanban", "issues", "summary"].includes(nextView)) setView(nextView);
      setBoardScope(params.get("scope") === "board" ? "board" : "all");
      const cardId = params.get("cardId");
      setSelectedCardId(cardId);
      if (cardId) setActiveIssueId(cardId);
      setHighlightCommentId(params.get("commentId"));
      const boardId = params.get("boardId");
      if (boardId && boardId !== currentBoardIdRef.current) void loadBoard(boardId);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [loadBoard]);


  useEffect(() => {
    if (!boardMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      // The menu is rendered in both the desktop sidebar and the mobile drawer.
      if (!(e.target as Element | null)?.closest?.("[data-board-menu]")) {
        setBoardMenuOpen(false);
        setCreatingBoard(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBoardMenuOpen(false);
        setCreatingBoard(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [boardMenuOpen]);

  useEffect(() => {
    const update = () => setNowDate(new Date());
    const init = window.setTimeout(update, 0);
    const t = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(t);
    };
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/login", { credentials: "same-origin" });
        const json = (await res.json()) as { authenticated?: boolean };
        if (!json?.authenticated) {
          router.replace(loginHrefForCurrentPage());
        }
      } catch {
        // ignore transient network errors
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkSession();
    };
    const interval = window.setInterval(checkSession, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);

  // Keyboard shortcuts: "/" focuses search, "c" opens Create, Esc closes Create.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (e.key === "Escape") {
        setShowCreateModal(false);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        setShowCreateModal(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** The board a card lives on, from the client's full board list (null for admins / unknown cards). */
  function ownerBoard(cardId: string | null | undefined) {
    if (!cardId || !data?.allBoards) return null;
    return data.allBoards.find((b) => b.cards.some((c) => c.id === cardId)) || null;
  }

  /** Opens a card. In the combined view its board may not be loaded yet: load it first so the
   *  issue panel gets that board's lists and people. The view stays combined. */
  function openCard(cardId: string) {
    const owner = ownerBoard(cardId);
    if (owner && data?.board && owner.boardId !== data.board.boardId) {
      void loadBoard(owner.boardId).then(() => setSelectedCardId(cardId));
      return;
    }
    setSelectedCardId(cardId);
  }

  /** In the combined view a card can only move to a list its own board has. */
  function canMoveTo(cardId: string, listName: string) {
    const owner = ownerBoard(cardId);
    if (!owner) return true;
    const ownerLists: string[] = owner.lists.length ? owner.lists : [...DEFAULT_LISTS];
    if (ownerLists.includes(listName)) return true;
    setErrorMsg(`"${owner.clientName}" doesn't have a "${listName}" list.`);
    return false;
  }

  async function mutateCard(payload: Record<string, unknown>) {
    if (!data?.board) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          // A card from another board (combined view) is saved on its own board.
          boardId: ownerBoard(payload.cardId as string | undefined)?.boardId || data.board.boardId,
          ...payload,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(errJson.error || "Could not save change");
        return;
      }
      await loadBoard(data.board.boardId);
    } finally {
      setSaving(false);
    }
  }

  /** Moves an issue to another board, then closes it here (it no longer belongs to this board). */
  async function moveCardToBoard(cardId: string, toBoardId: string) {
    if (!data?.board) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          action: "move_to_board",
          boardId: ownerBoard(cardId)?.boardId || data.board.boardId,
          cardId,
          toBoardId,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(errJson.error || "Could not move the issue");
        return;
      }
      setSelectedCardId(null);
      setActiveIssueId(null);
      setHighlightCommentId(null);
      await loadBoard(data.board.boardId);
    } finally {
      setSaving(false);
    }
  }

  async function mutateBoard(payload: Record<string, unknown>) {
    if (!data?.board) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/board", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          boardId: data.board.boardId,
          ...payload,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(errJson.error || "Could not update board");
        return;
      }
      await loadBoard(data.board.boardId);
    } finally {
      setSaving(false);
    }
  }

  /** Renames the open board from the breadcrumb. Returns false (keeping the field open) on failure. */
  async function renameBoard(name: string): Promise<boolean> {
    if (!data?.board) return false;
    setErrorMsg("");
    const res = await fetch("/api/board", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "rename_board", boardId: data.board.boardId, name }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      setErrorMsg(errJson.error || "Could not rename board");
      return false;
    }
    await loadBoard(data.board.boardId);
    return true;
  }

  async function handleCreateCard(e: FormEvent, listName: string) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await mutateCard({
      action: "create",
      list: listName,
      title: newTitle.trim(),
      description: newDesc.trim(),
      dueDate: newDueDate || null,
      dueLabel: newDueLabel.trim() || null,
      priority: newPriority,
      assigneeId: newAssigneeId || null,
      ...(isStaff(data?.user.role) ? { clientEditable: newClientEditable } : {}),
    });
    setNewTitle("");
    setNewDesc("");
    setNewDueDate("");
    setNewDueLabel("");
    setNewPriority("Medium");
    setNewAssigneeId("");
    setNewClientEditable(true);
    setAddingInList(null);
    setShowCreateModal(false);
  }

  async function handleAddCustomList(e: FormEvent) {
    e.preventDefault();
    if (!customListName.trim()) return;
    await mutateBoard({ action: "add_list", name: customListName.trim() });
    setCustomListName("");
    setAddingCustomList(false);
  }

  async function handleRenameList(e: FormEvent, oldName: string) {
    e.preventDefault();
    if (!renameValue.trim() || renameValue.trim() === oldName) {
      setRenamingList(null);
      return;
    }
    await mutateBoard({ action: "rename_list", oldName, newName: renameValue.trim() });
    setRenamingList(null);
  }

  function handleCardDragStart(e: DragEvent, cardId: string) {
    e.stopPropagation();
    setDragSourceList(null);
    setDragCardId(cardId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `card:${cardId}`);
  }

  function handleListDragStart(e: DragEvent, listName: string) {
    setDragCardId(null);
    setDragSourceList(listName);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `list:${listName}`);
  }

  function handleDragEnd() {
    setDragCardId(null);
    setDragSourceList(null);
    setDropTargetList(null);
    setDragSlot(null);
  }

  function optimisticMoveCard(cardId: string, targetList: string, targetPosition?: number) {
    const moveIn = (cards: BoardCard[]) => {
      const moving = cards.find((c) => c.id === cardId);
      if (!moving) return cards;
      const without = cards.filter((c) => c.id !== cardId);
      const targetItems = without
        .filter((c) => c.list === targetList && !c.archived)
        .sort((a, b) => a.position - b.position);
      const insertAt =
        targetPosition !== undefined
          ? Math.max(0, Math.min(targetPosition, targetItems.length))
          : targetItems.length;
      const updated = { ...moving, list: targetList };
      targetItems.splice(insertAt, 0, updated);
      const posMap = new Map<string, number>();
      targetItems.forEach((c, i) => posMap.set(c.id, i));
      return [
        ...without.map((c) => (posMap.has(c.id) ? { ...c, position: posMap.get(c.id)! } : c)),
        { ...updated, position: posMap.get(cardId) ?? insertAt },
      ];
    };
    setData((prev) => {
      if (!prev?.board) return prev;
      return {
        ...prev,
        board: { ...prev.board, cards: moveIn(prev.board.cards) },
        allBoards: prev.allBoards?.map((b) => ({ ...b, cards: moveIn(b.cards) })),
      };
    });
  }

  function optimisticBulkMove(sourceList: string, targetList: string) {
    setData((prev) => {
      if (!prev?.board) return prev;
      let pos = prev.board.cards.filter((c) => c.list === targetList && !c.archived).length;
      const nextCards = prev.board.cards.map((c) =>
        c.list === sourceList && !c.archived && (isStaff(prev.user.role) || c.clientEditable !== false)
          ? { ...c, list: targetList, position: pos++ }
          : c
      );
      return { ...prev, board: { ...prev.board, cards: nextCards } };
    });
  }

  async function handleColumnDrop(e: DragEvent, targetList: string) {
    e.preventDefault();
    setDropTargetList(null);
    setDragSlot(null);

    if (dragCardId) {
      const cardId = dragCardId;
      setDragCardId(null);
      if (!canMoveTo(cardId, targetList)) return;
      optimisticMoveCard(cardId, targetList);
      await mutateCard({ action: "move", cardId, list: targetList });
      return;
    }

    if (dragSourceList && dragSourceList !== targetList) {
      const sourceList = dragSourceList;
      setDragSourceList(null);
      optimisticBulkMove(sourceList, targetList);
      await mutateCard({ action: "bulk_move", sourceList, targetList });
    }
  }

  async function handleCardDrop(e: DragEvent, targetList: string, targetPosition: number) {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetList(null);
    setDragSlot(null);
    if (!dragCardId) return;
    const cardId = dragCardId;
    setDragCardId(null);
    if (!canMoveTo(cardId, targetList)) return;
    optimisticMoveCard(cardId, targetList, targetPosition);
    await mutateCard({ action: "move", cardId, list: targetList, position: targetPosition });
  }

  async function handleLogout() {
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    router.replace("/client");
  }

  function openCreate(listName?: string) {
    const isTeamOrAdmin = Boolean(data?.user && isStaff(data.user.role));
    setCreateList(listName || data?.board?.lists[0] || "To do");
    setNewAssigneeId(isTeamOrAdmin ? data!.user.id : "");
    setNewPriority("Medium");
    setNewDueDate(isTeamOrAdmin ? defaultDueForPriority("Medium") : "");
    setNewDueTouched(false);
    setShowCreateModal(true);
  }

  // Tab title follows who is signed in: Admin Console, Team Workspace or Client Portal.
  usePortalTitle(data?.user.role, data?.board?.clientName);

  if (loading) {
    return <BoardSkeleton />;
  }

  if (!data) {
    const isForbidden = loadError?.status === 403;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] p-6 text-center">
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
            isForbidden ? "bg-amber-50 text-amber-700" : "bg-[#FFECEB] text-[#C9372C]"
          }`}
        >
          {isForbidden ? <Lock size={26} /> : <Inbox size={28} />}
        </div>
        <p className="mt-4 text-base font-semibold text-[#09090B]">
          {isForbidden ? "You don't have access to this board" : "We couldn't load your board"}
        </p>
        <p className="mt-1 max-w-sm text-sm text-[#71717A]">
          {isForbidden
            ? "You may have been removed from this board, or your access permissions changed."
            : "Your session may have expired. Please sign in again."}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {isForbidden && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadError(null);
                router.replace("/client/board");
                void loadBoard();
              }}
              className="cursor-pointer rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#27272A]"
            >
              Visit dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => router.replace("/client")}
            className={`cursor-pointer rounded-lg px-5 py-2.5 text-sm font-semibold transition ${
              isForbidden
                ? "border border-[#E4E4E7] bg-white text-[#09090B] hover:bg-[#F4F4F5]"
                : "bg-[#18181B] text-white shadow-sm hover:bg-[#27272A]"
            }`}
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  const { user, availableBoards, assignableUsers } = data;
  const hasBoard = Boolean(data.board);
  const board = data.board || {
    boardId: "",
    clientName: "No board assigned",
    updatedAt: "",
    lists: [...DEFAULT_LISTS],
    cards: [],
  };
  const isAdmin = user.role === "admin";
  // Team members use this portal like clients (only their boards), but act as staff on issues.
  const staff = isStaff(user.role);
  // Team members get their own day-to-day dashboard (it carries its own greeting header).
  const teamDashboard = staff && !isAdmin && hasBoard && view === "dashboard";
  // ...and their own Reports (My report + reports across their boards).
  const teamReports = staff && !isAdmin && hasBoard && view === "summary";
  const roleLabel = ROLE_LABEL[user.role] ?? user.role;

  // Admins and multi-board clients move between boards in place; the URL follows so refresh preserves state.
  const switchBoard = (boardId: string, openCardId?: string) => {
    if (boardId === board.boardId) {
      if (openCardId) setSelectedCardId(openCardId);
      return;
    }
    setActiveIssueId(openCardId || null);
    setSelectedCardId(openCardId || null);
    setBoardMenuOpen(false);
    void loadBoard(boardId).then(() => {
      if (openCardId) setSelectedCardId(openCardId);
    });
  };

  /** Opens Create issue for a column. In the combined view, on a board that has that list. */
  function startCreateIn(listName: string) {
    const isTeamOrAdmin = Boolean(data?.user && isStaff(data.user.role));
    setCreateList(listName);
    setNewAssigneeId(isTeamOrAdmin ? data!.user.id : "");
    setNewPriority("Medium");
    setNewDueDate(isTeamOrAdmin ? defaultDueForPriority("Medium") : "");
    setNewDueTouched(false);
    setAddingInList(null);
    setShowCreateModal(true);
    if (combined && !boardLists.includes(listName)) {
      const target = clientBoards!.find((b) => (b.lists.length ? b.lists : [...DEFAULT_LISTS] as string[]).includes(listName));
      if (target) void loadBoard(target.boardId);
    }
  }

  async function handleCreateNewBoard(e: FormEvent) {
    e.preventDefault();
    const clientName = newBoardName.trim();
    if (!clientName || boardCreateBusy) return;
    setBoardCreateBusy(true);
    try {
      const res = await fetch("/api/board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ clientName }),
      });
      const json = (await res.json()) as { board?: { boardId: string }; error?: string };
      if (!res.ok || !json.board?.boardId) {
        setErrorMsg(json.error || "Could not create board");
      } else {
        setNewBoardName("");
        setCreatingBoard(false);
        setBoardMenuOpen(false);
        await loadBoard(json.board.boardId);
      }
    } finally {
      setBoardCreateBusy(false);
    }
  }
  const boardLists = board.lists.length ? board.lists : [...DEFAULT_LISTS];
  // Clients on more than one board: the Board view shows every board together unless one is picked.
  const clientBoards = !isAdmin && data.allBoards && data.allBoards.length > 1 ? data.allBoards : null;
  const combined = Boolean(clientBoards) && boardScope === "all" && view === "kanban";
  const boardNameOfCard = new Map<string, string>();
  clientBoards?.forEach((b) => b.cards.forEach((c) => boardNameOfCard.set(c.id, b.clientName)));
  // Union of every board's lists: standard columns first, custom ones before "Done".
  const lists = combined
    ? (() => {
        const all = new Set<string>();
        clientBoards!.forEach((b) => (b.lists.length ? b.lists : [...DEFAULT_LISTS]).forEach((l) => all.add(l)));
        const std = (DEFAULT_LISTS as readonly string[]).filter((l) => all.has(l));
        const custom = [...all].filter((l) => !std.includes(l));
        const done = std.filter((l) => l.toLowerCase() === "done");
        return [...std.filter((l) => !done.includes(l)), ...custom, ...done];
      })()
    : boardLists;
  const scopeCards = combined ? clientBoards!.flatMap((b) => b.cards) : board.cards;
  const today = localYmd();
  const doneList = lists.find((l) => l.toLowerCase() === "done") || "Done";

  const keyPrefix =
    board.boardId
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 4)
      .toUpperCase() || "TASK";

  const cardKeyMap = new Map<string, string>();
  board.cards.forEach((c, idx) => cardKeyMap.set(c.id, `${keyPrefix}-${idx + 1}`));
  clientBoards?.forEach((b) => {
    const prefix = b.boardId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "TASK";
    b.cards.forEach((c, idx) => {
      if (!cardKeyMap.has(c.id)) cardKeyMap.set(c.id, `${prefix}-${idx + 1}`);
    });
  });

  const activeCards = scopeCards.filter((c) => !c.archived);
  const isOverdue = (c: BoardCard) => Boolean(c.dueDate && c.dueDate < today && c.list !== doneList);
  const filterCounts: Record<QuickFilter, number> = {
    all: activeCards.length,
    mine: activeCards.filter((c) => c.assignee?.userId === user.id).length,
    unassigned: activeCards.filter((c) => !c.assignee).length,
    overdue: activeCards.filter(isOverdue).length,
  };

  const q = search.trim().toLowerCase();
  const visibleCards = scopeCards.filter((c) => {
    if (!showArchived && c.archived) return false;
    if (quickFilter === "mine" && c.assignee?.userId !== user.id) return false;
    if (quickFilter === "unassigned" && c.assignee) return false;
    if (quickFilter === "overdue" && !isOverdue(c)) return false;
    if (assigneeFilter.length > 0) {
      const id = c.assignee?.userId || "__none__";
      if (!assigneeFilter.includes(id)) return false;
    }
    if (q) {
      const key = cardKeyMap.get(c.id) || "";
      const hay = `${key} ${c.title} ${c.description} ${c.dueLabel || ""} ${c.assignee?.name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filtersActive = quickFilter !== "all" || assigneeFilter.length > 0 || q.length > 0;
  const archivedCount = scopeCards.filter((c) => c.archived).length;
  const activeMobileList = lists.includes(mobileList) ? mobileList : lists[0];
  const selectedCard = board.cards.find((c) => c.id === selectedCardId) || null;
  const openVisibleCards = visibleCards.filter((c) => c.list !== doneList);
  const activeIssue =
    openVisibleCards.find((c) => c.id === activeIssueId) || openVisibleCards[0] || null;

  const doneCount = activeCards.filter((c) => c.list === doneList).length;
  const overdueCount = filterCounts.overdue;
  const completionPct = Math.round((doneCount / (activeCards.length || 1)) * 100);

  // Build board-wide Activity feed (All, Comments, History, Work log)
  type BoardActivityItem = {
    id: string;
    kind: "comment" | "history" | "worklog";
    cardId: string;
    cardKey: string;
    cardTitle: string;
    actorName: string;
    actorRole: string;
    text: string;
    timestamp: string;
    isReply?: boolean;
  };

  const allBoardActivity: BoardActivityItem[] = scopeCards
    .flatMap((c) => {
      const cardKey = cardKeyMap.get(c.id) || "";
      const comments = (c.comments || []).map((cm) => ({
        id: cm.id,
        kind: "comment" as const,
        cardId: c.id,
        cardKey,
        cardTitle: c.title,
        actorName: cm.authorName,
        actorRole: cm.authorRole,
        text: cm.body,
        timestamp: cm.createdAt,
        isReply: Boolean(cm.parentId),
      }));
      const history = (c.history || []).map((h) => ({
        id: h.id,
        kind: "history" as const,
        cardId: c.id,
        cardKey,
        cardTitle: c.title,
        actorName: h.actorName,
        actorRole: h.actorRole,
        text: h.details,
        timestamp: h.timestamp,
      }));
      const worklogs = (c.worklogs || []).map((w) => ({
        id: w.id,
        kind: "worklog" as const,
        cardId: c.id,
        cardKey,
        cardTitle: c.title,
        actorName: w.authorName,
        actorRole: w.authorRole,
        text: `Logged ${formatMinutes(w.timeSpentMinutes)} (${w.workDate})${w.note ? ` — ${w.note}` : ""}`,
        timestamp: w.createdAt,
      }));
      return [...comments, ...history, ...worklogs];
    })
    .sort((a, b) =>
      boardActivityNewest
        ? b.timestamp.localeCompare(a.timestamp)
        : a.timestamp.localeCompare(b.timestamp)
    );

  const filteredBoardActivity =
    boardActivityTab === "all"
      ? allBoardActivity
      : allBoardActivity.filter((item) =>
          boardActivityTab === "comments"
            ? item.kind === "comment"
            : boardActivityTab === "history"
            ? item.kind === "history"
            : item.kind === "worklog"
        );

  const totalBoardComments = allBoardActivity.filter((a) => a.kind === "comment").length;

  const viewTitle =
    view === "dashboard"
      ? `${getGreeting()}, ${user.name.split(" ")[0]}`
      : view === "kanban"
      ? "Board"
      : view === "issues"
      ? "Issues"
      : "Reports";

  const navItems: { id: BoardView; label: string; icon: ReactNode; count?: number }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={15} /> },
    { id: "kanban", label: "Board", icon: <SquareKanban size={15} />, count: lists.length },
    { id: "issues", label: "Issues", icon: <ListTodo size={15} />, count: openVisibleCards.length },
    { id: "summary", label: "Reports", icon: <ChartColumn size={15} /> },
  ];

  const filterItems: { id: QuickFilter; label: string; icon: ReactNode; tone?: string }[] = [
    { id: "all", label: "All issues", icon: <Layers size={15} /> },
    { id: "mine", label: "Assigned to me", icon: <UserIcon size={15} /> },
    { id: "unassigned", label: "Unassigned", icon: <UserX size={15} /> },
    { id: "overdue", label: "Overdue", icon: <AlarmClock size={15} />, tone: "#C9372C" },
  ];

  function clearFilters() {
    setQuickFilter("all");
    setAssigneeFilter([]);
    setSearch("");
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
          <BrandMark area={isAdmin ? "Admin console" : staff ? "Team workspace" : "Client portal"} />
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
              placeholder="Search issues, keys, people…"
              aria-label="Search issues"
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
          {hasBoard && (
            <>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                title="Invite people to this board"
                className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E4E7] bg-white px-3 text-[13px] font-medium text-[#09090B] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#D4D4D8] hover:bg-[#FAFAFA] hover:shadow-xs active:scale-[0.98]"
              >
                <UserPlus size={14} className="text-[#52525B]" />
                <span className="hidden sm:inline">Invite</span>
              </button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => openCreate(lists[0])}
                title="Create issue (C)"
                className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#18181B] px-3.5 text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-[#27272A]"
              >
                <Plus size={15} strokeWidth={2} />
                <span className="hidden sm:inline">New issue</span>
              </motion.button>
            </>
          )}

          {staff && (
            <OpenInClaudeMenu
              onOpenMcp={() => setShowMcpModal(true)}
              getPrompt={() =>
                buildBoardClaudePrompt({
                  boardId: board.boardId,
                  boardName: board.clientName,
                  lists,
                  cards: board.cards,
                  url:
                    typeof window !== "undefined"
                      ? `${window.location.origin}/client/board?boardId=${encodeURIComponent(board.boardId)}`
                      : undefined,
                })
              }
            />
          )}

          {isAdmin && (
            <Link
              href="/client/admin"
              className="hidden h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#52525B] transition hover:bg-[#F4F4F5] md:flex lg:hidden"
            >
              <Shield size={17} />
              Admin console
            </Link>
          )}

          <NotificationsMenu
            onOpenNotification={async (n) => {
              if (!n.boardId || !n.cardId) return;
              await loadBoard(n.boardId);
              setSelectedCardId(n.cardId);
              setActiveIssueId(n.cardId);
              setHighlightCommentId(n.commentId);
            }}
          />

          <Link
            href="/client/profile"
            title="View & edit profile"
            className="ml-1 hidden items-center gap-2.5 rounded-xl border-l border-[#E4E4E7] py-1 pr-2 pl-3 transition hover:bg-[#F4F4F5] md:flex"
          >
            <Avatar name={user.name} size={34} className="ring-2 ring-white shadow-sm" />
            <div className="leading-tight">
              <p className="max-w-36 truncate text-sm font-semibold text-[#09090B]">{user.name}</p>
              <p className="text-xs text-[#71717A]">{roleLabel}</p>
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
                  placeholder="Search issues, keys, people…"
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

      {/* ========================= SIDEBAR + MAIN ========================= */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {(() => {
          const renderSidebar = (closeNav: () => void) => (
            <>
            {/* Project / Workspace Board Switcher */}
            {isAdmin ? (
              <div className="flex items-center gap-2.5 px-1 py-1">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white"
                  style={{ background: avatarColor(board.clientName) }}
                >
                  {initials(board.clientName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#09090B]">{board.clientName}</p>
                  <p className="text-[11px] text-[#71717A]">
                    {keyPrefix} · Admin view
                  </p>
                </div>
              </div>
            ) : (
              // Clients: who is signed in. Boards are switched from "Your boards" below.
              <div className="flex items-center gap-2.5 px-1.5 py-1.5">
                <Avatar name={user.name} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-[#09090B]">{user.name}</p>
                  <p className="truncate text-[11px] text-[#71717A]">{roleLabel}</p>
                </div>
              </div>
            )}

            {isAdmin && (
              <AdminNav
                activeTab={null}
                activeBoardId={board.boardId}
                boards={availableBoards}
                onSelectBoard={(id) => {
                  setView("kanban");
                  switchBoard(id);
                  closeNav();
                }}
              />
            )}
            {/* Admins get these from the admin console nav above; only clients see them here. */}
            {!isAdmin && (
            <>
            <SidebarHeading>Planning</SidebarHeading>
            <nav className="space-y-0.5">
              {navItems.map((item) => {
                const active = view === item.id;
                const locked = !hasBoard && item.id !== "dashboard";
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={locked}
                    title={locked ? "Assign a board to unlock" : undefined}
                    onClick={() => {
                      if (locked) return;
                      setView(item.id);
                      closeNav();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-all duration-150 ${
                      locked
                        ? "cursor-not-allowed opacity-40 text-[#71717A]"
                        : active
                          ? "cursor-pointer bg-[#F4F4F5] font-semibold text-[#09090B] active:scale-[0.98]"
                          : "cursor-pointer font-medium text-[#52525B] hover:bg-[#F4F4F5]/80 hover:text-[#09090B] active:scale-[0.98]"
                    }`}
                  >
                    <span className={active ? "text-[#09090B]" : "text-[#71717A]"}>{item.icon}</span>
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.count !== undefined && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                          active ? "bg-[#E4E4E7] text-[#09090B]" : "text-[#71717A]"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
              {staff && <DocsNavLink onClick={closeNav} />}
            </nav>
            {staff && <DocsSpacesNav onClick={closeNav} />}

            <SidebarHeading>Progress</SidebarHeading>
            {(() => {
              const allClientBoards = !isAdmin && data.allBoards && data.allBoards.length > 1 ? data.allBoards : null;
              const progTotal = allClientBoards
                ? allClientBoards.reduce((sum, b) => sum + b.cards.filter((c) => !c.archived).length, 0)
                : activeCards.length;
              const progDone = allClientBoards
                ? allClientBoards.reduce((sum, b) => {
                    const dl = b.lists.find((l) => l.toLowerCase() === "done") || "Done";
                    return sum + b.cards.filter((c) => !c.archived && c.list === dl).length;
                  }, 0)
                : doneCount;
              const progPct = progTotal > 0 ? Math.round((progDone / progTotal) * 100) : 0;
              return (
                <button
                  type="button"
                  onClick={() => {
                    setPaneSearch("");
                    setClientPane((p) => (p === "completed" ? null : "completed"));
                    closeNav();
                  }}
                  className={`w-full cursor-pointer rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:border-[#16A34A]/50 hover:bg-[#F0FDF4]/50 ${
                    clientPane === "completed"
                      ? "border-[#16A34A] bg-[#F0FDF4]/60"
                      : "border-[#E4E4E7] bg-white"
                  }`}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="text-[13px] font-medium text-[#52525B]">
                      {allClientBoards ? "All boards" : "Completed"}
                    </span>
                    <span className="text-[13px] font-bold text-[#1F845A]">{progPct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F4F4F5]">
                    <motion.div
                      className="h-full rounded-full bg-[#22A06B]"
                      initial={{ width: 0 }}
                      animate={{ width: `${progPct}%` }}
                      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#71717A]">
                    {progDone} of {progTotal} issues done
                  </p>
                </button>
              );
            })()}
            </>
            )}

            {!isAdmin && availableBoards.length > 0 && (
              <>
                <div className="mt-5 mb-1.5 flex items-center justify-between px-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    Your boards
                  </span>
                </div>
                <div className="space-y-0.5">
                  {availableBoards.map((b) => {
                    const active = b.boardId === board.boardId;
                    return (
                      <button
                        key={b.boardId}
                        type="button"
                        onClick={() => {
                                setBoardScope("board");
                                switchBoard(b.boardId);
                                closeNav();
                              }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-all duration-150 active:scale-[0.98] ${
                          active
                            ? "bg-[#F4F4F5] font-semibold text-[#09090B]"
                            : "font-medium text-[#52525B] hover:bg-[#F4F4F5]/80 hover:text-[#09090B]"
                        }`}
                      >
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
                          style={{ background: avatarColor(b.clientName) }}
                        >
                          {initials(b.clientName)}
                        </span>
                        <span className="flex-1 truncate">{b.clientName}</span>
                        {b.totalCards !== undefined && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                              active ? "bg-[#E4E4E7] text-[#09090B]" : "text-[#71717A]"
                            }`}
                          >
                            {b.totalCards}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            </>
          );
          return (
            <>
              <ResizableSidebar>{renderSidebar(() => {})}</ResizableSidebar>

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
                        <BrandMark area={isAdmin ? "Admin console" : staff ? "Team workspace" : "Client portal"} />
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
                        {renderSidebar(() => setMobileNavOpen(false))}
                      </div>
                    </motion.aside>
                  </div>
                )}
              </AnimatePresence>
            </>
          );
        })()}

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          {/* Breadcrumb + title */}
          <div className={`mb-4 flex items-end justify-between gap-3 sm:mb-5 sm:flex-wrap ${teamDashboard ? "hidden" : ""}`}>
            <div className="min-w-0">
              <nav className="flex items-center gap-1.5 text-sm text-[#71717A]">
                {isAdmin ? (
                  <>
                    <Link href="/client/admin" className="transition hover:text-[#18181B]">
                      Admin console
                    </Link>
                    <span className="text-[#B3B9C4]">/</span>
                    <Link href="/client/admin?tab=projects" className="transition hover:text-[#18181B]">
                      Clients
                    </Link>
                  </>
                ) : (
                  <span>Projects</span>
                )}
                <span className="text-[#B3B9C4]">/</span>
                {combined ? (
                  <span className="font-medium text-[#52525B]">All boards</span>
                ) : (
                  <InlineBoardName
                    key={board.boardId}
                    name={board.clientName}
                    canEdit={staff}
                    onRename={renameBoard}
                    className="font-medium text-[#52525B]"
                  />
                )}
              </nav>
              <AnimatePresence mode="wait">
                <motion.h1
                  key={viewTitle}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="mt-1 text-[22px] font-semibold tracking-tight text-[#09090B] sm:text-2xl"
                >
                  {viewTitle}
                </motion.h1>
              </AnimatePresence>
              {view === "dashboard" && nowDate && (
                <p className="mt-1 text-xs tabular-nums text-[#71717A]">
                  {nowDate.toLocaleDateString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  ·{" "}
                  {nowDate.toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </p>
              )}
            </div>

            {/* Phone: list/archive actions sit beside the title so the filter row has room */}
            {view !== "dashboard" && (
              <div className="flex items-center gap-1.5 sm:hidden">
                {view === "kanban" && !combined && (
                  <button
                    type="button"
                    onClick={() => setAddingCustomList((v) => !v)}
                    aria-label="Add list"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#3F3F46] active:bg-[#F4F4F5]"
                  >
                    <Plus size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  aria-label={showArchived ? "Hide archived" : `Show archived (${archivedCount})`}
                  aria-pressed={showArchived}
                  className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border active:bg-[#F4F4F5] ${
                    showArchived ? "border-[#18181B] bg-[#18181B] text-white" : "border-[#E4E4E7] bg-white text-[#3F3F46]"
                  }`}
                >
                  <Archive size={16} />
                  {!showArchived && archivedCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-[#18181B] px-1 text-center text-[10px] font-semibold leading-4 text-white">
                      {archivedCount}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Board filter: clients on several boards choose all boards or one */}
          {view === "kanban" && clientBoards && (
            <div
              role="group"
              aria-label="Filter by board"
              className="-mx-4 mb-3 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
            >
              <span className="mr-1 shrink-0 text-xs font-medium text-[#71717A]">Board</span>
              {[{ boardId: "__all__", clientName: "All boards", cards: clientBoards.flatMap((b) => b.cards) }, ...clientBoards].map(
                (b) => {
                  const isAll = b.boardId === "__all__";
                  const on = isAll ? combined : !combined && b.boardId === board.boardId;
                  const n = b.cards.filter((c) => !c.archived).length;
                  return (
                    <button
                      key={b.boardId}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        if (isAll) {
                          setBoardScope("all");
                        } else {
                          setBoardScope("board");
                          switchBoard(b.boardId);
                        }
                      }}
                      className={`flex h-7 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors duration-150 ${
                        on
                          ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#D4D4D8] hover:text-[#18181B]"
                      }`}
                    >
                      {isAll ? (
                        <Layers size={13} />
                      ) : (
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded text-[8.5px] font-bold text-white"
                          style={{ background: avatarColor(b.clientName) }}
                        >
                          {initials(b.clientName)}
                        </span>
                      )}
                      <span className="max-w-[180px] truncate">{b.clientName}</span>
                      <span className={`tabular-nums ${on ? "text-[#3B82F6]" : "text-[#A1A1AA]"}`}>{n}</span>
                    </button>
                  );
                }
              )}
            </div>
          )}

          {/* Toolbar: chips + actions (hidden on Dashboard overview and team Reports) */}
          {view !== "dashboard" && !teamReports && (
          <div className="mb-4 flex items-center gap-2 sm:mb-5 sm:flex-wrap sm:gap-3">
            <div className="-mx-4 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-4 py-0.5 [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [scrollbar-width:none] sm:mx-0 sm:flex-none sm:flex-wrap sm:overflow-visible sm:px-0 sm:py-0 sm:[mask-image:none] [&::-webkit-scrollbar]:hidden">
              {filterItems.map((f) => {
                const on = quickFilter === f.id;
                const n = filterCounts[f.id];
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
                    <span
                      className="flex [&>svg]:h-3.5 [&>svg]:w-3.5"
                      style={{ color: on ? "#FFFFFF" : f.tone || "#71717A" }}
                    >
                      {f.icon}
                    </span>
                    {f.id === "all" ? "All" : f.label}
                    <span
                      className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                        on ? "bg-white/20 text-white" : n > 0 && f.tone ? "bg-[#FEF2F2] text-[#DC2626]" : "bg-[#F4F4F5] text-[#71717A]"
                      }`}
                    >
                      {n}
                    </span>
                  </button>
                );
              })}
              <AnimatePresence>
                {filtersActive && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={clearFilters}
                    className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold text-[#18181B] hover:bg-[#F4F4F5] sm:text-sm"
                  >
                    <X size={15} /> Clear
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden shrink-0 items-center gap-2 sm:ml-auto sm:flex">
              {view === "kanban" && !combined && (
                <button
                  type="button"
                  onClick={() => setAddingCustomList((v) => !v)}
                  title="Add list"
                  aria-label="Add list"
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-sm font-medium text-[#09090B] transition hover:bg-[#FAFAFA] sm:px-3"
                >
                  <Plus size={15} />
                  <span className="hidden sm:inline">Add list</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                title={showArchived ? "Hide archived" : "Show archived"}
                aria-label={showArchived ? "Hide archived" : `Archived (${archivedCount})`}
                className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition sm:px-3 ${
                  showArchived
                    ? "border-[#18181B] bg-[#F4F4F5] text-[#09090B]"
                    : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#FAFAFA]"
                }`}
              >
                <Archive size={16} />
                <span className="hidden sm:inline">
                  {showArchived ? "Hide archived" : `Archived (${archivedCount})`}
                </span>
                {!showArchived && archivedCount > 0 && (
                  <span className="rounded bg-[#F4F4F5] px-1 text-[11px] tabular-nums sm:hidden">{archivedCount}</span>
                )}
              </button>
            </div>
          </div>
          )}

          {view === "kanban" && !combined && addingCustomList && (
            <form
              onSubmit={handleAddCustomList}
              className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white p-3"
            >
              <input
                type="text"
                value={customListName}
                onChange={(e) => setCustomListName(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setAddingCustomList(false)}
                placeholder="Custom list name, e.g. Blocked, QA, Client Approval"
                maxLength={40}
                className="min-w-56 flex-1 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                autoFocus
              />
              <button
                type="submit"
                disabled={saving || !customListName.trim()}
                className="cursor-pointer rounded-lg bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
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

          {/* Error banner */}
          <AnimatePresence>
            {errorMsg && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                className="mb-4 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-3 rounded-lg border-l-4 border-[#C9372C] bg-[#FFECEB] px-4 py-3 text-sm text-[#AE2E24]">
                  <span className="font-medium">{errorMsg}</span>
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

          {/* =========================== VIEW: DASHBOARD =========================== */}
          {view === "dashboard" && (() => {
            const combinedBoards =
              !isAdmin && data.allBoards && data.allBoards.length > 0
                ? data.allBoards
                : [{ boardId: board.boardId, clientName: board.clientName, lists, cards: board.cards }];
            const isMultiBoard = combinedBoards.length > 1;

            const combinedEntries = combinedBoards.flatMap((b) => {
              const bLists = b.lists.length ? b.lists : [...DEFAULT_LISTS];
              const bDoneList = bLists.find((l) => l.toLowerCase() === "done") || "Done";
              const bInProgList = bLists.find((l) => l.toLowerCase() === "in progress") || bLists[1] || bLists[0];
              const prefix =
                b.boardId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "TASK";
              return b.cards
                .map((c, idx) => ({ card: c, key: `${prefix}-${idx + 1}`, b }))
                .filter((x) => !x.card.archived)
                .map((x) => ({
                  ...x,
                  isDone: x.card.list === bDoneList,
                  isInProgress: x.card.list === bInProgList,
                  isOverdue: Boolean(x.card.dueDate && x.card.dueDate < today && x.card.list !== bDoneList),
                }));
            });

            const dashTotal = combinedEntries.filter((e) => !e.isDone).length;
            const dashDone = combinedEntries.filter((e) => e.isDone).length;
            const dashInProgress = combinedEntries.filter((e) => e.isInProgress).length;
            const dashOverdue = combinedEntries.filter((e) => e.isOverdue).length;
            const dashPct =
              combinedEntries.length > 0 ? Math.round((dashDone / combinedEntries.length) * 100) : 0;

            const myTasks = combinedEntries.filter((e) => e.card.assignee?.userId === user.id && !e.isDone);
            const dueTasks = combinedEntries
              .filter((e) => e.card.dueDate && !e.isDone)
              .sort((a, b) => (a.card.dueDate || "9999").localeCompare(b.card.dueDate || "9999"));

            const combinedActivity = combinedEntries
              .flatMap(({ card: c, key, b }) => [
                ...(c.comments || []).map((cm) => ({
                  id: `${b.boardId}-${cm.id}`,
                  boardId: b.boardId,
                  boardName: b.clientName,
                  cardId: c.id,
                  cardKey: key,
                  kind: "comment" as const,
                  actorName: cm.authorName,
                  text: cm.body,
                  timestamp: cm.createdAt,
                })),
                ...(c.history || []).map((h) => ({
                  id: `${b.boardId}-${h.id}`,
                  boardId: b.boardId,
                  boardName: b.clientName,
                  cardId: c.id,
                  cardKey: key,
                  kind: "history" as const,
                  actorName: h.actorName,
                  text: h.details,
                  timestamp: h.timestamp,
                })),
              ])
              .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

            if (teamDashboard) {
              return (
                <TeamDashboard
                  userId={user.id}
                  userName={user.name}
                  boards={combinedBoards.map((b) => ({
                    boardId: b.boardId,
                    clientName: b.clientName,
                    lists: b.lists.length ? b.lists : [...DEFAULT_LISTS],
                  }))}
                  entries={combinedEntries}
                  activity={combinedActivity}
                  today={today}
                  saving={saving}
                  onOpen={(boardId, cardId) => switchBoard(boardId, cardId)}
                  onAssignToMe={(boardId, cardId) =>
                    void mutateCard({ action: "assign", boardId, cardId, assigneeId: user.id })
                  }
                  onCreate={() => {
                    setCreateList(lists[0] || "To do");
                    setShowCreateModal(true);
                  }}
                  onOpenBoard={() => setView("kanban")}
                  onOpenBoardById={(boardId) => {
                    setBoardScope("board");
                    switchBoard(boardId);
                    setView("kanban");
                  }}
                  onCreateOnBoard={(boardId) => {
                    const target = combinedBoards.find((b) => b.boardId === boardId);
                    const open = () => {
                      setCreateList(target?.lists[0] || "To do");
                      setShowCreateModal(true);
                    };
                    // New issues are saved on the loaded board, so load the chosen one first.
                    if (boardId === board.boardId) open();
                    else void loadBoard(boardId).then(open);
                  }}
                />
              );
            }

            return (
              <div className="space-y-4">
                {!hasBoard && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-white p-5">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]">
                        <Inbox size={18} />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold text-[#09090B]">No boards assigned yet</h2>
                        <p className="mt-0.5 text-xs text-[#71717A]">
                          Your account is active, but no project boards are assigned to you right now. Contact your administrator to unlock Board, Issues, and Reports.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="h-8 shrink-0 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA]"
                    >
                      Refresh
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard
                    icon={<Layers size={16} />}
                    label="Open tasks"
                    value={dashTotal}
                    color="#2563EB"
                    active={clientPane === "total"}
                    onClick={
                      hasBoard
                        ? () => {
                            setPaneSearch("");
                            setClientPane((p) => (p === "total" ? null : "total"));
                          }
                        : undefined
                    }
                  />
                  <StatCard
                    icon={<Clock size={16} />}
                    label="In progress"
                    value={dashInProgress}
                    color="#D97706"
                    active={clientPane === "in_progress"}
                    onClick={
                      hasBoard
                        ? () => {
                            setPaneSearch("");
                            setClientPane((p) => (p === "in_progress" ? null : "in_progress"));
                          }
                        : undefined
                    }
                  />
                  <StatCard
                    icon={<CheckCircle2 size={16} />}
                    label="Completed"
                    value={dashDone}
                    color="#16A34A"
                    active={clientPane === "completed"}
                    onClick={
                      hasBoard
                        ? () => {
                            setPaneSearch("");
                            setClientPane((p) => (p === "completed" ? null : "completed"));
                          }
                        : undefined
                    }
                  />
                  <StatCard
                    icon={<AlarmClock size={16} />}
                    label="Overdue"
                    value={dashOverdue}
                    color="#DC2626"
                    active={clientPane === "overdue"}
                    onClick={
                      hasBoard
                        ? () => {
                            setPaneSearch("");
                            setClientPane((p) => (p === "overdue" ? null : "overdue"));
                          }
                        : undefined
                    }
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-7">
                    <Panel>
                      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                        <h2 className="text-sm font-semibold text-[#09090B]">
                          Your open tasks ({myTasks.length})
                        </h2>
                        {hasBoard && (
                          <button
                            type="button"
                            onClick={() => {
                              setCreateList(lists[0] || "To do");
                              setShowCreateModal(true);
                            }}
                            className="cursor-pointer rounded-md bg-[#18181B] px-2.5 py-1 text-xs font-medium text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#27272A] hover:shadow-xs active:scale-[0.98]"
                          >
                            + New request
                          </button>
                        )}
                      </div>

                      {myTasks.length === 0 ? (
                        <div className="py-6 text-center">
                          <p className="text-xs text-[#71717A]">
                            No open tasks assigned to you right now.
                          </p>
                          {hasBoard && (
                            <button
                              type="button"
                              onClick={() => setView("kanban")}
                              className="mt-2 cursor-pointer text-xs font-medium text-[#09090B] underline"
                            >
                              View all {dashTotal} open tasks on your {isMultiBoard ? "boards" : "board"} →
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="mt-2 divide-y divide-[#E4E4E7]">
                          {myTasks.slice(0, 6).map(({ card: c, key, b }) => (
                            <button
                              key={`${b.boardId}-${c.id}`}
                              type="button"
                              onClick={() => switchBoard(b.boardId, c.id)}
                              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded px-1 py-2.5 text-left transition-colors hover:bg-[#FAFAFA]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <PriorityIcon priority={c.priority} />
                                  <span className="font-mono text-[11px] font-medium text-[#71717A]">
                                    {key}
                                  </span>
                                  <span className="truncate text-sm font-medium text-[#09090B]">
                                    {c.title}
                                  </span>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {isMultiBoard && (
                                  <span className="hidden rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#71717A] sm:inline">
                                    {b.clientName}
                                  </span>
                                )}
                                <DueChip
                                  dueDate={c.dueDate}
                                  dueLabel={c.dueLabel}
                                  today={today}
                                  isDone={false}
                                />
                                <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
                                  {c.list}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </Panel>

                    <Panel>
                      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                        <h2 className="text-sm font-semibold text-[#09090B]">Recent updates</h2>
                        <span className="text-xs text-[#71717A]">
                          {combinedActivity.length} total
                        </span>
                      </div>
                      {combinedActivity.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#71717A]">No activity yet.</p>
                      ) : (
                        <div className="mt-2 divide-y divide-[#E4E4E7]">
                          {combinedActivity.slice(0, 6).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => switchBoard(item.boardId, item.cardId)}
                              className="flex w-full cursor-pointer items-start justify-between gap-3 rounded px-1 py-2.5 text-left text-xs hover:bg-[#FAFAFA]"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-[#09090B]">
                                  <span className="font-medium">{item.actorName}</span>{" "}
                                  <span className="text-[#71717A]">
                                    {item.kind === "comment" ? "commented on" : "updated"}
                                  </span>{" "}
                                  <span className="font-mono text-[11px] font-medium">
                                    {item.cardKey}
                                  </span>
                                  {isMultiBoard && (
                                    <span className="ml-1.5 text-[11px] text-[#71717A]">
                                      · {item.boardName}
                                    </span>
                                  )}
                                </p>
                                <p className="mt-0.5 truncate text-[#52525B]">{item.text}</p>
                              </div>
                              <span className="shrink-0 text-[11px] text-[#71717A]">
                                {formatTime(item.timestamp)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </Panel>
                  </div>

                  <div className="space-y-4 lg:col-span-5">
                    <Panel>
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-[#09090B]">
                          {isMultiBoard ? `All boards progress (${combinedBoards.length})` : "Project progress"}
                        </h2>
                        <span className="text-xs font-medium tabular-nums text-[#16A34A]">
                          {dashPct}% done
                        </span>
                      </div>

                      <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                        {isMultiBoard ? (
                          <div
                            style={{ width: `${dashPct}%`, background: "#16A34A" }}
                            title={`${dashDone} of ${combinedEntries.length} done`}
                          />
                        ) : (
                          lists.map((l) => {
                            const count = activeCards.filter((c) => c.list === l).length;
                            if (!count) return null;
                            const pct = (count / (activeCards.length || 1)) * 100;
                            return (
                              <div
                                key={l}
                                style={{ width: `${pct}%`, background: listTheme(l).color }}
                                title={`${l}: ${count}`}
                              />
                            );
                          })
                        )}
                      </div>

                      {isMultiBoard ? (
                        <div className="mt-3 space-y-2">
                          {combinedBoards.map((b) => {
                            const bActive = b.cards.filter((c) => !c.archived);
                            const bDoneList = b.lists.find((l) => l.toLowerCase() === "done") || "Done";
                            const bDone = bActive.filter((c) => c.list === bDoneList).length;
                            const bPct = bActive.length > 0 ? Math.round((bDone / bActive.length) * 100) : 0;
                            return (
                              <button
                                key={b.boardId}
                                type="button"
                                onClick={() => {
                                  const key = `board:${b.boardId}` as const;
                                  setPaneSearch("");
                                  setClientPane((p) => (p === key ? null : key));
                                }}
                                aria-pressed={clientPane === `board:${b.boardId}`}
                                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition hover:border-[#E4E4E7] hover:bg-white ${
                                  clientPane === `board:${b.boardId}` ? "border-[#D4D4D8] bg-white" : "border-[#F4F4F5] bg-[#FAFAFA]"
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2 font-medium text-[#09090B]">
                                  <span
                                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
                                    style={{ background: avatarColor(b.clientName) }}
                                  >
                                    {initials(b.clientName)}
                                  </span>
                                  <span className="truncate">{b.clientName}</span>
                                </span>
                                <span className="shrink-0 tabular-nums text-[#52525B]">
                                  {bDone}/{bActive.length} done ({bPct}%)
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {lists.map((l) => {
                            const theme = listTheme(l);
                            const count = activeCards.filter((c) => c.list === l).length;
                            return (
                              <span
                                key={l}
                                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-2 py-1 text-xs font-medium"
                                style={{ background: theme.soft, color: theme.text }}
                              >
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ background: theme.color }}
                                  aria-hidden
                                />
                                {l}
                                <span className="rounded bg-white/80 px-1 tabular-nums">{count}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-4 border-t border-[#E4E4E7] pt-3">
                        <button
                          type="button"
                          disabled={!hasBoard}
                          onClick={() => hasBoard && setView("kanban")}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                            hasBoard
                              ? "cursor-pointer bg-[#18181B] text-white hover:-translate-y-0.5 hover:bg-[#27272A] hover:shadow-xs active:scale-[0.98]"
                              : "cursor-not-allowed bg-[#F4F4F5] text-[#A1A1AA]"
                          }`}
                        >
                          Open Kanban board <ArrowRight size={14} />
                        </button>
                      </div>
                    </Panel>

                    <Panel>
                      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                        <h2 className="text-sm font-semibold text-[#09090B]">
                          Upcoming milestones ({dueTasks.length})
                        </h2>
                      </div>
                      {dueTasks.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#71717A]">
                          No upcoming due dates set.
                        </p>
                      ) : (
                        (() => {
                          const addDaysYmd = (ymd: string, days: number) => {
                            const [y, m, d] = ymd.split("-").map(Number);
                            return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
                          };
                          const weekEnd = addDaysYmd(today, 7);
                          const daysDiff = (fromYmd: string, toYmd: string) =>
                            Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86400000);
                          const relDue = (ymd: string) => {
                            const d = daysDiff(today, ymd);
                            if (d < 0) return `${-d}d late`;
                            if (d === 0) return "Today";
                            if (d === 1) return "Tomorrow";
                            return `in ${d}d`;
                          };
                          const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
                          const groups = [
                            {
                              id: "overdue",
                              label: "Overdue",
                              color: "#DC2626",
                              items: dueTasks.filter((x) => (x.card.dueDate as string) < today),
                            },
                            {
                              id: "today",
                              label: "Today",
                              color: "#D97706",
                              items: dueTasks.filter((x) => x.card.dueDate === today),
                            },
                            {
                              id: "week",
                              label: "This week",
                              color: "#2563EB",
                              items: dueTasks.filter((x) => {
                                const d = x.card.dueDate as string;
                                return d > today && d <= weekEnd;
                              }),
                            },
                            {
                              id: "later",
                              label: "Later",
                              color: "#71717A",
                              items: dueTasks.filter((x) => (x.card.dueDate as string) > weekEnd),
                            },
                          ].filter((g) => g.items.length > 0);

                          return (
                            <div className="mt-3 max-h-80 space-y-3.5 overflow-y-auto overscroll-contain pr-1" data-lenis-prevent>
                              {groups.map((g) => (
                                <div key={g.id}>
                                  <p
                                    className="mb-1.5 flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider"
                                    style={{ color: g.color }}
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: g.color }} />
                                    {g.label}
                                    <span className="text-[#A1A1AA]">{g.items.length}</span>
                                  </p>
                                  <div className="space-y-1">
                                    {g.items.map(({ card: c, key, b }) => {
                                      const ymd = c.dueDate as string;
                                      const mon = MONTHS[Number(ymd.slice(5, 7)) - 1] || "";
                                      const day = Number(ymd.slice(8, 10));
                                      return (
                                        <button
                                          key={`${b.boardId}-${c.id}`}
                                          type="button"
                                          onClick={() => switchBoard(b.boardId, c.id)}
                                          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-[#FAFAFA]"
                                        >
                                          <div
                                            className="flex w-10 shrink-0 flex-col items-center rounded-md border py-0.5 leading-tight"
                                            style={{ borderColor: g.id === "overdue" ? "#FCA5A5" : "#E4E4E7" }}
                                          >
                                            <span className="text-[9px] font-semibold uppercase" style={{ color: g.color }}>
                                              {mon}
                                            </span>
                                            <span className="text-xs font-semibold tabular-nums text-[#09090B]">
                                              {day}
                                            </span>
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <p className="truncate text-[13px] font-medium text-[#09090B]">{c.title}</p>
                                            <p className="truncate text-[11px] text-[#71717A]">
                                              <span className="font-mono">{key}</span> · {c.list}
                                              {c.dueLabel ? ` · ${c.dueLabel}` : ""}
                                              {isMultiBoard ? ` · ${b.clientName}` : ""}
                                            </p>
                                          </div>
                                          <span className="shrink-0 text-[11px] font-semibold tabular-nums" style={{ color: g.color }}>
                                            {relDue(ymd)}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()
                      )}
                    </Panel>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* =========================== VIEW: BOARD =========================== */}
          {view === "kanban" && (
            <div className="space-y-4 md:space-y-8">
              {/* Mobile column switcher */}
              <div className="sticky top-14 z-20 -mx-4 border-b border-[#E4E4E7] bg-[#FAFAFA]/95 backdrop-blur-md sm:-mx-6 md:hidden">
                <div
                  role="tablist"
                  aria-label="Board columns"
                  className="flex overflow-x-auto px-2 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden"
                >
                  {lists.map((listName) => {
                    const count = visibleCards.filter((c) => c.list === listName).length;
                    const active = activeMobileList === listName;
                    const theme = listTheme(listName);
                    return (
                      <button
                        key={listName}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={(e) => {
                          setMobileList(listName);
                          e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                        }}
                        className="relative flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-3 text-[13.5px] font-semibold transition-colors"
                        style={{ color: active ? UI.ink : UI.ink2 }}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: theme.color }} />
                        {listName}
                        <span
                          className="rounded-full px-1.5 text-[11px] tabular-nums"
                          style={active ? { background: theme.soft, color: theme.text } : { background: "#F0F0F2", color: UI.ink2 }}
                        >
                          {count}
                        </span>
                        {active && (
                          <motion.span
                            layoutId="mobile-col-underline"
                            className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full"
                            style={{ background: theme.color }}
                            transition={{ type: "spring", stiffness: 500, damping: 40 }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Columns */}
              <LayoutGroup>
                <div
                  className="flex items-stretch gap-4 pb-4 md:-mx-6 md:overflow-x-auto md:px-6"
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    swipeStart.current = { x: t.clientX, y: t.clientY };
                  }}
                  onTouchEnd={(e) => {
                    const start = swipeStart.current;
                    swipeStart.current = null;
                    if (!start || window.innerWidth >= 768) return;
                    const t = e.changedTouches[0];
                    const dx = t.clientX - start.x;
                    const dy = t.clientY - start.y;
                    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
                    const i = lists.indexOf(activeMobileList);
                    const next = lists[i + (dx < 0 ? 1 : -1)];
                    if (next) setMobileList(next);
                  }}
                >
                  {lists.map((listName, colIdx) => {
                    const columnCards = visibleCards
                      .filter((c) => c.list === listName)
                      .sort((a, b) => a.position - b.position);
                    const isDropTarget = dropTargetList === listName;
                    const theme = listTheme(listName);
                    const isDoneCol = listName === doneList;

                    // Drop slot for this column, hidden where dropping wouldn't move the issue.
                    const draggedIdx = dragCardId ? columnCards.findIndex((c) => c.id === dragCardId) : -1;
                    const rawSlot = dragCardId && dragSlot?.list === listName ? dragSlot.index : null;
                    const slotIndex =
                      rawSlot !== null && draggedIdx >= 0 && (rawSlot === draggedIdx || rawSlot === draggedIdx + 1)
                        ? null
                        : rawSlot;
                    // Line position -> the index the server expects: among the dragged issue's board's
                    // issues in this list (not archived, not counting the dragged one), place it just
                    // above the first of them that sits below the line. Uses the full list, so hidden
                    // (filtered-out) issues don't throw the position off.
                    const positionAt = (slot: number) => {
                      const ownerCards =
                        clientBoards?.find((b) => b.cards.some((c) => c.id === dragCardId))?.cards || board.cards;
                      const full = ownerCards
                        .filter((c) => c.list === listName && !c.archived && c.id !== dragCardId)
                        .sort((a, b) => a.position - b.position);
                      const inFull = (id: string) => full.findIndex((f) => f.id === id);
                      const next = columnCards.slice(slot).find((c) => inFull(c.id) >= 0);
                      if (next) return inFull(next.id);
                      const prev = [...columnCards.slice(0, slot)].reverse().find((c) => inFull(c.id) >= 0);
                      return prev ? inFull(prev.id) + 1 : full.length;
                    };
                    // Every drop in this column lands at the line.
                    const dropHere = (e: DragEvent) => {
                      if (!dragCardId) {
                        void handleColumnDrop(e, listName); // "Move all" from another column
                        return;
                      }
                      if (slotIndex === null && rawSlot !== null) {
                        // Line hidden because the issue is already there: nothing to do.
                        e.preventDefault();
                        e.stopPropagation();
                        handleDragEnd();
                        return;
                      }
                      void handleCardDrop(e, listName, positionAt(slotIndex ?? columnCards.length));
                    };

                    return (
                      <motion.section
                        key={listName}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: colIdx * 0.05, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropTargetList !== listName) setDropTargetList(listName);
                          // Below the last card or in empty space: the slot goes at the end.
                          if (dragCardId && !(e.target as Element).closest?.("[data-drop-item]")) {
                            const end = columnCards.length;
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
                        onDrop={dropHere}
                        aria-label={`${listName} column`}
                        className={`${
                          activeMobileList === listName ? "flex" : "hidden md:flex"
                        } group/col w-full min-w-0 shrink-0 flex-col rounded-xl transition-[background-color,box-shadow] duration-200 md:w-[300px] md:[background:var(--col-bg)] xl:w-auto xl:min-w-[240px] xl:flex-1`}
                        style={
                          {
                            "--col-bg": isDropTarget
                              ? theme.soft
                              : dragCardId && draggedIdx < 0
                                ? `${theme.soft}80`
                                : UI.column,
                            boxShadow: isDropTarget
                              ? `0 0 0 2px ${theme.color}`
                              : dragCardId && draggedIdx < 0
                                ? `0 0 0 1.5px ${theme.color}55`
                                : undefined,
                          } as CSSProperties
                        }
                      >
                        <div
                          className="hidden h-1 rounded-t-xl md:block"
                          style={{ background: theme.color }}
                          aria-hidden
                        />
                        {/* Column header (phones use the tab bar above instead) */}
                        <div className="hidden items-center justify-between gap-2 px-3 pt-3 pb-2 md:flex">
                          {renamingList === listName ? (
                            <form
                              onSubmit={(e) => handleRenameList(e, listName)}
                              className="flex flex-1 gap-1.5"
                            >
                              <input
                                type="text"
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onBlur={() => setRenamingList(null)}
                                onKeyDown={(e) => e.key === "Escape" && setRenamingList(null)}
                                className="w-full rounded-md border-2 border-[#388BFF] bg-white px-2 py-1 text-sm font-semibold text-[#09090B] outline-none"
                                autoFocus
                              />
                            </form>
                          ) : (
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ background: theme.color }}
                              />
                              <div className="group/title relative min-w-0">
                                <h2
                                  onDoubleClick={() => {
                                    if (combined) return; // lists belong to one board
                                    setRenamingList(listName);
                                    setRenameValue(listName);
                                  }}
                                  title={combined ? listName : `${listName} · Double-click to rename`}
                                  className="-mx-1 cursor-text truncate rounded-md px-1 py-0.5 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 group-hover/title:bg-white/80"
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
                                key={columnCards.length}
                                initial={{ scale: 1.4 }}
                                animate={{ scale: 1 }}
                                className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                                style={{ background: "white", color: theme.text }}
                              >
                                {columnCards.length}
                              </motion.span>
                              {isDoneCol && columnCards.length > 0 && (
                                <CheckCircle2 size={16} style={{ color: theme.color }} />
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-0.5 opacity-70 transition group-hover/col:opacity-100">
                            {columnCards.length > 0 && !combined && (
                              <button
                                type="button"
                                draggable
                                onDragStart={(e) => handleListDragStart(e, listName)}
                                onDragEnd={handleDragEnd}
                                title={`Drag onto another column to move all ${columnCards.length} issues`}
                                aria-label={`Move all issues in ${listName}`}
                                className="hidden h-7 cursor-grab items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-[#52525B] transition hover:bg-white active:cursor-grabbing md:flex"
                              >
                                <GripVertical size={15} />
                                <span className="hidden 2xl:inline">Move all</span>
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
                            {!combined && !(DEFAULT_LISTS as readonly string[]).includes(listName) && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  const msg =
                                    columnCards.length > 0
                                      ? `Delete custom list "${listName}"? Its ${columnCards.length} task(s) will be moved to "${lists[0]}".`
                                      : `Delete custom list "${listName}"?`;
                                  if (window.confirm(msg)) {
                                    void mutateBoard({ action: "delete_list", name: listName });
                                  }
                                }}
                                title={`Delete list "${listName}"`}
                                aria-label={`Delete list ${listName}`}
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#C9372C] transition hover:bg-[#FFECEB] disabled:opacity-50"
                              >
                                <Trash2 size={15} />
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

                        {/* Cards */}
                        <div className="flex min-h-[72px] flex-col gap-2.5 pb-1 md:gap-2 md:px-2">
                          <AnimatePresence initial={false}>
                            {columnCards.map((card, cardIdx) => (
                              <BoardCardTile
                                key={card.id}
                                card={card}
                                cardKey={cardKeyMap.get(card.id) || ""}
                                projectName={combined ? boardNameOfCard.get(card.id) : undefined}
                                today={today}
                                isDone={isDoneCol}
                                index={cardIdx}
                                draggable={staff || card.clientEditable !== false}
                                isDragging={dragCardId === card.id}
                                showDropLine={false}
                                dropLine={
                                  slotIndex === cardIdx
                                    ? "before"
                                    : slotIndex === columnCards.length && cardIdx === columnCards.length - 1
                                      ? "after"
                                      : null
                                }
                                dropColor={theme.color}
                                columnColor={theme.color}
                                onOpen={() => openCard(card.id)}
                                footerAction={
                                  (staff || card.clientEditable !== false) && !card.archived ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setMoveSheetCardId(card.id);
                                      }}
                                      onKeyDown={(e) => e.stopPropagation()}
                                      aria-label={`Move ${cardKeyMap.get(card.id) || "issue"} to another list`}
                                      className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 text-[11px] font-semibold text-[#52525B] transition active:scale-95 md:hidden"
                                    >
                                      <ArrowRightLeft size={12} />
                                      Move
                                    </button>
                                  ) : undefined
                                }
                                onDragStart={(e) => handleCardDragStart(e, card.id)}
                                onDragEnd={handleDragEnd}
                                onDragOver={(e) => {
                                  if (!dragCardId) return;
                                  e.preventDefault();
                                  if (dragCardId === card.id) {
                                    if (dragSlot) setDragSlot(null); // over itself: it wouldn't move
                                    return;
                                  }
                                  // Top half: slot before this card. Bottom half: after it.
                                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                  const index = cardIdx + (e.clientY > r.top + r.height / 2 ? 1 : 0);
                                  if (dragSlot?.list !== listName || dragSlot.index !== index) {
                                    setDragSlot({ list: listName, index });
                                  }
                                }}
                                onDrop={dropHere}
                              />
                            ))}
                          </AnimatePresence>
                          {columnCards.length === 0 && slotIndex === 0 && (
                            <div aria-hidden className="pointer-events-none flex items-center">
                              <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
                              <span className="h-[3px] flex-1 rounded-full bg-[#18181B]" />
                              <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
                            </div>
                          )}

                          {columnCards.length === 0 && addingInList !== listName && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#E4E4E7] px-3 py-6 text-center"
                            >
                              <Inbox size={22} className="text-[#B3B9C4]" />
                              <p className="mt-1.5 text-sm text-[#71717A]">
                                {filtersActive ? (
                                  "No matching issues"
                                ) : (
                                  <>
                                    <span className="md:hidden">No issues here yet</span>
                                    <span className="hidden md:inline">Drop issues here</span>
                                  </>
                                )}
                              </p>
                            </motion.div>
                          )}
                        </div>

                        {/* Quick add */}
                        <div className="py-2 md:p-2">
                          <AnimatePresence mode="wait" initial={false}>
                            {addingInList === listName ? (
                              <motion.form
                                key="form"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 6 }}
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  if (!newTitle.trim()) return;
                                  startCreateIn(listName);
                                }}
                                className="space-y-2"
                              >
                                <textarea
                                  value={newTitle}
                                  onChange={(e) => setNewTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                      e.preventDefault();
                                      if (!newTitle.trim()) return;
                                      startCreateIn(listName);
                                    }
                                    if (e.key === "Escape") setAddingInList(null);
                                  }}
                                  placeholder="Enter title, then edit details…"
                                  rows={2}
                                  className="w-full resize-none rounded-lg border-2 border-[#388BFF] bg-white px-3 py-2 text-sm text-[#09090B] shadow-sm outline-none placeholder:text-[#A1A1AA]"
                                  autoFocus
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="submit"
                                    disabled={!newTitle.trim()}
                                    className="cursor-pointer rounded-lg bg-[#18181B] px-3.5 py-1.5 text-sm font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Continue →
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
                                  <span className="ml-auto hidden text-xs text-[#71717A] sm:inline">
                                    Enter for details
                                  </span>
                                </div>
                              </motion.form>
                            ) : (
                              <motion.button
                                key="btn"
                                type="button"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => {
                                  setAddingInList(listName);
                                  setNewTitle("");
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#52525B] transition hover:bg-[#E4E4E7]/70 hover:text-[#09090B]"
                              >
                                <Plus size={17} />
                                Create issue
                              </motion.button>
                            )}
                          </AnimatePresence>
                        </div>
                      </motion.section>
                    );
                  })}

                </div>
              </LayoutGroup>

              <QuickMoveDock
                active={Boolean(dragCardId)}
                lists={lists}
                currentList={
                  dragCardId
                    ? scopeCards.find((c) => c.id === dragCardId)?.list ?? null
                    : null
                }
                getTheme={listTheme}
                onMoveTo={(targetList) => {
                  if (!dragCardId) return;
                  const cardId = dragCardId;
                  handleDragEnd();
                  if (!canMoveTo(cardId, targetList)) return;
                  optimisticMoveCard(cardId, targetList);
                  void mutateCard({ action: "move", cardId, list: targetList });
                }}
              />

              {/* ===================== DASHBOARD BELOW BOARD ===================== */}
              <button
                type="button"
                onClick={() => setMobileActivityOpen((v) => !v)}
                aria-expanded={mobileActivityOpen}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 text-left md:hidden"
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
                  <Activity size={16} className="text-[#71717A]" />
                  Activity & comments
                </span>
                <ChevronDown
                  size={18}
                  className={`text-[#71717A] transition-transform ${mobileActivityOpen ? "rotate-180" : ""}`}
                />
              </button>
              <div className={`${mobileActivityOpen ? "grid" : "hidden"} grid-cols-1 gap-5 md:grid lg:grid-cols-12`}>
                {/* Activity */}
                <Panel className="lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-3">
                    <div className="flex items-center gap-2">
                      <IconBadge color="#18181B" soft="#F4F4F5">
                        <Activity size={17} />
                      </IconBadge>
                      <h2 className="text-sm font-semibold text-[#09090B]">Activity</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBoardActivityNewest((v) => !v)}
                      className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[#52525B] transition hover:bg-[#F4F4F5]"
                    >
                      {boardActivityNewest ? "Newest first ↓" : "Oldest first ↑"}
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: "All", icon: <Layers size={15} /> },
                        {
                          id: "comments",
                          label: `Comments (${totalBoardComments})`,
                          icon: <MessageSquare size={15} />,
                        },
                        { id: "history", label: "History", icon: <History size={15} /> },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBoardActivityTab(t.id)}
                        className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          boardActivityTab === t.id
                            ? "text-white"
                            : "bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7]"
                        }`}
                      >
                        {boardActivityTab === t.id && (
                          <motion.span
                            layoutId="activity-pill"
                            transition={SPRING}
                            className="absolute inset-0 rounded-full bg-[#09090B]"
                          />
                        )}
                        <span className="relative">{t.icon}</span>
                        <span className="relative">{t.label}</span>
                      </button>
                    ))}
                  </div>

                  <div
                    className="mt-3 max-h-96 space-y-2 overflow-y-auto overscroll-contain pr-1"
                    data-lenis-prevent
                  >
                    {filteredBoardActivity.length === 0 ? (
                      <EmptyState icon={<Activity size={22} />} text="No activity in this tab yet." />
                    ) : (
                      filteredBoardActivity.slice(0, 40).map((item, i) => (
                        <motion.button
                          key={`${boardActivityTab}-${item.id}`}
                          type="button"
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: Math.min(i, 12) * 0.02 }}
                          onClick={() => setSelectedCardId(item.cardId)}
                          className="group flex w-full cursor-pointer items-start gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]/60 px-3 py-2.5 text-left transition hover:border-[#A1A1AA] hover:bg-white"
                        >
                          <Avatar name={item.actorName} size={28} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span className="font-semibold text-[#09090B]">{item.actorName}</span>
                                <span className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#52525B]">
                                  {item.kind === "comment"
                                    ? item.isReply
                                      ? "Replied"
                                      : "Comment"
                                    : "Update"}
                                </span>
                                <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#09090B]">
                                  {item.cardKey}
                                </span>
                                <span className="truncate text-[#71717A] group-hover:text-[#52525B]">
                                  {item.cardTitle}
                                </span>
                              </div>
                              <span className="shrink-0 text-[11px] tabular-nums text-[#71717A]">
                                {formatTime(item.timestamp)}
                              </span>
                            </div>
                            <p
                              className={`mt-1.5 whitespace-pre-wrap text-xs leading-relaxed ${
                                item.kind === "comment"
                                  ? "rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-[#09090B]"
                                  : "text-[#52525B]"
                              }`}
                            >
                              {item.text}
                            </p>
                          </div>
                        </motion.button>
                      ))
                    )}
                  </div>
                </Panel>

                {/* Right column */}
                <div className="space-y-5 lg:col-span-5">
                  <Panel>
                    <div className="flex items-center gap-4">
                      <ProgressRing pct={completionPct} />
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-[#09090B]">Project health</h2>
                        <p className="text-sm text-[#71717A]">
                          {doneCount} of {activeCards.length} issues complete
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <MiniStat
                        label="Open"
                        value={activeCards.length - doneCount}
                        color="#2563EB"
                        soft="#EFF6FF"
                        active={clientPane === "total"}
                        onClick={() => {
                          setPaneSearch("");
                          setClientPane((p) => (p === "total" ? null : "total"));
                        }}
                      />
                      <MiniStat
                        label="Done"
                        value={doneCount}
                        color="#16A34A"
                        soft="#F0FDF4"
                        active={clientPane === "completed"}
                        onClick={() => {
                          setPaneSearch("");
                          setClientPane((p) => (p === "completed" ? null : "completed"));
                        }}
                      />
                      <MiniStat
                        label="Overdue"
                        value={filterCounts.overdue}
                        color="#DC2626"
                        soft="#FEF2F2"
                        active={clientPane === "overdue"}
                        onClick={() => {
                          setPaneSearch("");
                          setClientPane((p) => (p === "overdue" ? null : "overdue"));
                        }}
                      />
                    </div>
                  </Panel>

                  <Panel>
                    <div className="flex items-center gap-2 border-b border-[#E4E4E7] pb-3">
                      <IconBadge color="#52525B" soft="#F4F4F5">
                        <Clock size={17} />
                      </IconBadge>
                      <h3 className="text-sm font-semibold text-[#09090B]">Upcoming due dates</h3>
                    </div>
                    <div className="mt-2 max-h-56 space-y-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
                      {activeCards.filter((c) => c.dueDate || c.dueLabel).length === 0 ? (
                        <EmptyState
                          icon={<Clock size={22} />}
                          text="No due dates yet. Open any issue to set one."
                        />
                      ) : (
                        activeCards
                          .filter((c) => c.dueDate || c.dueLabel)
                          .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"))
                          .map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setSelectedCardId(c.id)}
                              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#FAFAFA]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <PriorityIcon priority={c.priority} />
                                <span className="shrink-0 text-xs font-semibold text-[#71717A]">
                                  {cardKeyMap.get(c.id)}
                                </span>
                                <span className="truncate text-sm font-medium text-[#09090B]">{c.title}</span>
                              </div>
                              <DueChip
                                dueDate={c.dueDate}
                                dueLabel={c.dueLabel}
                                today={today}
                                isDone={c.list === doneList}
                              />
                            </button>
                          ))
                      )}
                    </div>
                  </Panel>
                </div>
              </div>
            </div>
          )}

          {/* =========================== VIEW: ISSUES =========================== */}
          {view === "issues" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:col-span-4 lg:max-h-[78vh] lg:overflow-y-auto lg:overscroll-contain" data-lenis-prevent>
                <p className="px-2.5 pt-1.5 pb-2 text-[12px] text-[#71717A]">
                  <span className="font-medium tabular-nums text-[#27272A]">{openVisibleCards.length}</span>{" "}
                  {openVisibleCards.length === 1 ? "issue" : "issues"}
                </p>
                {openVisibleCards.length === 0 ? (
                  <EmptyState icon={<Search size={22} />} text="No matching issues." />
                ) : (
                  <div className="space-y-0.5">
                    {openVisibleCards.map((c, i) => {
                      const isActive = activeIssue?.id === c.id;
                      const theme = listTheme(c.list);
                      const commentCount = c.comments?.length || 0;
                      return (
                        <motion.button
                          key={c.id}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.28, delay: Math.min(i, 14) * 0.025, ease: [0.16, 1, 0.3, 1] }}
                          onClick={() => {
                            setActiveIssueId(c.id);
                            // Phones/tablets have no room for the side-by-side detail: open the issue panel.
                            if (window.matchMedia("(max-width: 1023px)").matches) setSelectedCardId(c.id);
                          }}
                          aria-current={isActive ? "true" : undefined}
                          className={`group relative w-full cursor-pointer overflow-hidden rounded-lg px-3 py-2.5 text-left transition-colors duration-150 ${
                            isActive ? "" : "hover:bg-[#F7F9FC]"
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="issue-active"
                              transition={SPRING}
                              className="absolute inset-0 rounded-lg bg-[#EFF4FF] ring-1 ring-[#C7D7FE] ring-inset"
                            />
                          )}
                          {/* Status-coloured accent: always on for the open issue, grows in on hover */}
                          <span
                            aria-hidden
                            className={`absolute inset-y-2 left-0 w-[3px] rounded-r-full transition-transform duration-200 ease-out ${
                              isActive ? "scale-y-100" : "scale-y-0 group-hover:scale-y-100"
                            }`}
                            style={{ background: theme.color }}
                          />
                          <div className="relative flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium tabular-nums text-[#71717A]">
                              <PriorityIcon priority={c.priority} size={13} />
                              {cardKeyMap.get(c.id)}
                            </span>
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium"
                              style={{
                                background: theme.soft,
                                color: theme.text,
                                boxShadow: `inset 0 0 0 1px ${theme.color}40`,
                              }}
                            >
                              <span className="h-1.5 w-1.5 rounded-full" style={{ background: theme.color }} />
                              {c.list}
                            </span>
                          </div>
                          <p
                            className={`relative mt-1.5 truncate text-[13.5px] leading-snug font-medium transition-colors duration-150 ${
                              isActive ? "text-[#1D4ED8]" : "text-[#18181B] group-hover:text-[#2563EB]"
                            }`}
                          >
                            {c.title}
                          </p>
                          <div className="relative mt-2 flex items-center justify-between gap-2 text-[12px]">
                            <span
                              className={`flex min-w-0 items-center gap-1.5 ${
                                c.assignee ? "text-[#52525B]" : "text-[#A1A1AA]"
                              }`}
                            >
                              {c.assignee ? (
                                <>
                                  <Avatar name={c.assignee.name} size={18} />
                                  <span className="truncate">{c.assignee.name}</span>
                                </>
                              ) : (
                                "Unassigned"
                              )}
                            </span>
                            <span className="flex shrink-0 items-center gap-2.5">
                              {(c.dueDate || c.dueLabel) && (
                                <DueChip
                                  dueDate={c.dueDate || null}
                                  dueLabel={c.dueLabel}
                                  today={today}
                                  isDone={c.list.toLowerCase() === "done"}
                                />
                              )}
                              <span
                                className={`flex items-center gap-1 tabular-nums ${
                                  commentCount > 0 ? "text-[#52525B]" : "text-[#C4C4CC]"
                                }`}
                                title={`${commentCount} ${commentCount === 1 ? "comment" : "comments"}`}
                              >
                                <MessageSquare size={13} /> {commentCount}
                              </span>
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="hidden rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-sm lg:col-span-8 lg:block">
                {activeIssue ? (
                  <CardDetailPanel
                    key={activeIssue.id + activeIssue.updatedAt}
                    card={activeIssue}
                    boardId={board.boardId}
                    clientName={board.clientName}
                    ticketKey={cardKeyMap.get(activeIssue.id)}
                    highlightCommentId={highlightCommentId}
                    lists={lists}
                    assignableUsers={assignableUsers}
                    userRole={user.role}
                    saving={saving}
                    onMutate={mutateCard}
                    moveTargets={staff ? availableBoards : undefined}
                    onMoveToBoard={(toBoardId) => moveCardToBoard(activeIssue.id, toBoardId)}
                  />
                ) : (
                  <EmptyState
                    icon={<ListTodo size={22} />}
                    text="Select an issue from the list, or press C to create one."
                  />
                )}
              </div>
            </motion.div>
          )}

          {/* =========================== VIEW: REPORTS =========================== */}
          {teamReports && (() => {
            const reportBoards = data.allBoards && data.allBoards.length > 0
              ? data.allBoards
              : [{ boardId: board.boardId, clientName: board.clientName, lists, cards: board.cards }];
            const tickets = reportBoards.flatMap((b) => {
              const prefix = b.boardId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "TASK";
              return b.cards.map((c, idx) => ({
                ...c,
                boardId: b.boardId,
                clientName: b.clientName,
                ticketKey: `${prefix}-${idx + 1}`,
              }));
            });
            return (
              <TeamReportsView
                userId={user.id}
                today={today}
                tickets={tickets.filter((t) => !t.archived)}
                boards={reportBoards.map((b) => {
                  const bLists = b.lists.length ? b.lists : [...DEFAULT_LISTS];
                  const bDone = bLists.find((l) => /done|complete|resolved|closed/i.test(l)) || "Done";
                  const live = b.cards.filter((c) => !c.archived);
                  return {
                    boardId: b.boardId,
                    clientName: b.clientName,
                    lists: bLists,
                    totalCards: live.length,
                    completedCards: live.filter((c) => c.list === bDone).length,
                    overdueCards: live.filter((c) => c.dueDate && c.dueDate < today && c.list !== bDone).length,
                  };
                })}
                onSelectTicket={(t) => switchBoard(t.boardId, t.id)}
                onJumpToIssues={(opts) => {
                  setSearch("");
                  setQuickFilter(
                    opts?.onlyOverdue
                      ? "overdue"
                      : opts?.assignee === "__unassigned__"
                        ? "unassigned"
                        : opts?.assignee === user.id
                          ? "mine"
                          : "all"
                  );
                  if (opts?.boardId) {
                    setBoardScope("board");
                    switchBoard(opts.boardId);
                  } else {
                    setBoardScope("all");
                  }
                  setView("issues");
                }}
              />
            );
          })()}

          {view === "summary" && !teamReports && (() => {
            const statusCounts = lists.map((l) => ({
              label: l,
              count: activeCards.filter((c) => c.list === l).length,
              color: listTheme(l).color,
            }));

            const openActiveCards = activeCards.filter((c) => c.list !== doneList);
            const priorityCounts = (["Urgent", "High", "Medium", "Low"] as const).map((p) => ({
              label: p,
              count: openActiveCards.filter((c) => (c.priority || "Medium") === p).length,
              color: PRIORITY[p].color,
            }));
            const inProgressList =
              lists.find((l) => l.toLowerCase() === "in progress") || lists[1] || lists[0];
            const inProgressCount = activeCards.filter((c) => c.list === inProgressList).length;

            return (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard
                    icon={<Layers size={16} />}
                    label="Active issues"
                    value={activeCards.length - doneCount}
                    color="#2563EB"
                    active={clientPane === "total"}
                    onClick={() => {
                      setPaneSearch("");
                      setClientPane((p) => (p === "total" ? null : "total"));
                    }}
                  />
                  <StatCard
                    icon={<Clock size={16} />}
                    label="In progress"
                    value={inProgressCount}
                    color="#D97706"
                    active={clientPane === "in_progress"}
                    onClick={() => {
                      setPaneSearch("");
                      setClientPane((p) => (p === "in_progress" ? null : "in_progress"));
                    }}
                  />
                  <StatCard
                    icon={<CheckCircle2 size={16} />}
                    label="Completed"
                    value={doneCount}
                    color="#16A34A"
                    active={clientPane === "completed"}
                    onClick={() => {
                      setPaneSearch("");
                      setClientPane((p) => (p === "completed" ? null : "completed"));
                    }}
                  />
                  <StatCard
                    icon={<AlarmClock size={16} />}
                    label="Overdue"
                    value={filterCounts.overdue}
                    color="#DC2626"
                    active={clientPane === "overdue"}
                    onClick={() => {
                      setPaneSearch("");
                      setClientPane((p) => (p === "overdue" ? null : "overdue"));
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Pie Chart: Issues by status */}
                  {(() => {
                    const total = activeCards.length;
                    let acc = 0;
                    const stops = statusCounts
                      .filter((s) => s.count > 0)
                      .map((s) => {
                        const start = (acc / (total || 1)) * 360;
                        acc += s.count;
                        const end = (acc / (total || 1)) * 360;
                        return `${s.color} ${start}deg ${end}deg`;
                      });
                    const bg =
                      total > 0 && stops.length > 0
                        ? `conic-gradient(${stops.join(", ")})`
                        : "#F4F4F5";

                    return (
                      <Panel>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <IconBadge>
                              <ChartColumn size={16} />
                            </IconBadge>
                            <h2 className="text-sm font-semibold text-[#09090B]">Issues by status</h2>
                          </div>
                          <span className="text-xs tabular-nums text-[#71717A]">
                            Total {total}
                          </span>
                        </div>

                        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
                          <div className="relative h-40 w-40 shrink-0 rounded-full" style={{ background: bg }}>
                            <div className="absolute inset-7 flex flex-col items-center justify-center rounded-full bg-white shadow-2xs">
                              <span className="text-2xl font-semibold tabular-nums text-[#09090B]">
                                {total}
                              </span>
                              <span className="text-[11px] text-[#71717A]">issues</span>
                            </div>
                          </div>

                          <div className="w-full flex-1 space-y-1.5">
                            {statusCounts.map((s) => {
                              const pct = Math.round((s.count / (total || 1)) * 100);
                              const paneKey = `status:${s.label}` as const;
                              const isSelected = clientPane === paneKey;
                              return (
                                <button
                                  key={s.label}
                                  type="button"
                                  onClick={() => {
                                    setPaneSearch("");
                                    setClientPane((prev) => (prev === paneKey ? null : paneKey));
                                  }}
                                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs transition hover:bg-[#F4F4F5] ${
                                    isSelected ? "bg-[#F4F4F5] font-semibold" : ""
                                  }`}
                                >
                                  <span className="flex items-center gap-2 font-medium text-[#09090B]">
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                                      style={{ background: s.color }}
                                    />
                                    {s.label}
                                  </span>
                                  <span className="tabular-nums text-[#52525B]">
                                    <strong className="font-semibold text-[#09090B]">{s.count}</strong>{" "}
                                    <span className="text-[#71717A]">({pct}%)</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </Panel>
                    );
                  })()}

                  {/* Pie Chart: Issues by priority */}
                  {(() => {
                    const total = openActiveCards.length;
                    let acc = 0;
                    const stops = priorityCounts
                      .filter((p) => p.count > 0)
                      .map((p) => {
                        const start = (acc / (total || 1)) * 360;
                        acc += p.count;
                        const end = (acc / (total || 1)) * 360;
                        return `${p.color} ${start}deg ${end}deg`;
                      });
                    const bg =
                      total > 0 && stops.length > 0
                        ? `conic-gradient(${stops.join(", ")})`
                        : "#F4F4F5";

                    return (
                      <Panel>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <IconBadge>
                              <TrendingUp size={16} />
                            </IconBadge>
                            <h2 className="text-sm font-semibold text-[#09090B]">Issues by priority</h2>
                          </div>
                          <span className="text-xs tabular-nums text-[#71717A]">
                            Open {total}
                          </span>
                        </div>

                        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
                          <div className="relative h-40 w-40 shrink-0 rounded-full" style={{ background: bg }}>
                            <div className="absolute inset-7 flex flex-col items-center justify-center rounded-full bg-white shadow-2xs">
                              <span className="text-2xl font-semibold tabular-nums text-[#09090B]">
                                {total}
                              </span>
                              <span className="text-[11px] text-[#71717A]">open</span>
                            </div>
                          </div>

                          <div className="w-full flex-1 space-y-1.5">
                            {priorityCounts.map((p) => {
                              const pct = Math.round((p.count / (total || 1)) * 100);
                              const paneKey = `priority:${p.label}` as const;
                              const isSelected = clientPane === paneKey;
                              return (
                                <button
                                  key={p.label}
                                  type="button"
                                  onClick={() => {
                                    setPaneSearch("");
                                    setClientPane((prev) => (prev === paneKey ? null : paneKey));
                                  }}
                                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs transition hover:bg-[#F4F4F5] ${
                                    isSelected ? "bg-[#F4F4F5] font-semibold" : ""
                                  }`}
                                >
                                  <span className="flex items-center gap-2 font-medium text-[#09090B]">
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                                      style={{ background: p.color }}
                                    />
                                    <PriorityIcon priority={p.label} size={13} />
                                    {p.label}
                                  </span>
                                  <span className="tabular-nums text-[#52525B]">
                                    <strong className="font-semibold text-[#09090B]">{p.count}</strong>{" "}
                                    <span className="text-[#71717A]">({pct}%)</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </Panel>
                    );
                  })()}
                </div>
              </motion.div>
            );
          })()}
        </main>
      </div>

      {/* ============================ CREATE MODAL ============================ */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#091E42]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowCreateModal(false);
            }}
          >
            <motion.form
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              onSubmit={(e) => handleCreateCard(e, createList)}
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-issue-title"
              data-lenis-prevent
              className="max-h-[92vh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <IconBadge color="#18181B" soft="#F4F4F5">
                    <Plus size={18} />
                  </IconBadge>
                  <h2 id="create-issue-title" className="text-base font-semibold text-[#09090B]">
                    Create issue
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  aria-label="Close"
                  className="cursor-pointer rounded-lg p-2 text-[#52525B] transition hover:bg-[#F4F4F5]"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-5 px-6 py-5">
                <Field label="Summary" required>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="What needs to be done?"
                    required
                    autoFocus
                    className={`${inputClass} text-base`}
                  />
                </Field>

                <Field label="Description">
                  <DescriptionEditor value={newDesc} onChange={setNewDesc} />
                </Field>

                {clientBoards && (
                  <Field label="Board">
                    <select
                      value={board.boardId}
                      onChange={async (e) => {
                        // Load the chosen board so its lists and people fill the form.
                        setNewAssigneeId("");
                        const loaded = await loadBoard(e.target.value);
                        const ls = loaded?.board?.lists?.length ? loaded.board.lists : [...DEFAULT_LISTS];
                        if (!ls.includes(createList)) setCreateList(ls[0]);
                      }}
                      className={inputClass}
                    >
                      {clientBoards.map((b) => (
                        <option key={b.boardId} value={b.boardId}>
                          {b.clientName}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Status">
                    <select value={createList} onChange={(e) => setCreateList(e.target.value)} className={inputClass}>
                      {boardLists.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Assignee">
                    <select value={newAssigneeId} onChange={(e) => setNewAssigneeId(e.target.value)} className={inputClass}>
                      <option value="">Unassigned</option>
                      {groupByRole(assignableUsers).map((g) => (
                        <optgroup key={g.role} label={g.label}>
                          {g.people.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({roleLabelOf(u.role)})
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field label="Priority">
                  <div className="grid grid-cols-4 gap-2">
                    {(["Low", "Medium", "High", "Urgent"] as const).map((p) => {
                      const meta = PRIORITY[p];
                      const active = newPriority === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setNewPriority(p);
                            if (staff && !newDueTouched) {
                              setNewDueDate(defaultDueForPriority(p));
                            }
                          }}
                          aria-pressed={active}
                          className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border-2 px-2 py-2 text-sm font-semibold transition"
                          style={
                            active
                              ? { borderColor: meta.color, background: meta.soft, color: meta.color }
                              : { borderColor: UI.line, color: UI.ink2 }
                          }
                        >
                          <meta.Icon size={16} strokeWidth={2.75} style={{ color: meta.color }} />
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
                      value={newDueDate}
                      onChange={(e) => {
                        setNewDueDate(e.target.value);
                        setNewDueTouched(true);
                      }}
                      className={inputClass}
                    />
                    {staff && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {dueQuickPicks().map((pick) => {
                          const active = newDueDate === pick.value;
                          return (
                            <button
                              key={pick.label}
                              type="button"
                              onClick={() => {
                                setNewDueDate(pick.value);
                                setNewDueTouched(true);
                              }}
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
                        {newDueDate && (
                          <button
                            type="button"
                            onClick={() => {
                              setNewDueDate("");
                              setNewDueTouched(true);
                            }}
                            className="cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#DC2626]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    )}
                  </Field>
                  <Field label="Milestone name">
                    <input
                      type="text"
                      value={newDueLabel}
                      onChange={(e) => setNewDueLabel(e.target.value)}
                      placeholder="e.g. UAT, Launch"
                      className={inputClass}
                    />
                  </Field>
                </div>

                {staff && (
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border-2 border-[#E4E4E7] px-4 py-3 transition hover:bg-[#FAFAFA]">
                    <span>
                      <span className="block text-sm font-semibold text-[#09090B]">Client can edit</span>
                      <span className="block text-xs text-[#71717A]">
                        Turn off to lock this issue for the client.
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={newClientEditable}
                      onChange={(e) => setNewClientEditable(e.target.checked)}
                      className="h-5 w-5 cursor-pointer accent-[#18181B]"
                    />
                  </label>
                )}
              </div>

              <div className="sticky bottom-0 flex items-center justify-between gap-2 border-t border-[#E4E4E7] bg-white px-6 py-4">
                <span className="hidden text-xs text-[#71717A] sm:inline">
                  Tip: press <kbd className="rounded border border-[#E4E4E7] px-1 font-semibold">C</kbd> anywhere to create
                </span>
                <div className="ml-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold text-[#52525B] transition hover:bg-[#F4F4F5]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !newTitle.trim()}
                    className="cursor-pointer rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? "Creating…" : "Create issue"}
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Summary Side Pane */}
      <AnimatePresence>
        {clientPane !== null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setClientPane(null)}
              className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Task details"
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
            >
              {(() => {
                const sourceBoards =
                  view === "dashboard" && !isAdmin && data.allBoards && data.allBoards.length > 0
                    ? data.allBoards
                    : [{ boardId: board.boardId, clientName: board.clientName, lists, cards: board.cards }];

                const entries = sourceBoards.flatMap((b) => {
                  const bLists = b.lists.length ? b.lists : [...DEFAULT_LISTS];
                  const bDoneList = bLists.find((l) => l.toLowerCase() === "done") || "Done";
                  const bInProgList =
                    bLists.find((l) => l.toLowerCase() === "in progress") || bLists[1] || bLists[0];
                  const prefix =
                    b.boardId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "TASK";
                  return b.cards
                    .map((c, idx) => ({ card: c, key: `${prefix}-${idx + 1}`, b }))
                    .filter((x) => !x.card.archived)
                    .map((x) => ({
                      ...x,
                      isDone: x.card.list === bDoneList,
                      isInProgress: x.card.list === bInProgList,
                      isOverdue: Boolean(
                        x.card.dueDate && x.card.dueDate < today && x.card.list !== bDoneList
                      ),
                    }));
                });

                const statusFilterName = clientPane.startsWith("status:")
                  ? clientPane.slice("status:".length)
                  : null;
                const boardFilterId = clientPane.startsWith("board:") ? clientPane.slice("board:".length) : null;
                const boardFilter = boardFilterId ? sourceBoards.find((b) => b.boardId === boardFilterId) || null : null;
                const priorityFilterName = clientPane.startsWith("priority:")
                  ? (clientPane.slice("priority:".length) as "Urgent" | "High" | "Medium" | "Low")
                  : null;

                const filtered = entries.filter((e) => {
                  if (clientPane === "total" && e.isDone) return false;
                  if (clientPane === "in_progress" && !e.isInProgress) return false;
                  if (clientPane === "completed" && !e.isDone) return false;
                  if (clientPane === "overdue" && !e.isOverdue) return false;
                  if (statusFilterName !== null && e.card.list !== statusFilterName) return false;
                  if (boardFilterId !== null && e.b.boardId !== boardFilterId) return false;
                  if (
                    priorityFilterName !== null &&
                    (e.isDone || (e.card.priority || "Medium") !== priorityFilterName)
                  ) {
                    return false;
                  }
                  const pq = paneSearch.trim().toLowerCase();
                  if (!pq) return true;
                  return `${e.key} ${e.card.title} ${e.b.clientName} ${e.card.list} ${e.card.assignee?.name || ""}`
                    .toLowerCase()
                    .includes(pq);
                });

                if (boardFilterId) filtered.sort((a, b) => Number(a.isDone) - Number(b.isDone));
                const boardDone = boardFilterId ? entries.filter((e) => e.b.boardId === boardFilterId && e.isDone).length : 0;
                const boardTotal = boardFilterId ? entries.filter((e) => e.b.boardId === boardFilterId).length : 0;

                const meta = boardFilterId
                  ? {
                      title: boardFilter?.clientName || "Board",
                      color: "#FFFFFF",
                      soft: avatarColor(boardFilter?.clientName || "Board"),
                      icon: (
                        <span className="text-[11px] font-bold">{initials(boardFilter?.clientName || "Board")}</span>
                      ),
                      subtitle: `${boardDone} of ${boardTotal} done (${
                        boardTotal ? Math.round((boardDone / boardTotal) * 100) : 0
                      }%)`,
                      openLabel: "Open this board",
                      onOpenFull: () => {
                        setClientPane(null);
                        setBoardScope("board");
                        setView("kanban");
                        switchBoard(boardFilterId);
                      },
                    }
                  : statusFilterName
                  ? {
                      title: `${statusFilterName} issues`,
                      color: listTheme(statusFilterName).text,
                      soft: listTheme(statusFilterName).soft,
                      icon: <ChartColumn size={15} />,
                      openLabel:
                        statusFilterName.toLowerCase() === "done"
                          ? "Open Kanban board"
                          : "Open all issues",
                      onOpenFull: () => {
                        setClientPane(null);
                        setView(statusFilterName.toLowerCase() === "done" ? "kanban" : "issues");
                      },
                    }
                  : priorityFilterName
                    ? {
                        title: `${priorityFilterName} priority`,
                        color: PRIORITY[priorityFilterName].color,
                        soft: PRIORITY[priorityFilterName].soft,
                        icon: <TrendingUp size={15} />,
                        openLabel: "Open all issues",
                        onOpenFull: () => {
                          setClientPane(null);
                          setView("issues");
                        },
                      }
                    : {
                        total: {
                          title: "Open tasks",
                          color: "#2563EB",
                          soft: "#EFF6FF",
                          icon: <Layers size={15} />,
                          openLabel: "Open all issues",
                          onOpenFull: () => {
                            setQuickFilter("all");
                            setAssigneeFilter([]);
                            setClientPane(null);
                            setView("issues");
                          },
                        },
                        in_progress: {
                          title: "In progress",
                          color: "#D97706",
                          soft: "#FFFBEB",
                          icon: <Clock size={15} />,
                          openLabel: "Open Kanban board",
                          onOpenFull: () => {
                            setClientPane(null);
                            setView("kanban");
                          },
                        },
                        completed: {
                          title: "Completed tasks",
                          color: "#16A34A",
                          soft: "#F0FDF4",
                          icon: <CheckCircle2 size={15} />,
                          openLabel: "Open Kanban board",
                          onOpenFull: () => {
                            setClientPane(null);
                            setView("kanban");
                          },
                        },
                        overdue: {
                          title: "Overdue tasks",
                          color: "#DC2626",
                          soft: "#FEF2F2",
                          icon: <AlarmClock size={15} />,
                          openLabel: "Open overdue issues",
                          onOpenFull: () => {
                            setQuickFilter("overdue");
                            setClientPane(null);
                            setView("issues");
                          },
                        },
                      }[clientPane as "total" | "in_progress" | "completed" | "overdue"];

                return (
                  <>
                    <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ background: meta.soft, color: meta.color }}
                        >
                          {meta.icon}
                        </span>
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="min-w-0">
                            <h2 className="truncate text-sm font-semibold text-[#09090B]">{meta.title}</h2>
                            {"subtitle" in meta && meta.subtitle && (
                              <p className="text-[11px] tabular-nums text-[#71717A]">{meta.subtitle}</p>
                            )}
                          </div>
                          <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold text-[#52525B] tabular-nums">
                            {filtered.length}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setClientPane(null)}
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
                          placeholder="Filter tasks…"
                          className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
                        />
                      </label>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
                      {filtered.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[#71717A]">
                          No matching tasks.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {filtered.map(({ card: c, key, b, isOverdue: overdue }) => {
                            const theme = listTheme(c.list);
                            return (
                              <button
                                key={`${b.boardId}:${c.id}`}
                                type="button"
                                onClick={() => {
                                  if (b.boardId === board.boardId) {
                                    setSelectedCardId(c.id);
                                  } else {
                                    setClientPane(null);
                                    void (async () => {
                                      setLoading(true);
                                      await loadBoard(b.boardId);
                                      setSelectedCardId(c.id);
                                    })();
                                  }
                                }}
                                className="w-full cursor-pointer rounded-xl border border-[#E4E4E7] bg-white p-3 text-left transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] font-semibold text-[#71717A]">
                                    {key} · {b.clientName}
                                  </span>
                                  <span
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                    style={{ background: theme.soft, color: theme.text }}
                                  >
                                    {c.list}
                                  </span>
                                </div>
                                <p className="mt-1 line-clamp-2 text-[13px] font-medium text-[#09090B]">
                                  {c.title}
                                </p>
                                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#71717A]">
                                  <span className="flex items-center gap-1.5 truncate">
                                    <PriorityIcon priority={c.priority} />
                                    {c.assignee ? (
                                      <span className="truncate">{c.assignee.name}</span>
                                    ) : (
                                      <span>Unassigned</span>
                                    )}
                                  </span>
                                  {c.dueDate && (
                                    <span
                                      className={`shrink-0 font-medium ${
                                        overdue ? "text-[#DC2626]" : "text-[#71717A]"
                                      }`}
                                    >
                                      {c.dueDate}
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
                        onClick={meta.onOpenFull}
                        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#27272A]"
                      >
                        {meta.openLabel} <ArrowRight size={13} />
                      </button>
                    </div>
                  </>
                );
              })()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Mobile "move to" sheet */}
      <AnimatePresence>
          {(() => {
            const moving = moveSheetCardId ? scopeCards.find((c) => c.id === moveSheetCardId) : null;
            if (!moving) return null;
            const owner = clientBoards?.find((b) => b.cards.some((c) => c.id === moving.id));
            const moveLists = owner ? (owner.lists.length ? owner.lists : [...DEFAULT_LISTS]) : boardLists;
            const close = () => setMoveSheetCardId(null);
            return (
              <div key="move-sheet" className="fixed inset-0 z-[70] md:hidden">
                <motion.div
                  className="absolute inset-0 bg-black/40"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={close}
                />
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Move issue"
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", stiffness: 420, damping: 38 }}
                  className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white pb-[max(env(safe-area-inset-bottom),12px)] shadow-2xl"
                >
                  <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#E4E4E7]" />
                  <div className="px-4 pb-2 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Move {cardKeyMap.get(moving.id)}
                    </p>
                    <p className="mt-0.5 truncate text-[15px] font-semibold text-[#09090B]">{moving.title}</p>
                  </div>
                  <ul className="max-h-[50dvh] overflow-y-auto px-2 pb-2">
                    {moveLists.map((listName) => {
                      const theme = listTheme(listName);
                      const current = moving.list === listName;
                      const n = activeCards.filter((c) => c.list === listName).length;
                      return (
                        <li key={listName}>
                          <button
                            type="button"
                            disabled={current}
                            onClick={async () => {
                              close();
                              optimisticMoveCard(moving.id, listName);
                              await mutateCard({ action: "move", cardId: moving.id, list: listName });
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] transition ${
                              current
                                ? "cursor-default bg-[#F4F4F5] font-semibold text-[#09090B]"
                                : "cursor-pointer font-medium text-[#27272A] active:bg-[#F4F4F5]"
                            }`}
                          >
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: theme.color }} />
                            <span className="flex-1">{listName}</span>
                            <span className="text-xs tabular-nums text-[#A1A1AA]">{n}</span>
                            {current && <Check size={16} className="text-[#09090B]" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="px-4 pt-1">
                    <button
                      type="button"
                      onClick={close}
                      className="h-11 w-full cursor-pointer rounded-xl border border-[#E4E4E7] text-[15px] font-medium text-[#52525B] active:bg-[#F4F4F5]"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </AnimatePresence>

      <AnimatePresence>
        {/* In the Issues view the detail sits beside the list on desktop; phones use this panel. */}
        {selectedCard && (
          <div className={view === "issues" ? "lg:hidden" : undefined}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => {
                setSelectedCardId(null);
                setHighlightCommentId(null);
              }}
              className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[1px]"
            />
            <motion.aside
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={selectedCard.title}
              initial={{ opacity: 0, x: 48 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 48 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-3xl flex-col overflow-y-auto overscroll-contain border-l border-[#E4E4E7] bg-white p-5 shadow-2xl sm:p-6"
            >
              <CardDetailPanel
                key={selectedCard.id + selectedCard.updatedAt}
                card={selectedCard}
                boardId={board.boardId}
                clientName={board.clientName}
                ticketKey={cardKeyMap.get(selectedCard.id)}
                highlightCommentId={highlightCommentId}
                lists={boardLists}
                assignableUsers={assignableUsers}
                userRole={user.role}
                saving={saving}
                onClose={() => {
                  setSelectedCardId(null);
                  setHighlightCommentId(null);
                }}
                onMutate={mutateCard}
                moveTargets={staff ? availableBoards : undefined}
                onMoveToBoard={(toBoardId) => moveCardToBoard(selectedCard.id, toBoardId)}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {showShareModal && (
        <BoardShareModal
          boardId={board.boardId}
          boardName={board.clientName}
          currentUserId={user.id}
          currentUserRole={user.role}
          onClose={() => setShowShareModal(false)}
          onMembersChanged={() => void loadBoard(board.boardId)}
        />
      )}

      {staff && showMcpModal && <ClaudeMcpModal onClose={() => setShowMcpModal(false)} />}

      {/* Saving toast */}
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
