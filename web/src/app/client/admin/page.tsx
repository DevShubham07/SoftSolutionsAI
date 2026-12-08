"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CardDetailModal } from "@/components/client/card-detail-modal";
import type { AssignableUser, BoardCard } from "@/lib/client-storage";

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
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin";
  };
  boards: BoardSummary[];
  tickets: AdminTicket[];
  users: AssignableUser[];
}

type NavTab = "dashboard" | "kanban" | "projects" | "tasks" | "teams";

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
  const [search, setSearch] = useState("");
  const [filterBoard, setFilterBoard] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterAssignee, setFilterAssignee] = useState("all");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const [kanbanBoardFilter, setKanbanBoardFilter] = useState<string>("all");
  const [addingInList, setAddingInList] = useState<string | null>(null);
  const [createBoardId, setCreateBoardId] = useState<string>("");
  const [newTitle, setNewTitle] = useState("");
  const [newClientEditable, setNewClientEditable] = useState(true);
  const [dragCard, setDragCard] = useState<{ boardId: string; cardId: string } | null>(null);
  const [dragSourceList, setDragSourceList] = useState<string | null>(null);
  const [dropTargetList, setDropTargetList] = useState<string | null>(null);

  const [selectedTicketKey, setSelectedTicketKey] = useState<string | null>(null);
  const [highlightCommentId, setHighlightCommentId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { credentials: "same-origin" });
    if (res.status === 401) {
      router.replace("/client");
      return;
    }
    if (res.status === 403) {
      router.replace("/client/board");
      return;
    }
    if (!res.ok) {
      setLoading(false);
      setErrorMsg("Failed to load admin overview.");
      return;
    }
    const json = (await res.json()) as AdminOverviewResponse;
    setData(json);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialBoard = params.get("boardId");
    const initialCard = params.get("cardId");
    const initialComment = params.get("commentId");
    void (async () => {
      await loadOverview();
      if (initialBoard && initialCard) {
        setSelectedTicketKey(`${initialBoard}:${initialCard}`);
      }
      if (initialComment) {
        setHighlightCommentId(initialComment);
      }
    })();
  }, [loadOverview]);

  async function mutateTicket(boardId: string, payload: Record<string, unknown>) {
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
        return;
      }
      await loadOverview();
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    router.replace("/client");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm text-[#42526E]">Loading admin console...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6">
        <p className="text-sm text-red-700">{errorMsg || "Admin access required."}</p>
        <Link
          href="/client/board"
          className="mt-4 rounded-[3px] bg-[#0052CC] px-4 py-2 text-xs font-medium text-white"
        >
          Back to board
        </Link>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const activeTickets = data.tickets.filter((t) => !t.archived);
  const totalTasks = activeTickets.length;
  const completedTasks = data.boards.reduce((acc, b) => acc + b.completedCards, 0);
  const overdueTasks = data.boards.reduce((acc, b) => acc + b.overdueCards, 0);
  const totalProjects = data.boards.length;

  const allStatuses = Array.from(new Set(data.boards.flatMap((b) => b.lists)));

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
      const hay = `${t.ticketKey} ${t.title} ${t.clientName} ${t.dueLabel || ""} ${
        t.assignee?.name || ""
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

          <span className="hidden rounded-[3px] bg-[#E9F2FF] px-2 py-0.5 text-[11px] font-semibold text-[#0052CC] sm:inline-block">
            Admin Console
          </span>

          <Link
            href="/client/board"
            className="rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:bg-[#EBECF0]"
          >
            Kanban Board
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, keys, clients..."
            className="w-36 rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1 text-xs text-[#172B4D] outline-none focus:border-[#4C9AFF] focus:bg-white sm:w-64"
          />

          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0052CC] text-[11px] font-semibold text-white">
              {data.user.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="text-xs font-medium text-[#42526E]">{data.user.name}</span>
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

      {/* BODY: DOCKED LEFT SIDEBAR + MAIN WORKSPACE */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* STICKY DOCKED JIRA LEFT SIDEBAR */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#DFE1E6] bg-[#F4F5F7] lg:sticky lg:top-12 lg:h-[calc(100vh-3rem)] lg:w-60 lg:border-r lg:border-b-0">
          <div className="overflow-y-auto p-3">
            <div className="flex items-center gap-2.5 px-2 py-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] bg-[#172B4D] text-[11px] font-bold text-white">
                AD
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#172B4D]">Admin Console</p>
                <p className="text-[11px] text-[#5E6C84]">All Client Boards</p>
              </div>
            </div>

            <p className="mt-5 px-2 text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
              Workspace
            </p>
            <nav className="mt-1 space-y-0.5">
              {(
                [
                  { id: "dashboard", label: "Dashboard" },
                  { id: "kanban", label: "Kanban Board" },
                  { id: "projects", label: "Projects", count: totalProjects },
                  { id: "tasks", label: "Issues", count: totalTasks },
                  { id: "teams", label: "Teams", count: data.users.length },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[3px] px-2.5 py-2 text-left text-xs transition ${
                    activeTab === item.id
                      ? "bg-[#E9F2FF] font-semibold text-[#0052CC]"
                      : "text-[#42526E] hover:bg-[#EBECF0]"
                  }`}
                >
                  <span>{item.label}</span>
                  {"count" in item && (
                    <span className="text-[11px] opacity-75">{item.count}</span>
                  )}
                </button>
              ))}
            </nav>

            <p className="mt-5 px-2 text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
              Boards
            </p>
            <div className="mt-1 space-y-0.5">
              {data.boards.map((b) => (
                <button
                  key={b.boardId}
                  type="button"
                  onClick={() => {
                    setKanbanBoardFilter(b.boardId);
                    setActiveTab("kanban");
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[3px] px-2.5 py-1.5 text-left text-xs transition ${
                    activeTab === "kanban" && kanbanBoardFilter === b.boardId
                      ? "bg-[#DFE1E6] font-semibold text-[#172B4D]"
                      : "text-[#42526E] hover:bg-[#EBECF0]"
                  }`}
                >
                  <span className="truncate">{b.clientName}</span>
                  <span className="text-[10px] text-[#5E6C84]">{b.totalCards}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#DFE1E6] p-3 text-[11px] text-[#5E6C84]">
            <p className="truncate font-medium text-[#172B4D]">{data.user.name}</p>
            <p>Administrator</p>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1 bg-white p-5 lg:p-6">
          {errorMsg && (
            <div className="mb-4 rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* DASHBOARD TAB */}
          {activeTab === "dashboard" && (
            <div className="space-y-5">
              <div>
                <p className="text-xs text-[#5E6C84]">Admin Console / Dashboard</p>
                <h1 className="mt-0.5 text-xl font-semibold text-[#172B4D]">
                  {getGreeting()}, {data.user.name.split(" ")[0]}
                </h1>
                <p className="mt-0.5 text-xs text-[#5E6C84]">
                  {totalTasks - completedTasks} open issues across {totalProjects} client projects.
                </p>
              </div>

              {/* 4 KPI Tiles */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Total Issues
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-[#172B4D]">{totalTasks}</p>
                </div>
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Completed
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-emerald-600">
                    {completedTasks}
                  </p>
                </div>
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Overdue
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-red-600">{overdueTasks}</p>
                </div>
                <div className="rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    Client Projects
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-[#172B4D]">{totalProjects}</p>
                </div>
              </div>

              {/* 2-Column Dashboard Split: Active Issues (Left) + Projects Overview (Right) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <section className="rounded-[4px] border border-[#DFE1E6] bg-white p-4 lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#DFE1E6] pb-2.5">
                    <h2 className="text-sm font-semibold text-[#172B4D]">
                      Active Issues Across Boards
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("tasks")}
                      className="cursor-pointer text-xs font-medium text-[#0052CC] hover:underline"
                    >
                      View all →
                    </button>
                  </div>
                  {filteredTickets.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#5E6C84]">No matching issues.</p>
                  ) : (
                    <div className="mt-2 divide-y divide-[#DFE1E6]/70">
                      {filteredTickets.slice(0, 10).map((t) => (
                        <div
                          key={`${t.boardId}:${t.id}`}
                          onClick={() => setSelectedTicketKey(`${t.boardId}:${t.id}`)}
                          className="flex cursor-pointer items-center justify-between gap-3 px-2 py-2.5 transition hover:bg-[#FAFBFC]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="rounded-[3px] bg-[#F4F5F7] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#42526E]">
                                {t.ticketKey}
                              </span>
                              <span className="truncate text-xs font-medium text-[#172B4D]">
                                {t.title}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#5E6C84]">
                              {t.clientName}
                              {t.assignee ? ` · ${t.assignee.name}` : " · Unassigned"}
                              {t.dueDate
                                ? ` · ${t.dueLabel ? `${t.dueLabel} (${t.dueDate})` : t.dueDate}`
                                : ""}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-[3px] bg-[#F4F5F7] px-2 py-0.5 text-[11px] font-medium text-[#42526E]">
                            {t.list}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <aside className="rounded-[4px] border border-[#DFE1E6] bg-white p-4 lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-[#DFE1E6] pb-2.5">
                    <h2 className="text-sm font-semibold text-[#172B4D]">Client Projects</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("projects")}
                      className="cursor-pointer text-xs font-medium text-[#0052CC] hover:underline"
                    >
                      All projects →
                    </button>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {filteredBoards.map((b) => {
                      const pct = Math.round((b.completedCards / (b.totalCards || 1)) * 100);
                      return (
                        <div
                          key={b.boardId}
                          className="rounded-[3px] border border-[#DFE1E6]/80 bg-[#FAFBFC] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={`/client/board?boardId=${encodeURIComponent(b.boardId)}`}
                              className="text-xs font-semibold text-[#172B4D] hover:text-[#0052CC]"
                            >
                              {b.clientName}
                            </Link>
                            <span className="text-[11px] text-[#5E6C84]">
                              {b.completedCards}/{b.totalCards} done
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DFE1E6]">
                            <div
                              className="h-full rounded-full bg-[#0052CC]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </aside>
              </div>
            </div>
          )}

          {/* KANBAN BOARD TAB (ALL COMPANIES COMBINED) */}
          {activeTab === "kanban" && (() => {
            const combinedLists = Array.from(new Set(data.boards.flatMap((b) => b.lists)));
            const boardTickets = data.tickets.filter(
              (t) =>
                (kanbanBoardFilter === "all" || t.boardId === kanbanBoardFilter) &&
                (showArchived ? true : !t.archived) &&
                (!q ||
                  `${t.ticketKey} ${t.title} ${t.clientName} ${t.assignee?.name || ""}`
                    .toLowerCase()
                    .includes(q))
            );
            const defaultCreateBoard =
              (kanbanBoardFilter !== "all" ? kanbanBoardFilter : createBoardId) ||
              data.boards[0]?.boardId ||
              "";

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5E6C84]">
                      Admin Console / Kanban Board
                    </p>
                    <h1 className="mt-0.5 text-xl font-semibold text-[#172B4D]">
                      {kanbanBoardFilter === "all"
                        ? "All Companies Kanban Board"
                        : data.boards.find((b) => b.boardId === kanbanBoardFilter)?.clientName ||
                          "Kanban Board"}
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter by company"
                      value={kanbanBoardFilter}
                      onChange={(e) => setKanbanBoardFilter(e.target.value)}
                      className="rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-3 py-1.5 text-xs font-medium text-[#172B4D]"
                    >
                      <option value="all">All Companies ({totalTasks})</option>
                      {data.boards.map((b) => (
                        <option key={b.boardId} value={b.boardId}>
                          {b.clientName} ({b.totalCards})
                        </option>
                      ))}
                    </select>

                    <label className="flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 py-1.5 text-xs text-[#42526E]">
                      <input
                        type="checkbox"
                        checked={showArchived}
                        onChange={(e) => setShowArchived(e.target.checked)}
                      />
                      Show archived
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {combinedLists.map((listName) => {
                    const colTickets = boardTickets
                      .filter((t) => t.list === listName)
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
                        onDrop={async (e) => {
                          e.preventDefault();
                          setDropTargetList(null);
                          if (dragCard) {
                            const { boardId, cardId } = dragCard;
                            setDragCard(null);
                            await mutateTicket(boardId, {
                              action: "move",
                              cardId,
                              list: listName,
                            });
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
                        className={`flex min-w-0 flex-col rounded-[4px] p-2.5 transition ${
                          isDropTarget ? "bg-[#E9F2FF] ring-2 ring-[#4C9AFF]" : "bg-[#F4F5F7]"
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <h2 className="truncate text-[11px] font-bold uppercase tracking-wider text-[#5E6C84]">
                              {listName}
                            </h2>
                            <span className="rounded-full bg-[#DFE1E6] px-1.5 py-0.5 text-[10px] font-semibold text-[#42526E]">
                              {colTickets.length}
                            </span>
                          </div>
                          {colTickets.length > 0 && (
                            <button
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                setDragCard(null);
                                setDragSourceList(listName);
                                e.dataTransfer.effectAllowed = "move";
                              }}
                              onDragEnd={() => {
                                setDragCard(null);
                                setDragSourceList(null);
                                setDropTargetList(null);
                              }}
                              title={`Drag to move all ${colTickets.length} tasks`}
                              className="cursor-grab rounded-[3px] border border-[#DFE1E6] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#42526E] hover:bg-[#EBECF0]"
                            >
                              ⋮⋮ Move all
                            </button>
                          )}
                        </div>

                        <div className="flex flex-1 flex-col gap-2">
                          {colTickets.map((t, idx) => (
                            <div
                              key={`${t.boardId}:${t.id}`}
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDragSourceList(null);
                                setDragCard({ boardId: t.boardId, cardId: t.id });
                                e.dataTransfer.effectAllowed = "move";
                              }}
                              onDragEnd={() => {
                                setDragCard(null);
                                setDragSourceList(null);
                                setDropTargetList(null);
                              }}
                              onDragOver={(e) => {
                                if (dragCard && dragCard.cardId !== t.id) e.preventDefault();
                              }}
                              onDrop={async (e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDropTargetList(null);
                                if (!dragCard) return;
                                const { boardId, cardId } = dragCard;
                                setDragCard(null);
                                await mutateTicket(boardId, {
                                  action: "move",
                                  cardId,
                                  list: listName,
                                  position: idx,
                                });
                              }}
                              onClick={() => setSelectedTicketKey(`${t.boardId}:${t.id}`)}
                              className={`cursor-pointer rounded-[3px] border border-[#DFE1E6] bg-white p-3 text-left shadow-2xs hover:bg-[#FAFBFC] ${
                                t.archived ? "opacity-60" : ""
                              }`}
                            >
                              <div className="mb-1 flex items-center justify-between gap-1.5">
                                <span className="rounded-[3px] bg-[#F4F5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#42526E]">
                                  {t.clientName}
                                </span>
                                <span className="font-mono text-[10px] font-semibold text-[#5E6C84]">
                                  {t.ticketKey}
                                </span>
                              </div>
                              <p className="text-sm font-medium text-[#172B4D]">{t.title}</p>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#5E6C84]">
                                <div className="flex items-center gap-1.5">
                                  {(t.dueDate || t.dueLabel) && (
                                    <span className="rounded-[3px] bg-[#F4F5F7] px-1.5 py-0.5 text-[#42526E]">
                                      {t.dueLabel
                                        ? `${t.dueLabel}${t.dueDate ? ` · ${t.dueDate}` : ""}`
                                        : t.dueDate}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {t.clientEditable === false && (
                                    <span title="Locked from client edits" className="rounded-[3px] bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">
                                      🔒
                                    </span>
                                  )}
                                  {t.assignee && (
                                    <span className="rounded-[3px] bg-[#E9F2FF] px-1.5 py-0.5 font-medium text-[#0052CC]">
                                      {t.assignee.name}
                                    </span>
                                  )}
                                  <span>💬 {t.comments?.length || 0}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-2.5">
                          {addingInList === listName ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (!newTitle.trim() || !defaultCreateBoard) return;
                                await mutateTicket(defaultCreateBoard, {
                                  action: "create",
                                  list: listName,
                                  title: newTitle.trim(),
                                  clientEditable: newClientEditable,
                                });
                                setNewTitle("");
                                setNewClientEditable(true);
                                setAddingInList(null);
                              }}
                              className="space-y-2 rounded-[3px] border border-[#DFE1E6] bg-white p-2"
                            >
                              {kanbanBoardFilter === "all" && data.boards.length > 1 && (
                                <select
                                  value={defaultCreateBoard}
                                  onChange={(e) => setCreateBoardId(e.target.value)}
                                  className="w-full rounded-[3px] border border-[#DFE1E6] bg-[#FAFBFC] px-2 py-1 text-[11px] text-[#172B4D]"
                                >
                                  {data.boards.map((b) => (
                                    <option key={b.boardId} value={b.boardId}>
                                      {b.clientName}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <input
                                type="text"
                                value={newTitle}
                                onChange={(e) => setNewTitle(e.target.value)}
                                placeholder="What needs to be done?"
                                className="w-full rounded-[3px] border border-[#DFE1E6] px-2 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#4C9AFF]"
                                autoFocus
                              />
                              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#42526E]">
                                <input
                                  type="checkbox"
                                  checked={newClientEditable}
                                  onChange={(e) => setNewClientEditable(e.target.checked)}
                                />
                                <span>Allow client to modify</span>
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="submit"
                                  disabled={saving || !newTitle.trim()}
                                  className="cursor-pointer rounded-[3px] bg-[#0052CC] px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingInList(null);
                                    setNewTitle("");
                                  }}
                                  className="cursor-pointer text-xs text-[#5E6C84]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAddingInList(listName)}
                              className="w-full cursor-pointer rounded-[3px] px-2 py-1.5 text-left text-xs font-medium text-[#5E6C84] hover:bg-[#EBECF0] hover:text-[#172B4D]"
                            >
                              + Create issue
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* PROJECTS (BOARDS) TAB */}
          {activeTab === "projects" && (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-[#5E6C84]">Admin Console / Projects</p>
                <h1 className="mt-0.5 text-xl font-semibold text-[#172B4D]">All Client Boards</h1>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredBoards.map((b) => (
                  <div
                    key={b.boardId}
                    className="flex flex-col justify-between rounded-[4px] border border-[#DFE1E6] bg-white p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-semibold text-[#172B4D]">{b.clientName}</h2>
                          <p className="font-mono text-[11px] text-[#5E6C84]">{b.boardId}</p>
                        </div>
                        {b.overdueCards > 0 && (
                          <span className="rounded-[3px] bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                            {b.overdueCards} overdue
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {b.lists.map((l) => (
                          <span
                            key={l}
                            className="rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-2 py-0.5 text-[11px] text-[#42526E]"
                          >
                            {l}: <strong className="text-[#172B4D]">{b.statusCounts[l] || 0}</strong>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#DFE1E6] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setFilterBoard(b.boardId);
                          setActiveTab("tasks");
                        }}
                        className="cursor-pointer text-xs font-medium text-[#42526E] hover:text-[#172B4D]"
                      >
                        Filter issues ({b.totalCards})
                      </button>
                      <Link
                        href={`/client/board?boardId=${encodeURIComponent(b.boardId)}`}
                        className="rounded-[3px] bg-[#0052CC] px-3 py-1 text-xs font-medium text-white hover:bg-[#0747A6]"
                      >
                        Open Kanban →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TASKS / ISSUES TAB */}
          {activeTab === "tasks" && (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-[#5E6C84]">Admin Console / Issues</p>
                <h1 className="mt-0.5 text-xl font-semibold text-[#172B4D]">All Tickets</h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-[#DFE1E6] bg-[#F4F5F7] p-2.5">
                <select
                  value={filterBoard}
                  onChange={(e) => setFilterBoard(e.target.value)}
                  className="rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 py-1.5 text-xs text-[#172B4D]"
                >
                  <option value="all">All Boards</option>
                  {data.boards.map((b) => (
                    <option key={b.boardId} value={b.boardId}>
                      {b.clientName}
                    </option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 py-1.5 text-xs text-[#172B4D]"
                >
                  <option value="all">All Statuses</option>
                  {allStatuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  value={filterAssignee}
                  onChange={(e) => setFilterAssignee(e.target.value)}
                  className="rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 py-1.5 text-xs text-[#172B4D]"
                >
                  <option value="all">All Assignees</option>
                  <option value="unassigned">Unassigned</option>
                  {data.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>

                <label className="flex cursor-pointer items-center gap-1.5 px-2 text-xs text-[#42526E]">
                  <input
                    type="checkbox"
                    checked={onlyOverdue}
                    onChange={(e) => setOnlyOverdue(e.target.checked)}
                  />
                  Overdue only
                </label>

                <label className="flex cursor-pointer items-center gap-1.5 px-2 text-xs text-[#42526E]">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  Show archived
                </label>
              </div>

              <div className="overflow-x-auto rounded-[4px] border border-[#DFE1E6] bg-white">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[#DFE1E6] bg-[#F4F5F7] text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    <tr>
                      <th className="px-3.5 py-2.5">Key</th>
                      <th className="px-3.5 py-2.5">Project</th>
                      <th className="px-3.5 py-2.5">Summary</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Assignee</th>
                      <th className="px-3.5 py-2.5">Due</th>
                      <th className="px-3.5 py-2.5">Activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE1E6]">
                    {filteredTickets.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[#5E6C84]">
                          No tickets match the current filters.
                        </td>
                      </tr>
                    ) : (
                      filteredTickets.map((t) => {
                        const totalMins = (t.worklogs || []).reduce(
                          (acc, w) => acc + (w.timeSpentMinutes || 0),
                          0
                        );
                        return (
                          <tr key={`${t.boardId}:${t.id}`} className="hover:bg-[#FAFBFC]">
                            <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#42526E]">
                              {t.ticketKey}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#5E6C84]">{t.clientName}</td>
                            <td className="px-3.5 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedTicketKey(`${t.boardId}:${t.id}`)}
                                className="cursor-pointer text-left font-medium text-[#172B4D] hover:text-[#0052CC] hover:underline"
                              >
                                {t.title}
                              </button>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <select
                                value={t.list}
                                disabled={saving}
                                onChange={(e) =>
                                  mutateTicket(t.boardId, {
                                    action: "move",
                                    cardId: t.id,
                                    list: e.target.value,
                                  })
                                }
                                className="rounded-[3px] border border-[#DFE1E6] bg-[#F4F5F7] px-2 py-1 text-[11px] font-medium text-[#172B4D]"
                              >
                                {t.boardLists.map((l) => (
                                  <option key={l} value={l}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <select
                                value={t.assignee?.userId || ""}
                                disabled={saving}
                                onChange={(e) =>
                                  mutateTicket(t.boardId, {
                                    action: "assign",
                                    cardId: t.id,
                                    assigneeId: e.target.value || null,
                                  })
                                }
                                className="rounded-[3px] border border-[#DFE1E6] bg-white px-2 py-1 text-[11px] text-[#172B4D]"
                              >
                                <option value="">Unassigned</option>
                                {data.users.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3.5 py-2.5 text-[#5E6C84]">
                              {t.dueLabel || t.dueDate
                                ? `${t.dueLabel ? `${t.dueLabel} · ` : ""}${t.dueDate || ""}`
                                : "—"}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#5E6C84]">
                              💬 {t.comments?.length || 0}
                              {totalMins > 0 ? ` · ⏱ ${formatMinutes(totalMins)}` : ""}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TEAMS TAB */}
          {activeTab === "teams" && (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-[#5E6C84]">Admin Console / Teams</p>
                <h1 className="mt-0.5 text-xl font-semibold text-[#172B4D]">
                  Users &amp; Permissions
                </h1>
              </div>

              <div className="overflow-x-auto rounded-[4px] border border-[#DFE1E6] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DFE1E6] bg-[#F4F5F7] text-[10px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Assigned Board</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFE1E6]">
                    {data.users.map((u) => (
                      <tr key={u.id} className="hover:bg-[#FAFBFC]">
                        <td className="px-4 py-2.5 font-medium text-[#172B4D]">{u.name}</td>
                        <td className="px-4 py-2.5 text-[#5E6C84]">{u.email}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-[3px] px-2 py-0.5 text-[10px] font-semibold ${
                              u.role === "admin"
                                ? "bg-[#E9F2FF] text-[#0052CC]"
                                : "bg-[#F4F5F7] text-[#42526E]"
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#5E6C84]">
                          {u.boardId || "All boards"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedTicket && (
        <CardDetailModal
          key={`${selectedTicket.boardId}:${selectedTicket.id}:${selectedTicket.updatedAt}`}
          card={selectedTicket}
          boardId={selectedTicket.boardId}
          clientName={selectedTicket.clientName}
          ticketKey={selectedTicket.ticketKey}
          highlightCommentId={highlightCommentId}
          lists={selectedTicket.boardLists}
          assignableUsers={data.users}
          userRole="admin"
          saving={saving}
          onClose={() => {
            setSelectedTicketKey(null);
            setHighlightCommentId(null);
          }}
          onMutate={(payload) => mutateTicket(selectedTicket.boardId, payload)}
        />
      )}
    </div>
  );
}
