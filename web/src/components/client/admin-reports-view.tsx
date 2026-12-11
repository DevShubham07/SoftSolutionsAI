"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlarmClock,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  FolderKanban,
  Layers,
  TrendingUp,
  UserCheck,
  UserX,
} from "lucide-react";
import type { BoardCard } from "@/lib/client-storage";
import { Avatar, avatarColor, initials } from "@/components/client/board-ui";

export interface ReportBoardSummary {
  boardId: string;
  clientName: string;
  lists: string[];
  totalCards: number;
  completedCards: number;
  overdueCards: number;
}

export interface ReportTicket extends BoardCard {
  boardId: string;
  clientName: string;
  ticketKey: string;
}

interface AdminReportsViewProps {
  boards: ReportBoardSummary[];
  tickets: ReportTicket[];
  today: string;
  onSelectTicket: (ticket: ReportTicket) => void;
  onJumpToIssues: (opts?: { boardId?: string; status?: string; assignee?: string; onlyOverdue?: boolean }) => void;
}

const isDone = (list: string) => /done|complete|resolved|closed/i.test(list);

function statusColor(list: string): string {
  const l = list.toLowerCase();
  if (/done|complete|closed/.test(l)) return "#16A34A";
  if (/review|qa|test/.test(l)) return "#D97706";
  if (/progress|doing|active/.test(l)) return "#2563EB";
  if (/to\s*do|backlog|open/.test(l)) return "#94A3B8";
  return "#6366F1";
}

const PRIORITY_META: Record<"Urgent" | "High" | "Medium" | "Low", { color: string }> = {
  Urgent: { color: "#DC2626" },
  High: { color: "#D97706" },
  Medium: { color: "#64748B" },
  Low: { color: "#94A3B8" },
};

function startOfWeekUtc(d: Date): Date {
  const copy = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = copy.getUTCDay();
  const diff = (day + 6) % 7; // Monday start
  copy.setUTCDate(copy.getUTCDate() - diff);
  return copy;
}

