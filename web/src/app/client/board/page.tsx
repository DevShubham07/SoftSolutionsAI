"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DragEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { CardDetailModal, CardDetailPanel } from "@/components/client/card-detail-modal";
import type { AssignableUser, BoardCard } from "@/lib/client-storage";

const DEFAULT_LISTS = ["To do", "In progress", "In review", "Done"] as const;

interface BoardResponse {
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin" | "client";
    boardId: string | null;
  };
  availableBoards: { boardId: string; clientName: string }[];
  assignableUsers: AssignableUser[];
  board: {
    boardId: string;
    clientName: string;
    updatedAt: string;
    lists: string[];
    cards: BoardCard[];
  };
}

type BoardView = "kanban" | "issues" | "summary";
type QuickFilter = "all" | "mine" | "unassigned" | "overdue";
type ActivityTab = "all" | "comments" | "history" | "worklog";

function formatMinutes(total: number): string {
  if (!total || total <= 0) return "";
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ""}` : `${m}m`;
}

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

export default function ClientBoardPage() {
  const router = useRouter();
  const [data, setData] = useState<BoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const [view, setView] = useState<BoardView>("kanban");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [mobileList, setMobileList] = useState<string>("To do");

  const [boardActivityTab, setBoardActivityTab] = useState<ActivityTab>("all");
  const [boardActivityNewest, setBoardActivityNewest] = useState(true);

  const [addingInList, setAddingInList] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createList, setCreateList] = useState("To do");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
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

  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dragSourceList, setDragSourceList] = useState<string | null>(null);
  const [dropTargetList, setDropTargetList] = useState<string | null>(null);

  const loadBoard = useCallback(
    async (boardId?: string) => {
      const query = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
      const res = await fetch(`/api/board${query}`, { credentials: "same-origin" });
      if (res.status === 401) {
        router.replace("/client");
        return;
      }
      if (!res.ok) {
        if (res.status === 404) {
          const authRes = await fetch("/api/login", { credentials: "same-origin" });
          const authJson = (await authRes.json().catch(() => ({}))) as {
            authenticated?: boolean;
            user?: { role?: string };
          };
          if (authJson.authenticated && authJson.user?.role === "admin") {
            router.replace("/client/admin");
            return;
          }
        }
        setLoading(false);
        return;
      }
      const json = (await res.json()) as BoardResponse;
      setData(json);
      setLoading(false);
    },
    [router]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialBoard = params.get("boardId") || undefined;
    const initialCard = params.get("cardId");
    const initialComment = params.get("commentId");
    void (async () => {
      await loadBoard(initialBoard);
      if (initialCard) {
        setSelectedCardId(initialCard);
        setActiveIssueId(initialCard);
      }
      if (initialComment) {
        setHighlightCommentId(initialComment);
      }
    })();
  }, [loadBoard]);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/login", { credentials: "same-origin" });
        const json = (await res.json()) as { authenticated?: boolean };
        if (!json?.authenticated) {
          router.replace("/client");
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

  async function mutateCard(payload: Record<string, unknown>) {
    if (!data) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          boardId: data.board.boardId,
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

  async function mutateBoard(payload: Record<string, unknown>) {
    if (!data) return;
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
      ...(data?.user.role === "admin" ? { clientEditable: newClientEditable } : {}),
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
  }

  async function handleColumnDrop(e: DragEvent, targetList: string) {
    e.preventDefault();
    setDropTargetList(null);

    if (dragCardId) {
      const cardId = dragCardId;
      setDragCardId(null);
      await mutateCard({ action: "move", cardId, list: targetList });
      return;
    }

    if (dragSourceList && dragSourceList !== targetList) {
      const sourceList = dragSourceList;
      setDragSourceList(null);
      await mutateCard({ action: "bulk_move", sourceList, targetList });
    }
  }

  async function handleCardDrop(e: DragEvent, targetList: string, targetPosition: number) {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetList(null);
    if (!dragCardId) return;
    const cardId = dragCardId;
    setDragCardId(null);
    await mutateCard({ action: "move", cardId, list: targetList, position: targetPosition });
  }

  async function handleLogout() {
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    router.replace("/client");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm text-[#42526E]">Loading workspace...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6">
        <p className="text-sm text-[#42526E]">Could not load board. Please sign in again.</p>
        <button
          type="button"
          onClick={() => router.replace("/client")}
          className="mt-4 cursor-pointer rounded-[3px] bg-[#0052CC] px-4 py-2 text-xs font-medium text-white"
        >
          Back to sign in
        </button>
      </div>
    );
  }

  const { user, board, availableBoards, assignableUsers } = data;
  const isAdmin = user.role === "admin";
  const lists = board.lists.length ? board.lists : [...DEFAULT_LISTS];
  const today = new Date().toISOString().slice(0, 10);
  const doneList = lists.find((l) => l.toLowerCase() === "done") || "Done";

  const keyPrefix =
    board.boardId
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 4)
      .toUpperCase() || "TASK";

  const cardKeyMap = new Map<string, string>();
  board.cards.forEach((c, idx) => cardKeyMap.set(c.id, `${keyPrefix}-${idx + 1}`));

  const q = search.trim().toLowerCase();
  const visibleCards = board.cards.filter((c) => {
    if (!showArchived && c.archived) return false;
    if (quickFilter === "mine" && c.assignee?.userId !== user.id) return false;
    if (quickFilter === "unassigned" && c.assignee) return false;
    if (quickFilter === "overdue" && !(c.dueDate && c.dueDate < today && c.list !== doneList)) {
      return false;
    }
    if (q) {
      const key = cardKeyMap.get(c.id) || "";
      const hay = `${key} ${c.title} ${c.description} ${c.dueLabel || ""} ${c.assignee?.name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const archivedCount = board.cards.filter((c) => c.archived).length;
  const activeMobileList = lists.includes(mobileList) ? mobileList : lists[0];
  const selectedCard = board.cards.find((c) => c.id === selectedCardId) || null;
  const activeIssue =
    visibleCards.find((c) => c.id === activeIssueId) || visibleCards[0] || null;

  const totalWorkMinutes = board.cards
    .filter((c) => !c.archived)
    .reduce(
      (sum, c) =>
        sum + (c.worklogs || []).reduce((wSum, w) => wSum + (w.timeSpentMinutes || 0), 0),
      0
    );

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
  };

  const allBoardActivity: BoardActivityItem[] = board.cards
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

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#172B4D]">
      {/* TOP JIRA-STYLE APP HEADER (sticky full-width) */}
      <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#DFE1E6] bg-white px-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-[#0052CC] text-[11px] font-bold text-white">
              S
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#172B4D]">
              SoftSolutionsAI
            </span>
          </div>

          <span className="hidden text-[#DFE1E6] sm:inline">|</span>

          <button
            type="button"
            onClick={() => {
              setCreateList(lists[0] || "To do");
              setShowCreateModal(true);
            }}
            className="cursor-pointer rounded-[3px] bg-[#0052CC] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#0747A6]"
          >
            + Create
          </button>

          {isAdmin && (
            <Link
              href="/client/admin"
              className="hidden rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:bg-[#EBECF0] sm:inline-block"
            >
              Admin Panel
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="w-36 rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1 text-xs text-[#172B4D] outline-none focus:border-[#4C9AFF] focus:bg-white sm:w-56"
          />

          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0052CC] text-[11px] font-semibold text-white">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="text-xs font-medium text-[#42526E]">{user.name}</span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-[3px] border border-[#DFE1E6] px-2.5 py-1 text-xs font-medium text-[#42526E] hover:bg-[#F4F5F7]"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* BODY: DOCKED LEFT SIDEBAR + MAIN CONTENT */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* STICKY DOCKED JIRA LEFT SIDEBAR */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#DFE1E6] bg-[#F4F5F7] lg:sticky lg:top-12 lg:h-[calc(100vh-3rem)] lg:w-60 lg:border-r lg:border-b-0">
          <div className="overflow-y-auto p-3">
            {/* Project Header */}
            <div className="flex items-center gap-2.5 px-2 py-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] bg-[#172B4D] text-[11px] font-bold text-white">
                {keyPrefix.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#172B4D]">{board.clientName}</p>
                <p className="text-[11px] text-[#5E6C84]">
                  {isAdmin ? "Admin Workspace" : "Software project"}
                </p>
              </div>
            </div>

            {isAdmin && availableBoards.length > 0 && (
              <div className="mt-2 px-1">
                <select
                  aria-label="Switch client board"
                  value={board.boardId}
                  onChange={(e) => {
                    setActiveIssueId(null);
                    loadBoard(e.target.value);
                  }}
                  className="w-full rounded-[3px] border border-[#DFE1E6] bg-white px-2 py-1.5 text-xs font-medium text-[#172B4D] outline-none"
                >
                  {availableBoards.map((b) => (
                    <option key={b.boardId} value={b.boardId}>
                      {b.clientName} ({b.boardId})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* PLANNING */}
            <p className="mt-5 px-2 text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
              Planning
            </p>
            <nav className="mt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => setView("kanban")}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[3px] px-2.5 py-2 text-left text-xs transition ${
                  view === "kanban"
                    ? "bg-[#E9F2FF] font-semibold text-[#0052CC]"
                    : "text-[#42526E] hover:bg-[#EBECF0]"
                }`}
              >
                <span>Kanban board</span>
                <span className="text-[11px] opacity-75">{lists.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setView("issues")}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[3px] px-2.5 py-2 text-left text-xs transition ${
                  view === "issues"
                    ? "bg-[#E9F2FF] font-semibold text-[#0052CC]"
                    : "text-[#42526E] hover:bg-[#EBECF0]"
                }`}
              >
                <span>Issues</span>
                <span className="text-[11px] opacity-75">{visibleCards.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setView("summary")}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[3px] px-2.5 py-2 text-left text-xs transition ${
                  view === "summary"
                    ? "bg-[#E9F2FF] font-semibold text-[#0052CC]"
                    : "text-[#42526E] hover:bg-[#EBECF0]"
                }`}
              >
                <span>Reports</span>
              </button>
            </nav>

            {/* QUICK FILTERS */}
            <p className="mt-5 px-2 text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
              Quick Filters
            </p>
            <div className="mt-1 space-y-0.5">
              {(
                [
                  { id: "all", label: "All issues" },
                  { id: "mine", label: "Assigned to me" },
                  { id: "unassigned", label: "Unassigned" },
                  { id: "overdue", label: "Overdue" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setQuickFilter(f.id)}
                  className={`w-full cursor-pointer rounded-[3px] px-2.5 py-1.5 text-left text-xs transition ${
                    quickFilter === f.id
                      ? "bg-[#DFE1E6] font-semibold text-[#172B4D]"
                      : "text-[#42526E] hover:bg-[#EBECF0]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#DFE1E6] p-3 text-[11px] text-[#5E6C84]">
            <p className="truncate font-medium text-[#172B4D]">{user.name}</p>
            <p className="capitalize">{user.role} · {board.boardId}</p>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="min-w-0 flex-1 bg-white p-5 lg:p-6">
          {/* Breadcrumb + Board Actions */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#5E6C84]">
                Projects / {board.clientName}
              </p>
              <h1 className="mt-0.5 text-xl font-semibold text-[#172B4D]">
                {view === "kanban"
                  ? "Kanban board"
                  : view === "issues"
                  ? "Issues"
                  : "Reports"}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAddingCustomList((v) => !v)}
                className="cursor-pointer rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-[#EBECF0]"
              >
                + Custom list
              </button>
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="cursor-pointer rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-3 py-1.5 text-xs font-medium text-[#42526E] hover:bg-[#EBECF0]"
              >
                {showArchived ? "Hide archived" : `Archived (${archivedCount})`}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg("")} className="cursor-pointer font-medium">
                Dismiss
              </button>
            </div>
          )}

          {addingCustomList && (
            <form
              onSubmit={handleAddCustomList}
              className="mb-4 flex flex-wrap items-center gap-2 rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] p-2.5"
            >
              <input
                type="text"
                value={customListName}
                onChange={(e) => setCustomListName(e.target.value)}
                placeholder="Custom list name (e.g. Blocked, QA, Client Approval)"
                maxLength={40}
                className="min-w-60 flex-1 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#4C9AFF]"
                autoFocus
              />
              <button
                type="submit"
                disabled={saving || !customListName.trim()}
                className="cursor-pointer rounded-[3px] bg-[#0052CC] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                Create list
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCustomList(false);
                  setCustomListName("");
                }}
                className="cursor-pointer rounded-[3px] border border-[#DFE1E6] bg-white px-3 py-1.5 text-xs text-[#42526E]"
              >
                Cancel
              </button>
            </form>
          )}

          {/* VIEW 1: KANBAN BOARD + DASHBOARD ACTIVITY PANEL */}
          {view === "kanban" && (
            <div className="space-y-6">
              {/* Mobile Column Switcher */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden">
                {lists.map((listName) => {
                  const count = visibleCards.filter((c) => c.list === listName).length;
                  const active = activeMobileList === listName;
                  return (
                    <button
                      key={listName}
                      type="button"
                      onClick={() => setMobileList(listName)}
                      className={`shrink-0 cursor-pointer rounded-[3px] px-3 py-1.5 text-xs font-medium ${
                        active
                          ? "bg-[#0052CC] text-white"
                          : "border border-[#DFE1E6] bg-[#F4F5F7] text-[#42526E]"
                      }`}
                    >
                      {listName} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Kanban Columns */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                {lists.map((listName) => {
                  const columnCards = visibleCards
                    .filter((c) => c.list === listName)
                    .sort((a, b) => a.position - b.position);
                  const isDropTarget = dropTargetList === listName;

                  return (
                    <div
                      key={listName}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetList !== listName) setDropTargetList(listName);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          setDropTargetList(null);
                        }
                      }}
                      onDrop={(e) => handleColumnDrop(e, listName)}
                      className={`${
                        activeMobileList === listName ? "flex" : "hidden md:flex"
                      } min-w-0 flex-col rounded-[4px] p-2.5 transition ${
                        isDropTarget
                          ? "bg-[#E9F2FF] ring-2 ring-[#4C9AFF]"
                          : "bg-[#F4F5F7]"
                      }`}
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                        {renamingList === listName ? (
                          <form onSubmit={(e) => handleRenameList(e, listName)} className="flex flex-1 gap-1">
                            <input
                              type="text"
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              className="w-full rounded-[3px] border border-[#4C9AFF] bg-white px-2 py-0.5 text-xs text-[#172B4D]"
                              autoFocus
                            />
                            <button
                              type="submit"
                              className="cursor-pointer rounded-[3px] bg-[#0052CC] px-2 py-0.5 text-[10px] text-white"
                            >
                              Save
                            </button>
                          </form>
                        ) : (
                          <div className="flex min-w-0 items-center gap-1.5">
                            <h2
                              onDoubleClick={() => {
                                setRenamingList(listName);
                                setRenameValue(listName);
                              }}
                              title="Double-click to rename list"
                              className="cursor-pointer truncate text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]"
                            >
                              {listName}
                            </h2>
                            <span className="rounded-full bg-[#DFE1E6] px-1.5 py-0.5 text-[10px] font-semibold text-[#42526E]">
                              {columnCards.length}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-1">
                          {columnCards.length > 0 && (
                            <button
                              type="button"
                              draggable
                              onDragStart={(e) => handleListDragStart(e, listName)}
                              onDragEnd={handleDragEnd}
                              title={`Drag to move all ${columnCards.length} tasks in "${listName}"`}
                              className="cursor-grab rounded-[3px] border border-[#DFE1E6] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#42526E] hover:bg-[#EBECF0] active:cursor-grabbing"
                            >
                              ⋮⋮ Move all
                            </button>
                          )}
                          {!(DEFAULT_LISTS as readonly string[]).includes(listName) && (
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
                              title={`Delete custom list "${listName}"`}
                              className="cursor-pointer rounded-[3px] border border-[#DFE1E6] bg-white px-1.5 py-0.5 text-[10px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>

                      {isDropTarget && dragSourceList && dragSourceList !== listName && (
                        <div className="mb-2 rounded-[3px] border border-dashed border-[#0052CC] bg-white px-2 py-1.5 text-center text-[11px] font-medium text-[#0052CC]">
                          Drop to move all tasks from &ldquo;{dragSourceList}&rdquo;
                        </div>
                      )}

                      <div className="flex flex-1 flex-col gap-2">
                        {columnCards.map((card, cardIdx) => {
                          const totalMins = (card.worklogs || []).reduce(
                            (acc, w) => acc + (w.timeSpentMinutes || 0),
                            0
                          );
                          return (
                            <div
                              key={card.id}
                              draggable={isAdmin || card.clientEditable !== false}
                              onDragStart={(e) => handleCardDragStart(e, card.id)}
                              onDragEnd={handleDragEnd}
                              onDragOver={(e) => {
                                if (dragCardId && dragCardId !== card.id) {
                                  e.preventDefault();
                                }
                              }}
                              onDrop={(e) => handleCardDrop(e, listName, cardIdx)}
                              onClick={() => setSelectedCardId(card.id)}
                              className={`w-full cursor-pointer rounded-[3px] border border-[#DFE1E6] bg-white p-3 text-left shadow-2xs transition hover:bg-[#FAFBFC] ${
                                card.archived ? "opacity-60" : ""
                              } ${dragCardId === card.id ? "opacity-40" : ""}`}
                            >
                              <p className="text-sm font-medium leading-snug text-[#172B4D]">
                                {card.title}
                              </p>

                              {card.description && (
                                <p className="mt-1 line-clamp-2 text-xs text-[#5E6C84]">
                                  {card.description}
                                </p>
                              )}

                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#5E6C84]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] font-semibold text-[#42526E]">
                                    {cardKeyMap.get(card.id)}
                                  </span>
                                  {card.priority && card.priority !== "Medium" && (
                                    <span
                                      className={`rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold ${
                                        card.priority === "Urgent"
                                          ? "bg-red-100 text-red-700"
                                          : card.priority === "High"
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-[#F4F5F7] text-[#42526E]"
                                      }`}
                                    >
                                      {card.priority}
                                    </span>
                                  )}
                                  {(card.dueDate || card.dueLabel) && (
                                    <span className="rounded-[3px] bg-[#F4F5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#42526E]">
                                      {card.dueLabel
                                        ? `${card.dueLabel}${card.dueDate ? ` · ${card.dueDate}` : ""}`
                                        : card.dueDate}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 text-[10px]">
                                  {card.clientEditable === false && (
                                    <span title="Locked by team" className="rounded-[3px] bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">
                                      🔒
                                    </span>
                                  )}
                                  {card.assignee && (
                                    <span className="rounded-[3px] bg-[#E9F2FF] px-1.5 py-0.5 font-medium text-[#0052CC]">
                                      {card.assignee.name}
                                    </span>
                                  )}
                                  <span>💬 {card.comments?.length || 0}</span>
                                  {totalMins > 0 && <span>⏱ {formatMinutes(totalMins)}</span>}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-2.5">
                        {addingInList === listName ? (
                          <form
                            onSubmit={(e) => handleCreateCard(e, listName)}
                            className="space-y-2 rounded-[3px] border border-[#DFE1E6] bg-white p-2"
                          >
                            <input
                              type="text"
                              value={newTitle}
                              onChange={(e) => setNewTitle(e.target.value)}
                              placeholder="What needs to be done?"
                              className="w-full rounded-[3px] border border-[#DFE1E6] px-2 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#4C9AFF]"
                              autoFocus
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="submit"
                                disabled={saving || !newTitle.trim()}
                                className="cursor-pointer rounded-[3px] bg-[#0052CC] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                              >
                                {saving ? "Adding..." : "Add"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingInList(null);
                                  setNewTitle("");
                                }}
                                className="cursor-pointer text-xs text-[#5E6C84] hover:text-[#172B4D]"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAddingInList(listName)}
                            className="w-full cursor-pointer rounded-[3px] px-2 py-1.5 text-left text-xs font-medium text-[#5E6C84] transition hover:bg-[#EBECF0] hover:text-[#172B4D]"
                          >
                            + Create issue
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DASHBOARD 2-COLUMN BOTTOM: ACTIVITY (LEFT) + DETAILS & UPCOMING (RIGHT) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* LEFT (7 cols): Activity Panel */}
                <section className="rounded-[4px] border border-[#DFE1E6] bg-white p-4 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE1E6] pb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="mr-2 text-sm font-semibold text-[#172B4D]">Activity</h2>
                      <span className="mr-1 text-xs text-[#5E6C84]">Show:</span>
                      {(
                        [
                          { id: "all", label: "All" },
                          { id: "comments", label: `${totalBoardComments} Comments` },
                          { id: "history", label: "History" },
                          {
                            id: "worklog",
                            label: `Work log (${formatMinutes(totalWorkMinutes) || "0m"})`,
                          },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setBoardActivityTab(t.id)}
                          className={`cursor-pointer rounded-[3px] px-2 py-1 text-xs font-medium transition ${
                            boardActivityTab === t.id
                              ? "bg-[#42526E] text-white"
                              : "bg-[#F4F5F7] text-[#42526E] hover:bg-[#EBECF0]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setBoardActivityNewest((v) => !v)}
                      className="cursor-pointer text-xs font-medium text-[#42526E] hover:text-[#172B4D]"
                    >
                      {boardActivityNewest ? "Newest first ↓" : "Oldest first ↑"}
                    </button>
                  </div>

                  <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                    {filteredBoardActivity.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#5E6C84]">
                        No activity recorded in this tab yet.
                      </p>
                    ) : (
                      filteredBoardActivity.slice(0, 40).map((item) => (
                        <div
                          key={item.id}
                          onClick={() => setSelectedCardId(item.cardId)}
                          className="flex cursor-pointer items-start justify-between gap-3 rounded-[3px] border border-[#DFE1E6]/70 bg-[#FAFBFC] px-3 py-2 text-xs transition hover:bg-[#F4F5F7]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-[3px] bg-[#DFE1E6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#172B4D]">
                                {item.cardKey}
                              </span>
                              <span className="font-semibold text-[#172B4D]">{item.actorName}</span>
                              <span className="rounded-[3px] border border-[#DFE1E6] bg-white px-1.5 py-0.5 text-[10px] text-[#5E6C84]">
                                {item.kind === "comment"
                                  ? "commented"
                                  : item.kind === "worklog"
                                  ? "worklog"
                                  : "history"}
                              </span>
                              <span className="truncate text-[#5E6C84]">on {item.cardTitle}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap text-[#172B4D]">{item.text}</p>
                          </div>
                          <span className="shrink-0 text-[11px] text-[#5E6C84]">
                            {formatTime(item.timestamp)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* RIGHT (5 cols): Details, Upcoming Due Dates & Team */}
                <aside className="space-y-4 lg:col-span-5">
                  {/* Board Progress & Time */}
                  <div className="rounded-[4px] border border-[#DFE1E6] bg-white p-4">
                    <div className="flex items-center justify-between border-b border-[#DFE1E6] pb-2">
                      <h2 className="text-sm font-semibold text-[#172B4D]">Details</h2>
                      <span className="text-[11px] text-[#5E6C84]">
                        {board.cards.filter((c) => !c.archived && c.list === doneList).length}/
                        {board.cards.filter((c) => !c.archived).length} Done
                      </span>
                    </div>

                    <div className="mt-3 space-y-3 text-xs">
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] text-[#5E6C84]">
                          <span>Completion</span>
                          <span className="font-medium text-[#172B4D]">
                            {Math.round(
                              (board.cards.filter((c) => !c.archived && c.list === doneList).length /
                                (board.cards.filter((c) => !c.archived).length || 1)) *
                                100
                            )}
                            %
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F4F5F7]">
                          <div
                            className="h-full rounded-full bg-[#0052CC]"
                            style={{
                              width: `${Math.round(
                                (board.cards.filter((c) => !c.archived && c.list === doneList)
                                  .length /
                                  (board.cards.filter((c) => !c.archived).length || 1)) *
                                  100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="rounded-[3px] bg-[#F4F5F7] p-2">
                          <p className="text-[10px] uppercase text-[#5E6C84]">Open</p>
                          <p className="mt-0.5 text-sm font-semibold text-[#172B4D]">
                            {board.cards.filter((c) => !c.archived && c.list !== doneList).length}
                          </p>
                        </div>
                        <div className="rounded-[3px] bg-[#F4F5F7] p-2">
                          <p className="text-[10px] uppercase text-[#5E6C84]">Overdue</p>
                          <p className="mt-0.5 text-sm font-semibold text-red-600">
                            {
                              board.cards.filter(
                                (c) =>
                                  !c.archived && c.dueDate && c.dueDate < today && c.list !== doneList
                              ).length
                            }
                          </p>
                        </div>
                        <div className="rounded-[3px] bg-[#F4F5F7] p-2">
                          <p className="text-[10px] uppercase text-[#5E6C84]">Logged</p>
                          <p className="mt-0.5 text-sm font-semibold text-[#172B4D]">
                            {formatMinutes(totalWorkMinutes) || "0m"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Upcoming / Named Due Dates */}
                  <div className="rounded-[4px] border border-[#DFE1E6] bg-white p-4">
                    <h3 className="border-b border-[#DFE1E6] pb-2 text-xs font-bold uppercase tracking-wider text-[#5E6C84]">
                      Upcoming &amp; Named Due Dates
                    </h3>
                    <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto">
                      {board.cards.filter((c) => !c.archived && (c.dueDate || c.dueLabel)).length ===
                      0 ? (
                        <p className="py-2 text-xs text-[#5E6C84]">
                          No due dates set yet. Click any task to add a due date &amp; name.
                        </p>
                      ) : (
                        board.cards
                          .filter((c) => !c.archived && (c.dueDate || c.dueLabel))
                          .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"))
                          .map((c) => {
                            const isLate = Boolean(c.dueDate && c.dueDate < today && c.list !== doneList);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setSelectedCardId(c.id)}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[3px] border border-[#DFE1E6]/70 bg-[#FAFBFC] px-2.5 py-1.5 text-left text-xs hover:bg-[#F4F5F7]"
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="mr-1.5 font-mono text-[10px] font-semibold text-[#42526E]">
                                    {cardKeyMap.get(c.id)}
                                  </span>
                                  <span className="truncate font-medium text-[#172B4D]">{c.title}</span>
                                </div>
                                <span
                                  className={`shrink-0 rounded-[3px] px-1.5 py-0.5 text-[10px] font-medium ${
                                    isLate
                                      ? "bg-red-100 text-red-700"
                                      : "bg-[#E9F2FF] text-[#0052CC]"
                                  }`}
                                >
                                  {c.dueLabel ? `${c.dueLabel}${c.dueDate ? ` · ${c.dueDate}` : ""}` : c.dueDate}
                                </span>
                              </button>
                            );
                          })
                      )}
                    </div>
                  </div>

                  {/* Team / Assignees */}
                  <div className="rounded-[4px] border border-[#DFE1E6] bg-white p-4">
                    <h3 className="border-b border-[#DFE1E6] pb-2 text-xs font-bold uppercase tracking-wider text-[#5E6C84]">
                      Team &amp; Workload
                    </h3>
                    <div className="mt-2.5 space-y-1.5">
                      {assignableUsers.map((u) => {
                        const assignedCount = board.cards.filter(
                          (c) => !c.archived && c.assignee?.userId === u.id
                        ).length;
                        return (
                          <div
                            key={u.id}
                            className="flex items-center justify-between gap-2 rounded-[3px] px-1.5 py-1 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0052CC] text-[9px] font-semibold text-white">
                                {u.name
                                  .split(" ")
                                  .map((n) => n[0])
                                  .join("")
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </span>
                              <span className="truncate font-medium text-[#172B4D]">{u.name}</span>
                              <span className="rounded-[3px] bg-[#F4F5F7] px-1.5 py-0.5 text-[10px] text-[#5E6C84]">
                                {u.role === "admin" ? "Team" : "Client"}
                              </span>
                            </div>
                            <span className="text-[11px] font-medium text-[#42526E]">
                              {assignedCount} tasks
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          )}

          {/* VIEW 2: JIRA-STYLE ISSUES SPLIT VIEW */}
          {view === "issues" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="max-h-[78vh] space-y-1.5 overflow-y-auto rounded-[4px] border border-[#DFE1E6] bg-[#F4F5F7] p-2.5 lg:col-span-4">
                <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]">
                  Issues ({visibleCards.length})
                </p>
                {visibleCards.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#5E6C84]">No matching issues.</p>
                ) : (
                  visibleCards.map((c) => {
                    const isActive = activeIssue?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveIssueId(c.id)}
                        className={`w-full cursor-pointer rounded-[3px] border p-2.5 text-left transition ${
                          isActive
                            ? "border-[#4C9AFF] bg-[#E9F2FF]"
                            : "border-[#DFE1E6] bg-white hover:bg-[#FAFBFC]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-mono font-semibold text-[#42526E]">
                            {cardKeyMap.get(c.id)}
                          </span>
                          <span className="rounded-[3px] bg-[#F4F5F7] px-1.5 py-0.5 font-medium text-[#42526E]">
                            {c.list}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-[#172B4D]">{c.title}</p>
                        <p className="mt-1 text-[11px] text-[#5E6C84]">
                          {c.assignee ? c.assignee.name : "Unassigned"} · 💬 {c.comments?.length || 0}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="rounded-[4px] border border-[#DFE1E6] bg-white p-5 lg:col-span-8">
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
                  />
                ) : (
                  <p className="py-12 text-center text-xs text-[#5E6C84]">
                    Select an issue from the list or click + Create to add one.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* VIEW 3: REPORTS / SUMMARY */}
          {view === "summary" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Active Tasks
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-[#172B4D]">
                    {board.cards.filter((c) => !c.archived).length}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Completed
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-600">
                    {board.cards.filter((c) => !c.archived && c.list === doneList).length}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Overdue
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-red-600">
                    {
                      board.cards.filter(
                        (c) => !c.archived && c.dueDate && c.dueDate < today && c.list !== doneList
                      ).length
                    }
                  </p>
                </div>
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Logged Work
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-[#172B4D]">
                    {formatMinutes(totalWorkMinutes) || "0m"}
                  </p>
                </div>
              </div>

              <div className="rounded-[4px] border border-[#DFE1E6] bg-white p-5">
                <h2 className="text-sm font-semibold text-[#172B4D]">Tasks by List</h2>
                <div className="mt-4 space-y-2.5">
                  {lists.map((l) => {
                    const total = board.cards.filter((c) => !c.archived).length || 1;
                    const count = board.cards.filter((c) => !c.archived && c.list === l).length;
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={l} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[#172B4D]">{l}</span>
                          <span className="text-[#5E6C84]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F5F7]">
                          <div
                            className="h-full rounded-full bg-[#0052CC]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Create Task Modal (+ Create button) */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091E42]/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <form
            onSubmit={(e) => handleCreateCard(e, createList)}
            className="w-full max-w-lg space-y-4 rounded-[4px] border border-[#DFE1E6] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#DFE1E6] pb-3">
              <h2 className="text-base font-semibold text-[#172B4D]">Create issue</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer text-xs text-[#5E6C84] hover:text-[#172B4D]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#42526E]">Status / List</label>
                <select
                  value={createList}
                  onChange={(e) => setCreateList(e.target.value)}
                  className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-xs text-[#172B4D]"
                >
                  {lists.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#42526E]">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(e.target.value as "Low" | "Medium" | "High" | "Urgent")
                  }
                  className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-xs text-[#172B4D]"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#42526E]">Summary *</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="What needs to be done?"
                required
                className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-sm text-[#172B4D] outline-none focus:border-[#4C9AFF] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#42526E]">Description</label>
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={3}
                placeholder="Add details..."
                className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-sm text-[#172B4D] outline-none focus:border-[#4C9AFF] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#42526E]">Due Date</label>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-xs text-[#172B4D]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#42526E]">Due Date Name</label>
                <input
                  type="text"
                  value={newDueLabel}
                  onChange={(e) => setNewDueLabel(e.target.value)}
                  placeholder="e.g. Milestone, UAT, Launch"
                  className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-xs text-[#172B4D]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#42526E]">Assignee</label>
              <select
                value={newAssigneeId}
                onChange={(e) => setNewAssigneeId(e.target.value)}
                className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 text-xs text-[#172B4D]"
              >
                <option value="">Unassigned</option>
                {assignableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role === "admin" ? "Team" : "Client"})
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <label className="flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-2 text-xs text-[#172B4D]">
                <input
                  type="checkbox"
                  checked={newClientEditable}
                  onChange={(e) => setNewClientEditable(e.target.checked)}
                />
                <span>Allow client to modify this task</span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-[3px] border border-[#DFE1E6] px-4 py-1.5 text-xs text-[#42526E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !newTitle.trim()}
                className="cursor-pointer rounded-[3px] bg-[#0052CC] px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedCard && view !== "issues" && (
        <CardDetailModal
          key={selectedCard.id + selectedCard.updatedAt}
          card={selectedCard}
          boardId={board.boardId}
          clientName={board.clientName}
          ticketKey={cardKeyMap.get(selectedCard.id)}
          highlightCommentId={highlightCommentId}
          lists={lists}
          assignableUsers={assignableUsers}
          userRole={user.role}
          saving={saving}
          onClose={() => {
            setSelectedCardId(null);
            setHighlightCommentId(null);
          }}
          onMutate={mutateCard}
        />
      )}
    </div>
  );
}