function DonutChart({
  total,
  segments,
  centerLabel = "issues",
}: {
  total: number;
  segments: { label: string; count: number; color: string }[];
  centerLabel?: string;
}) {
  const radius = 50;
  const stroke = 18;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
      <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#F4F4F5" strokeWidth={stroke} />
        {total > 0 &&
          segments
            .filter((s) => s.count > 0)
            .map((s) => {
              const frac = s.count / total;
              const dash = frac * circumference;
              const dashOffset = -offset;
              offset += dash;
              return (
                <circle
                  key={s.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold tabular-nums text-[#09090B]">{total}</span>
        <span className="text-[11px] font-medium text-[#71717A]">{centerLabel}</span>
      </div>
    </div>
  );
}

export function AdminReportsView({
  boards,
  tickets,
  today,
  onSelectTicket,
  onJumpToIssues,
}: AdminReportsViewProps) {
  const [boardFilter, setBoardFilter] = useState<string>("all");

  const scopedTickets = useMemo(
    () => (boardFilter === "all" ? tickets : tickets.filter((t) => t.boardId === boardFilter)),
    [tickets, boardFilter]
  );

  const stats = useMemo(() => {
    const total = scopedTickets.length;
    const completed = scopedTickets.filter((t) => isDone(t.list)).length;
    const overdueList = scopedTickets.filter((t) => !isDone(t.list) && t.dueDate && t.dueDate < today);
    const unassigned = scopedTickets.filter((t) => !isDone(t.list) && !t.assignee).length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Status breakdown
    const statusMap = new Map<string, number>();
    for (const t of scopedTickets) {
      statusMap.set(t.list, (statusMap.get(t.list) || 0) + 1);
    }
    const statusSegments = Array.from(statusMap.entries()).map(([label, count]) => ({
      label,
      count,
      color: statusColor(label),
    }));

    // Priority breakdown
    const prioCounts: Record<"Urgent" | "High" | "Medium" | "Low", number> = {
      Urgent: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };
    for (const t of scopedTickets) {
      const p = t.priority || "Medium";
      prioCounts[p] = (prioCounts[p] || 0) + 1;
    }
    const prioritySegments = (["Urgent", "High", "Medium", "Low"] as const).map((p) => ({
      label: p,
      count: prioCounts[p],
      color: PRIORITY_META[p].color,
    }));

    // Weekly trend (last 6 weeks)
    const currentWeek = startOfWeekUtc(new Date());
    const weeks = Array.from({ length: 6 }, (_, idx) => {
      const start = new Date(currentWeek);
      start.setUTCDate(start.getUTCDate() - (5 - idx) * 7);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 7);
      return {
        label: start.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        created: 0,
        completed: 0,
      };
    });
    for (const t of scopedTickets) {
      for (const w of weeks) {
        if (t.createdAt >= w.startIso && t.createdAt < w.endIso) w.created += 1;
      }
      if (isDone(t.list)) {
        const doneHist = [...(t.history || [])]
          .reverse()
          .find((h) => h.action === "moved" && isDone(h.details));
        const doneAt = doneHist?.timestamp || t.updatedAt;
        for (const w of weeks) {
          if (doneAt >= w.startIso && doneAt < w.endIso) w.completed += 1;
        }
      }
    }
    const maxWeekVal = Math.max(1, ...weeks.flatMap((w) => [w.created, w.completed]));

    // Assignee workload
    const assigneeMap = new Map<
      string,
      { id: string; name: string; open: number; done: number; overdue: number }
    >();
    for (const t of scopedTickets) {
      const key = t.assignee?.userId || "__unassigned__";
      const name = t.assignee?.name || "Unassigned";
      const cur = assigneeMap.get(key) || { id: key, name, open: 0, done: 0, overdue: 0 };
      if (isDone(t.list)) cur.done += 1;
      else {
        cur.open += 1;
        if (t.dueDate && t.dueDate < today) cur.overdue += 1;
      }
      assigneeMap.set(key, cur);
    }
    const workload = Array.from(assigneeMap.values()).sort(
      (a, b) => b.open + b.done - (a.open + a.done)
    );

    // Schedule / due date health
    const in7Days = new Date();
    in7Days.setDate(in7Days.getDate() + 7);
    const weekYmd = in7Days.toISOString().slice(0, 10);
    const activeOpen = scopedTickets.filter((t) => !isDone(t.list));
    const dueSoon = activeOpen.filter((t) => t.dueDate && t.dueDate >= today && t.dueDate <= weekYmd);
    const upcoming = activeOpen.filter((t) => t.dueDate && t.dueDate > weekYmd);
    const noDue = activeOpen.filter((t) => !t.dueDate);

    // Client board breakdown
    const clientRows = boards
      .filter((b) => boardFilter === "all" || b.boardId === boardFilter)
      .map((b) => {
        const bt = tickets.filter((t) => t.boardId === b.boardId);
        const doneCount = bt.filter((t) => isDone(t.list)).length;
        const overdueCount = bt.filter((t) => !isDone(t.list) && t.dueDate && t.dueDate < today).length;
        const openCount = bt.length - doneCount;
        return {
          boardId: b.boardId,
          clientName: b.clientName,
          total: bt.length,
          done: doneCount,
          open: openCount,
          overdue: overdueCount,
          pct: bt.length > 0 ? Math.round((doneCount / bt.length) * 100) : 0,
        };
      })
      .sort((a, b) => b.total - a.total);

    return {
      total,
      completed,
      overdueList,
      unassigned,
      completionPct,
      statusSegments,
      prioritySegments,
      weeks,
      maxWeekVal,
      workload,
      dueSoon,
      upcoming,
      noDue,
      clientRows,
    };
  }, [scopedTickets, boards, tickets, boardFilter, today]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ReportBoardDropdown
          boards={boards}
          value={boardFilter}
          onChange={setBoardFilter}
        />
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <ReportKpiCard
          label="Active issues"
          value={stats.total}
          subtitle={`${stats.total - stats.completed} open · ${stats.completed} done`}
          icon={<Layers size={15} />}
          onClick={() =>
            onJumpToIssues(boardFilter !== "all" ? { boardId: boardFilter } : undefined)
          }
        />

        <ReportKpiCard
          label="Completion rate"
          value={`${stats.completionPct}%`}
          icon={<CheckCircle2 size={15} className="text-emerald-600 group-hover:text-white" />}
          accent="emerald"
          footer={
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${stats.completionPct}%` }}
              />
            </div>
          }
        />

        <ReportKpiCard
          label="Overdue issues"
          value={stats.overdueList.length}
          subtitle="Click to view overdue"
          icon={<AlarmClock size={15} />}
          alert={stats.overdueList.length > 0}
          onClick={() =>
            onJumpToIssues({
              boardId: boardFilter !== "all" ? boardFilter : undefined,
              onlyOverdue: true,
            })
          }
        />

        <ReportKpiCard
          label="Unassigned open"
          value={stats.unassigned}
          subtitle="Needs owner assignment"
          icon={<UserX size={15} />}
          onClick={() =>
            onJumpToIssues({
              boardId: boardFilter !== "all" ? boardFilter : undefined,
              assignee: "__unassigned__",
            })
          }
        />
      </div>

      {/* Row 1: Status & Priority Donuts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
              <BarChart3 size={15} className="text-[#52525B]" /> Issues by status
            </h2>
            <span className="text-xs text-[#71717A]">Total {stats.total}</span>
          </div>
          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
            <DonutChart total={stats.total} segments={stats.statusSegments} />
            <div className="w-full flex-1 space-y-2">
              {stats.statusSegments.length === 0 ? (
                <p className="text-xs text-[#71717A]">No issues in this scope.</p>
              ) : (
                stats.statusSegments.map((s) => {
                  const pct = stats.total > 0 ? Math.round((s.count / stats.total) * 100) : 0;
                  return (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() =>
                        onJumpToIssues({
                          boardId: boardFilter !== "all" ? boardFilter : undefined,
                          status: s.label,
                        })
                      }
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-xs transition hover:bg-[#F4F4F5]"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#09090B]">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                        {s.label}
                      </span>
                      <span className="tabular-nums text-[#52525B]">
                        <strong className="text-[#09090B]">{s.count}</strong> ({pct}%)
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
              <TrendingUp size={15} className="text-[#52525B]" /> Issues by priority
            </h2>
            <span className="text-xs text-[#71717A]">Total {stats.total}</span>
          </div>
          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
            <DonutChart total={stats.total} segments={stats.prioritySegments} />
            <div className="w-full flex-1 space-y-2">
              {stats.prioritySegments.map((p) => {
                const pct = stats.total > 0 ? Math.round((p.count / stats.total) * 100) : 0;
                return (
                  <div
                    key={p.label}
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-[#09090B]">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                      {p.label}
                    </span>
                    <span className="tabular-nums text-[#52525B]">
                      <strong className="text-[#09090B]">{p.count}</strong> ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Weekly Created vs Completed + Client Board Health */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#09090B]">Weekly velocity (last 6 weeks)</h2>
              <p className="text-xs text-[#71717A]">New issues created vs. completed</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-[#52525B]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#18181B]" /> Created
              </span>
              <span className="flex items-center gap-1.5 text-[#52525B]">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" /> Completed
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-6 items-end gap-3 h-44 pt-4">
            {stats.weeks.map((w) => {
              const createdH = Math.round((w.created / stats.maxWeekVal) * 100);
              const doneH = Math.round((w.completed / stats.maxWeekVal) * 100);
              return (
                <div key={w.label} className="flex h-full flex-col items-center justify-end gap-2">
                  <div className="flex w-full flex-1 items-end justify-center gap-1.5">
                    <div className="flex flex-col items-center gap-1 flex-1 max-w-5 h-full justify-end">
                      {w.created > 0 && (
                        <span className="text-[10px] font-semibold tabular-nums text-[#52525B]">
                          {w.created}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t bg-[#18181B] transition-all"
                        style={{ height: `${Math.max(w.created > 0 ? 8 : 2, createdH)}%` }}
                        title={`${w.created} created`}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-1 flex-1 max-w-5 h-full justify-end">
                      {w.completed > 0 && (
                        <span className="text-[10px] font-semibold tabular-nums text-emerald-700">
                          {w.completed}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t bg-emerald-600 transition-all"
                        style={{ height: `${Math.max(w.completed > 0 ? 8 : 2, doneH)}%` }}
                        title={`${w.completed} completed`}
                      />
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-[#71717A] whitespace-nowrap">
                    {w.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
              <FolderKanban size={15} className="text-[#52525B]" /> Client board health
            </h2>
            <span className="text-xs text-[#71717A]">{stats.clientRows.length} boards</span>
          </div>

          <div className="mt-4 space-y-3">
            {stats.clientRows.length === 0 ? (
              <p className="text-xs text-[#71717A]">No client boards found.</p>
            ) : (
              stats.clientRows.map((c) => (
                <button
                  key={c.boardId}
                  type="button"
                  onClick={() => onJumpToIssues({ boardId: c.boardId })}
                  className="block w-full cursor-pointer rounded-lg border border-[#F4F4F5] p-3 text-left transition hover:bg-[#FAFAFA]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#09090B]">{c.clientName}</span>
                    <div className="flex items-center gap-2 tabular-nums">
                      {c.overdue > 0 && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          {c.overdue} overdue
                        </span>
                      )}
                      <span className="text-[#52525B]">
                        {c.done}/{c.total} done ({c.pct}%)
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                    {c.done > 0 && (
                      <div
                        className="bg-emerald-600"
                        style={{ width: `${(c.done / Math.max(1, c.total)) * 100}%` }}
                      />
                    )}
                    {c.open > 0 && (
                      <div
                        className="bg-blue-600"
                        style={{ width: `${(c.open / Math.max(1, c.total)) * 100}%` }}
                      />
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Assignee Workload & Schedule Health */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
              <UserCheck size={15} className="text-[#52525B]" /> Workload by assignee
            </h2>
            <span className="text-xs text-[#71717A]">{stats.workload.length} people</span>
          </div>

          <div className="mt-4 space-y-2.5">
            {stats.workload.length === 0 ? (
              <p className="text-xs text-[#71717A]">No issues yet.</p>
            ) : (
              stats.workload.map((w) => {
                const totalForUser = w.open + w.done;
                const maxLoad = Math.max(1, stats.workload[0].open + stats.workload[0].done);
                const pctOfMax = Math.round((totalForUser / maxLoad) * 100);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      onJumpToIssues({
                        boardId: boardFilter !== "all" ? boardFilter : undefined,
                        assignee: w.id,
                      })
                    }
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition hover:bg-[#FAFAFA]"
                  >
                    <Avatar name={w.name} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-[#09090B]">{w.name}</span>
                        <span className="tabular-nums text-[#52525B]">
                          {w.open} open · {w.done} done
                          {w.overdue > 0 && <span className="ml-1.5 text-rose-600 font-semibold">({w.overdue} late)</span>}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                        <div
                          className="h-full rounded-full bg-[#18181B]"
                          style={{ width: `${pctOfMax}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
              <CalendarClock size={15} className="text-[#52525B]" /> Schedule &amp; due date health
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
              <p className="text-[11px] font-medium text-rose-700">Overdue</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-rose-700">
                {stats.overdueList.length}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <p className="text-[11px] font-medium text-amber-800">Due in 7d</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-amber-800">
                {stats.dueSoon.length}
              </p>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <p className="text-[11px] font-medium text-[#52525B]">Upcoming</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-[#09090B]">
                {stats.upcoming.length}
              </p>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <p className="text-[11px] font-medium text-[#52525B]">No due date</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-[#09090B]">
                {stats.noDue.length}
              </p>
            </div>
          </div>

          {stats.overdueList.length > 0 && (
            <div className="mt-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#71717A]">Most overdue</p>
              {stats.overdueList
                .slice()
                .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""))
                .slice(0, 4)
                .map((t) => (
                  <button
                    key={`${t.boardId}-${t.id}`}
                    type="button"
                    onClick={() => onSelectTicket(t)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#F4F4F5] px-3 py-2 text-left text-xs transition hover:bg-[#FAFAFA]"
                  >
                    <span className="truncate font-medium text-[#09090B]">
                      <span className="mr-1.5 font-semibold text-[#52525B]">{t.ticketKey}</span>
                      {t.title}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-rose-600">
                      Due {t.dueDate}
                    </span>
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportKpiCard({
  label,
  value,
  subtitle,
  icon,
  alert = false,
  accent,
  footer,
  onClick,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  alert?: boolean;
  accent?: "emerald";
  footer?: ReactNode;
  onClick?: () => void;
}) {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const spotlight = alert
    ? "rgba(220, 38, 38, 0.08)"
    : accent === "emerald"
      ? "rgba(22, 163, 74, 0.08)"
      : "rgba(24, 24, 27, 0.05)";

  const topBar = alert
    ? "bg-[#DC2626]"
    : accent === "emerald"
      ? "bg-emerald-600"
      : "bg-[#18181B]";

  const iconCls = alert
    ? "text-[#DC2626] group-hover:border-[#DC2626] group-hover:bg-[#DC2626] group-hover:text-white"
    : accent === "emerald"
      ? "text-emerald-600 group-hover:border-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
      : "text-[#71717A] group-hover:border-[#18181B] group-hover:bg-[#18181B] group-hover:text-white";

  const inner = (
    <>
      {spot && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: `radial-gradient(190px circle at ${spot.x}px ${spot.y}px, ${spotlight}, transparent 75%)`,
          }}
        />
      )}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 ${topBar}`}
      />
      <div className="relative flex items-center justify-between text-xs font-medium text-[#71717A] transition-colors group-hover:text-[#52525B]">
        <span>{label}</span>
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg border border-[#F4F4F5] bg-[#FAFAFA] transition-all duration-200 group-hover:scale-110 ${iconCls}`}
        >
          {icon}
        </span>
      </div>
      <p
        className={`relative mt-1.5 text-2xl font-semibold tracking-tight tabular-nums transition-transform duration-200 group-hover:translate-x-0.5 ${
          alert ? "text-rose-600" : "text-[#09090B]"
        }`}
      >
        {value}
      </p>
      {subtitle && <p className="relative mt-0.5 text-xs text-[#71717A]">{subtitle}</p>}
      {footer && <div className="relative">{footer}</div>}
    </>
  );

  const baseCls =
    "group relative overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4D4D8] hover:shadow-[0_10px_24px_-8px_rgba(9,9,11,0.1)]";

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setSpot(null)}
        className={`${baseCls} cursor-pointer active:scale-[0.98]`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div onMouseMove={handleMouseMove} onMouseLeave={() => setSpot(null)} className={baseCls}>
      {inner}
    </div>
  );
}

function ReportBoardDropdown({
  boards,
  value,
  onChange,
}: {
  boards: ReportBoardSummary[];
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: globalThis.MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selectedBoard = value === "all" ? null : boards.find((b) => b.boardId === value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-9 cursor-pointer items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-white px-3 text-[13px] font-medium text-[#09090B] shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#D4D4D8] hover:shadow-xs active:scale-[0.98]"
      >
        {selectedBoard ? (
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
            style={{ background: avatarColor(selectedBoard.clientName) }}
          >
            {initials(selectedBoard.clientName)}
          </span>
        ) : (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#F4F4F5] text-[#52525B]">
            <Layers size={12} />
          </span>
        )}
        <span className="max-w-44 truncate">
          {selectedBoard ? selectedBoard.clientName : `All clients (${boards.length})`}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-[#71717A] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            role="listbox"
            className="absolute right-0 z-40 mt-1.5 w-60 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(9,9,11,0.16)]"
          >
            <button
              type="button"
              onClick={() => {
                onChange("all");
                setOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                value === "all"
                  ? "bg-[#F4F4F5] font-semibold text-[#09090B]"
                  : "font-medium text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#18181B] text-white">
                <Layers size={11} />
              </span>
              <span className="flex-1 truncate">All clients ({boards.length})</span>
              {value === "all" && <Check size={14} className="shrink-0 text-[#09090B]" />}
            </button>

            <div className="my-1 border-t border-[#F4F4F5]" />

            <div className="max-h-56 space-y-0.5 overflow-y-auto overscroll-contain" data-lenis-prevent>
              {boards.map((b) => {
                const active = value === b.boardId;
                return (
                  <button
                    key={b.boardId}
                    type="button"
                    onClick={() => {
                      onChange(b.boardId);
                      setOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                      active
                        ? "bg-[#F4F4F5] font-semibold text-[#09090B]"
                        : "font-medium text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                    }`}
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
                      style={{ background: avatarColor(b.clientName) }}
                    >
                      {initials(b.clientName)}
                    </span>
                    <span className="flex-1 truncate">{b.clientName}</span>
                    {active && <Check size={14} className="shrink-0 text-[#09090B]" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
