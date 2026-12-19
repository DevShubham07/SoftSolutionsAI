"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlarmClock,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  FolderKanban,
  Layers,
  ListTodo,
  MessageSquare,
  PlusCircle,
  Search,
  Target,
  TrendingDown,
  TrendingUp,
  User as UserIcon,
  X,
  Zap,
} from "lucide-react";
import {
  AdminReportsView,
  type ReportBoardSummary,
  type ReportTicket,
} from "@/components/client/admin-reports-view";
import {
  DueChip,
  EmptyState,
  PRIORITY,
  PriorityIcon,
  SPRING,
  avatarColor,
  listTheme,
} from "@/components/client/board-ui";

interface TeamReportsViewProps {
  userId: string;
  boards: ReportBoardSummary[];
  tickets: ReportTicket[];
  /** YYYY-MM-DD */
  today: string;
  onSelectTicket: (ticket: ReportTicket) => void;
  onJumpToIssues: (opts?: { boardId?: string; status?: string; assignee?: string; onlyOverdue?: boolean }) => void;
}

type Scope = "boards" | "me";
type Period = 7 | 30 | 90;
type Priority = "Urgent" | "High" | "Medium" | "Low";

const isDoneList = (list: string) => /done|complete|resolved|closed/i.test(list);
const isReviewList = (list: string) => /review|qa|test/i.test(list);

/** When (and by whom) the issue last entered a done column, from its history. */
function doneMove(t: ReportTicket): { at: string; by: string } | null {
  if (!isDoneList(t.list)) return null;
  const moves = (t.history || []).filter((h) => h.action === "moved");
  for (let i = moves.length - 1; i >= 0; i--) {
    const to = /to "([^"]+)"\s*$/.exec(moves[i].details)?.[1];
    if (to && isDoneList(to)) return { at: moves[i].timestamp, by: moves[i].actorId };
  }
  // Created straight into Done, or history predates move tracking.
  return { at: t.updatedAt, by: t.assignee?.userId || "" };
}

/** When (and by whom) the issue entered an In review column, from its history. */
function reviewMove(t: ReportTicket): { at: string; by: string } | null {
  const moves = (t.history || []).filter((h) => h.action === "moved");
  for (let i = moves.length - 1; i >= 0; i--) {
    const to = /to "([^"]+)"\s*$/.exec(moves[i].details)?.[1];
    if (to && isReviewList(to)) return { at: moves[i].timestamp, by: moves[i].actorId };
  }
  if (isReviewList(t.list)) return { at: t.updatedAt, by: t.assignee?.userId || "" };
  return null;
}

function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Local YYYY-MM-DD of an ISO timestamp. */
function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shortDay(ymd: string) {
  return new Date(`${ymd}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "< 1m";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
}

const PRIORITY_RANK: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

const byUrgency = (a: ReportTicket, b: ReportTicket) =>
  (a.dueDate || "9999").localeCompare(b.dueDate || "9999") ||
  (PRIORITY_RANK[a.priority || "Medium"] ?? 2) - (PRIORITY_RANK[b.priority || "Medium"] ?? 2);

/* ====================================================================== */
/* Shell: Board reports (default) and My report, sliding between them     */
/* ====================================================================== */

export function TeamReportsView({ userId, boards, tickets, today, onSelectTicket, onJumpToIssues }: TeamReportsViewProps) {
  const [scope, setScope] = useState<Scope>("boards");
  const tabs = [
    { id: "boards", label: `Board reports (${boards.length})`, icon: <FolderKanban size={13} /> },
    { id: "me", label: "My report", icon: <UserIcon size={13} /> },
  ] as const;
  // Slide direction follows tab order: forward slides in from the right.
  const dir = scope === "me" ? 1 : -1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 text-xs font-medium">
          {tabs.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={scope === s.id}
              onClick={() => setScope(s.id)}
              className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                scope === s.id ? "font-semibold text-[#09090B]" : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              {scope === s.id && (
                <motion.span layoutId="team-report-scope" transition={SPRING} className="absolute inset-0 rounded-md bg-white shadow-2xs" />
              )}
              <span className="relative">{s.icon}</span>
              <span className="relative">{s.label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-[#71717A]">
          {scope === "me" ? "Your own work across the boards you're on." : "Every issue on the boards you're on."}
        </p>
      </div>

      <div className="overflow-x-clip">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={scope}
            custom={dir}
            variants={{
              enter: (d: number) => ({ opacity: 0, x: d * 48 }),
              center: { opacity: 1, x: 0 },
              exit: (d: number) => ({ opacity: 0, x: d * -48 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {scope === "boards" ? (
              <AdminReportsView boards={boards} tickets={tickets} today={today} onSelectTicket={onSelectTicket} onJumpToIssues={onJumpToIssues} />
            ) : (
              <MyReport userId={userId} boards={boards} tickets={tickets} today={today} onSelectTicket={onSelectTicket} onJumpToIssues={onJumpToIssues} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ====================================================================== */
/* My report                                                               */
/* ====================================================================== */

type PaneKind =
  | { kind: "completed" }
  | { kind: "ontime" }
  | { kind: "open" }
  | { kind: "overdue" }
  | { kind: "status"; status: string }
  | { kind: "priority"; priority: Priority }
  | { kind: "board"; boardId: string; clientName: string }
  | { kind: "dueSoon" }
  | { kind: "upcoming" }
  | { kind: "noDue" }
  | { kind: "commented" }
  | { kind: "reported" }
  | { kind: "inReviewCycle" };

function MyReport({ userId, boards, tickets, today, onSelectTicket, onJumpToIssues }: TeamReportsViewProps) {
  const [period, setPeriod] = useState<Period>(30);
  const [pane, setPane] = useState<PaneKind | null>(null);

  const r = useMemo(() => {
    const start = addDays(today, -(period - 1));
    const prevStart = addDays(start, -period);
    const live = tickets.filter((t) => !t.archived);

    // ---- Completed by me (I own it, or I moved it to done) ----
    const completedAll = live
      .map((t) => ({ t, done: doneMove(t) }))
      .filter((x): x is { t: ReportTicket; done: { at: string; by: string } } =>
        Boolean(x.done && (x.t.assignee?.userId === userId || x.done.by === userId))
      )
      .map((x) => ({ ...x, day: localDay(x.done.at) }));
    const completed = completedAll
      .filter((x) => x.day >= start && x.day <= today)
      .map((x) => {
        const rev = reviewMove(x.t);
        const createdMs = Date.parse(x.t.createdAt);
        const doneMs = Date.parse(x.done.at);
        const revMs = rev ? Date.parse(rev.at) : NaN;
        const totalMs = Number.isFinite(doneMs - createdMs) && doneMs >= createdMs ? doneMs - createdMs : null;
        const toReviewMs = Number.isFinite(revMs - createdMs) && revMs >= createdMs ? revMs - createdMs : null;
        return { ...x, reviewAt: rev?.at || null, totalMs, toReviewMs };
      })
      .sort((a, b) => b.done.at.localeCompare(a.done.at));
    const completedDurations = completed.map((x) => x.totalMs).filter((d): d is number => d !== null);
    const fastestMs = completedDurations.length ? Math.min(...completedDurations) : null;
    const slowestMs = completedDurations.length ? Math.max(...completedDurations) : null;
    const avgMs = completedDurations.length
      ? completedDurations.reduce((sum, d) => sum + d, 0) / completedDurations.length
      : null;
    const completedPrev = completedAll.filter((x) => x.day >= prevStart && x.day < start).length;
    const doneDay = new Map(completed.map((x) => [`${x.t.boardId}:${x.t.id}`, x.day]));

    const withDue = completed.filter((x) => x.t.dueDate);
    const onTime = withDue.filter((x) => x.day <= (x.t.dueDate as string)).length;
    const onTimePct = withDue.length ? Math.round((onTime / withDue.length) * 100) : null;

    // ---- Cycle time: creation -> Done ----
    const cycleDaysList = completed
      .map((x) => {
        const ms = Date.parse(x.done.at) - Date.parse(x.t.createdAt);
        return Number.isFinite(ms) && ms >= 0 ? ms / (1000 * 60 * 60 * 24) : null;
      })
      .filter((d): d is number => d !== null);
    const avgCycleDays = cycleDaysList.length
      ? cycleDaysList.reduce((sum, d) => sum + d, 0) / cycleDaysList.length
      : null;

    // ---- Cycle time: creation -> In review ----
    const inReviewItems = live
      .map((t) => ({ t, rev: reviewMove(t) }))
      .filter((x): x is { t: ReportTicket; rev: { at: string; by: string } } =>
        Boolean(x.rev && (x.t.assignee?.userId === userId || x.rev.by === userId))
      )
      .map((x) => ({ ...x, day: localDay(x.rev.at) }))
      .filter((x) => x.day >= start && x.day <= today);
    const reviewCycleDaysList = inReviewItems
      .map((x) => {
        const ms = Date.parse(x.rev.at) - Date.parse(x.t.createdAt);
        return Number.isFinite(ms) && ms >= 0 ? ms / (1000 * 60 * 60 * 24) : null;
      })
      .filter((d): d is number => d !== null);
    const avgReviewCycleDays = reviewCycleDaysList.length
      ? reviewCycleDaysList.reduce((sum, d) => sum + d, 0) / reviewCycleDaysList.length
      : null;
    const inReviewTickets = inReviewItems.map((x) => x.t);

    // ---- Activity & collaboration in period ----
    let myCommentsCount = 0;
    const commentedMap = new Map<string, ReportTicket>();
    let myMovesCount = 0;
    const reportedTickets: ReportTicket[] = [];
    const activeDays = new Set<string>();

    for (const x of completed) activeDays.add(x.day);
    for (const x of inReviewItems) activeDays.add(x.day);

    for (const t of live) {
      const createdDay = localDay(t.createdAt);
      const creatorId = t.createdById || t.history?.find((h) => h.action === "created")?.actorId;
      if (creatorId === userId && createdDay >= start && createdDay <= today) {
        reportedTickets.push(t);
        activeDays.add(createdDay);
      }
      for (const c of t.comments || []) {
        if (c.authorId !== userId) continue;
        const cDay = localDay(c.createdAt);
        if (cDay >= start && cDay <= today) {
          myCommentsCount++;
          commentedMap.set(`${t.boardId}:${t.id}`, t);
          activeDays.add(cDay);
        }
      }
      for (const h of t.history || []) {
        if (h.actorId !== userId || h.action !== "moved") continue;
        const hDay = localDay(h.timestamp);
        if (hDay >= start && hDay <= today) {
          myMovesCount++;
          activeDays.add(hDay);
        }
      }
    }
    const commentedTickets = Array.from(commentedMap.values()).sort(byUrgency);

    // ---- Active streak (days ending today or yesterday) ----
    let streakDays = 0;
    let cursor = activeDays.has(today) ? today : addDays(today, -1);
    while (activeDays.has(cursor)) {
      streakDays++;
      cursor = addDays(cursor, -1);
    }

    // ---- Daily (or weekly, for 90 days) buckets ----
    const bucketDays = period === 90 ? 7 : 1;
    const buckets: { from: string; to: string; completed: number }[] = [];
    for (let from = start; from <= today; from = addDays(from, bucketDays)) {
      const to = bucketDays === 1 ? from : addDays(from, bucketDays - 1);
      buckets.push({ from, to, completed: completed.filter((x) => x.day >= from && x.day <= to).length });
    }

    // ---- My open workload ----
    const open = live.filter((t) => !isDoneList(t.list) && t.assignee?.userId === userId).sort(byUrgency);
    const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
    const weekEnd = addDays(today, 6);
    const dueSoon = open.filter((t) => t.dueDate && t.dueDate >= today && t.dueDate <= weekEnd);
    const upcoming = open.filter((t) => t.dueDate && t.dueDate > weekEnd);
    const noDue = open.filter((t) => !t.dueDate);

    const byBoard = boards
      .map((b) => {
        const mineOpen = open.filter((t) => t.boardId === b.boardId);
        const mineDone = completedAll.filter((x) => x.t.boardId === b.boardId);
        const mineOverdue = overdue.filter((t) => t.boardId === b.boardId);
        return {
          boardId: b.boardId,
          clientName: b.clientName,
          open: mineOpen.length,
          done: mineDone.length,
          overdue: mineOverdue.length,
          total: mineOpen.length + mineDone.length,
        };
      })
      .filter((b) => b.total > 0)
      .sort((a, b) => b.open - a.open || b.done - a.done);

    const allLists = Array.from(new Set(boards.flatMap((b) => b.lists))).filter((l) => !isDoneList(l));
    const byStatus = allLists
      .map((l) => ({ label: l, count: open.filter((t) => t.list === l).length, color: listTheme(l).color }))
      .filter((s) => s.count > 0);
    const byPriority = (["Urgent", "High", "Medium", "Low"] as const).map((p) => ({
      label: p,
      count: open.filter((t) => (t.priority || "Medium") === p).length,
      color: PRIORITY[p].color,
    }));

    // ---- Personal Efficiency Score (0-100, review-aware) ----
    // Work already submitted to "In review" is waiting on reviewers, not the developer.
    const inReviewOpen = open.filter((t) => isReviewList(t.list));
    const actionableOpen = open.filter((t) => !isReviewList(t.list));
    const actionableOverdue = overdue.filter((t) => !isReviewList(t.list));

    // Dev time: creation -> In review (or Done if it skipped In review).
    const devDaysList = [
      ...inReviewItems.map((x) => {
        const ms = Date.parse(x.rev.at) - Date.parse(x.t.createdAt);
        return Number.isFinite(ms) && ms >= 0 ? ms / (1000 * 60 * 60 * 24) : null;
      }),
      ...completed
        .filter((x) => !x.reviewAt)
        .map((x) => (x.totalMs !== null ? x.totalMs / (1000 * 60 * 60 * 24) : null)),
    ].filter((d): d is number => d !== null);
    const avgDevDays = devDaysList.length
      ? devDaysList.reduce((sum, d) => sum + d, 0) / devDaysList.length
      : avgCycleDays;

    const hasData = completed.length > 0 || open.length > 0;
    const onTimeScore = onTimePct !== null ? onTimePct : actionableOverdue.length === 0 ? 100 : 55;
    const totalScope = completed.length + open.length;
    const deliveredCount = completed.length + inReviewOpen.length;
    const clearanceScore = totalScope > 0 ? Math.round((deliveredCount / totalScope) * 100) : 0;
    const overdueScore =
      actionableOpen.length === 0
        ? 100
        : Math.max(0, Math.round((1 - actionableOverdue.length / Math.max(1, actionableOpen.length)) * 100));
    const speedScore =
      avgDevDays === null
        ? 75
        : avgDevDays <= 2
          ? 100
          : avgDevDays <= 5
            ? 85
            : avgDevDays <= 10
              ? 65
              : 45;
    const efficiencyScore = hasData
      ? Math.round(onTimeScore * 0.35 + clearanceScore * 0.3 + overdueScore * 0.2 + speedScore * 0.15)
      : null;
    const weeklyPace = Math.round((completed.length / (period / 7)) * 10) / 10;

    return {
      completed,
      completedPrev,
      fastestMs,
      slowestMs,
      avgMs,
      doneDay,
      withDue,
      onTime,
      onTimePct,
      avgCycleDays,
      avgReviewCycleDays,
      inReviewTickets,
      myCommentsCount,
      commentedTickets,
      myMovesCount,
      reportedTickets,
      streakDays,
      activeDaysCount: activeDays.size,
      buckets,
      open,
      overdue,
      dueSoon,
      upcoming,
      noDue,
      byBoard,
      byStatus,
      byPriority,
      efficiencyScore,
      onTimeScore,
      clearanceScore,
      overdueScore,
      speedScore,
      weeklyPace,
      inReviewOpenCount: inReviewOpen.length,
      actionableOverdueCount: actionableOverdue.length,
    };
  }, [tickets, boards, userId, today, period]);

  const maxCompleted = Math.max(1, ...r.buckets.map((b) => b.completed));
  const trend = trendOf(r.completed.length, r.completedPrev);

  /* What the side pane shows for each kind */
  const paneData = (() => {
    if (!pane) return null;
    switch (pane.kind) {
      case "completed":
        return {
          title: `Completed · last ${period} days`,
          color: "#16A34A",
          icon: <CheckCircle2 size={15} />,
          items: r.completed.map((x) => x.t),
          showDone: true,
        };
      case "ontime":
        return {
          title: "Completed with a due date",
          color: "#2563EB",
          icon: <Target size={15} />,
          items: r.withDue.map((x) => x.t),
          showDone: true,
          summary: r.withDue.length ? `${r.onTime} of ${r.withDue.length} finished on time` : undefined,
        };
      case "open":
        return {
          title: "Open on me",
          color: "#D97706",
          icon: <ListTodo size={15} />,
          items: r.open,
          jump: { assignee: userId },
        };
      case "overdue":
        return {
          title: "Overdue on me",
          color: "#DC2626",
          icon: <AlarmClock size={15} />,
          items: r.overdue,
          jump: { assignee: userId, onlyOverdue: true },
        };
      case "status":
        return {
          title: `${pane.status} · mine`,
          color: listTheme(pane.status).color,
          icon: <Clock size={15} />,
          items: r.open.filter((t) => t.list === pane.status),
          jump: { assignee: userId, status: pane.status },
        };
      case "priority":
        return {
          title: `${pane.priority} priority · mine`,
          color: PRIORITY[pane.priority].color,
          icon: <PriorityIcon priority={pane.priority} size={15} />,
          items: r.open.filter((t) => (t.priority || "Medium") === pane.priority),
          jump: { assignee: userId },
        };
      case "board":
        return {
          title: `${pane.clientName} · mine`,
          color: avatarColor(pane.clientName),
          icon: <FolderKanban size={15} />,
          items: r.open.filter((t) => t.boardId === pane.boardId),
          jump: { boardId: pane.boardId, assignee: userId },
        };
      case "dueSoon":
        return {
          title: "Due in 7 days · mine",
          color: "#D97706",
          icon: <CalendarClock size={15} />,
          items: r.dueSoon,
          jump: { assignee: userId },
        };
      case "upcoming":
        return {
          title: "Due later · mine",
          color: "#2563EB",
          icon: <CalendarClock size={15} />,
          items: r.upcoming,
          jump: { assignee: userId },
        };
      case "noDue":
        return {
          title: "No due date · mine",
          color: "#71717A",
          icon: <CalendarClock size={15} />,
          items: r.noDue,
          jump: { assignee: userId },
        };
      case "commented":
        return {
          title: `Commented · last ${period}d`,
          color: "#2563EB",
          icon: <MessageSquare size={15} />,
          items: r.commentedTickets,
        };
      case "reported":
        return {
          title: `Created by me · last ${period}d`,
          color: "#7C3AED",
          icon: <PlusCircle size={15} />,
          items: r.reportedTickets,
        };
      case "inReviewCycle":
        return {
          title: `Moved to In review · last ${period}d`,
          color: "#0284C7",
          icon: <Clock size={15} />,
          items: r.inReviewTickets,
          summary:
            r.avgReviewCycleDays !== null
              ? `Avg ${r.avgReviewCycleDays.toFixed(1)}d from creation to In review`
              : undefined,
        };
    }
  })();

  return (
    <div className="space-y-5">
      {/* Period */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#09090B]">
          Last {period} days{" "}
          <span className="font-normal text-[#71717A]">
            · {shortDay(addDays(today, -(period - 1)))} – {shortDay(today)}
          </span>
        </h2>
        <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-white p-0.5 text-xs font-medium">
          {([7, 30, 90] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                period === p ? "bg-[#18181B] text-white" : "text-[#52525B] hover:bg-[#F4F4F5]"
              }`}
            >
              {p}d
            </button>
          ))}
        </div>
      </div>

      {/* KPIs: each opens its issues in the side pane */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi
          icon={<CheckCircle2 size={16} />}
          color="#16A34A"
          label="Completed"
          value={r.completed.length}
          trend={trend}
          active={pane?.kind === "completed"}
          onClick={() => setPane({ kind: "completed" })}
        />
        <Kpi
          icon={<Target size={16} />}
          color="#2563EB"
          label="On-time rate"
          value={r.onTimePct === null ? "—" : `${r.onTimePct}%`}
          active={pane?.kind === "ontime"}
          onClick={() => setPane({ kind: "ontime" })}
        />
        <Kpi
          icon={<Clock size={16} />}
          color="#7C3AED"
          label="Avg to Done"
          value={r.avgCycleDays === null ? "—" : `${r.avgCycleDays.toFixed(1)}d`}
          active={pane?.kind === "completed"}
          onClick={() => setPane({ kind: "completed" })}
        />
        <Kpi
          icon={<Clock size={16} />}
          color="#0284C7"
          label="Avg to In review"
          value={r.avgReviewCycleDays === null ? "—" : `${r.avgReviewCycleDays.toFixed(1)}d`}
          active={pane?.kind === "inReviewCycle"}
          onClick={() => setPane({ kind: "inReviewCycle" })}
        />
        <Kpi
          icon={<ListTodo size={16} />}
          color="#D97706"
          label="Open on me"
          value={r.open.length}
          active={pane?.kind === "open"}
          onClick={() => setPane({ kind: "open" })}
        />
        <Kpi
          icon={<AlarmClock size={16} />}
          color="#DC2626"
          label="Overdue"
          value={r.overdue.length}
          danger={r.overdue.length > 0}
          active={pane?.kind === "overdue"}
          onClick={() => setPane({ kind: "overdue" })}
        />
      </div>

      {/* Efficiency score */}
      <Card
        icon={<Zap size={16} />}
        title="My efficiency"
        hint={
          <span className="text-xs font-medium text-[#52525B]">
            Pace: <span className="font-semibold text-[#09090B]">{r.weeklyPace}</span> issues/week
          </span>
        }
      >
        {r.efficiencyScore === null ? (
          <EmptyState icon={<Zap size={20} />} text="Complete or take on issues to see your efficiency score." />
        ) : (
          (() => {
            const score = r.efficiencyScore;
            const tier =
              score >= 80
                ? { label: "High efficiency", color: "#16A34A", soft: "#F0FDF4" }
                : score >= 55
                  ? { label: "Steady pace", color: "#2563EB", soft: "#EFF6FF" }
                  : { label: "Needs focus", color: "#D97706", soft: "#FFFBEB" };
            const factors = [
              { label: "On-time delivery (35%)", value: r.onTimeScore, color: "#2563EB" },
              { label: "Delivered / in review (30%)", value: r.clearanceScore, color: "#16A34A" },
              { label: "Overdue control (20%)", value: r.overdueScore, color: "#D97706" },
              { label: "Dev speed to review (15%)", value: r.speedScore, color: "#7C3AED" },
            ];
            return (
              <div className="mt-4 grid grid-cols-1 items-center gap-6 md:grid-cols-[240px_1fr]">
                <div className="flex items-center gap-4 rounded-xl border border-[#F4F4F5] bg-[#FAFAFA] p-4">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold tabular-nums"
                    style={{ background: tier.soft, color: tier.color, boxShadow: `inset 0 0 0 2px ${tier.color}33` }}
                  >
                    {score}%
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#09090B]">{tier.label}</p>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      {r.actionableOverdueCount > 0
                        ? `Clear ${r.actionableOverdueCount} overdue ${r.actionableOverdueCount === 1 ? "issue" : "issues"} to boost your score.`
                        : r.inReviewOpenCount > 0
                          ? `${r.completed.length} done · ${r.inReviewOpenCount} awaiting review`
                          : `${r.completed.length} completed · ${r.open.length} open`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {factors.map((f) => (
                    <div key={f.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#52525B]">{f.label}</span>
                        <span className="font-semibold tabular-nums text-[#09090B]">{f.value}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ background: f.color }}
                          initial={{ width: 0 }}
                          animate={{ width: `${f.value}%` }}
                          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()
        )}
      </Card>

      {/* Output over time + Activity & collaboration */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card icon={<BarChart3 size={16} />} title={period === 90 ? "Completed per week" : "Completed per day"} hint={`${r.completed.length} total`}>
            <div className="relative mt-4 flex h-44 items-end gap-1 border-b border-[#F4F4F5] sm:gap-1.5">
              {r.completed.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium text-[#09090B]">Nothing completed yet</p>
                  <p className="mt-0.5 max-w-xs text-xs text-[#71717A]">Bars appear as you move your issues to Done.</p>
                </div>
              )}
              {r.buckets.map((b, i) => {
                const isToday = b.to >= today && b.from <= today;
                const label = b.from === b.to ? shortDay(b.from) : `${shortDay(b.from)} – ${shortDay(b.to)}`;
                return (
                  <button
                    key={b.from}
                    type="button"
                    disabled={b.completed === 0}
                    onClick={() => setPane({ kind: "completed" })}
                    className="group relative flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end disabled:cursor-default"
                    title={`${label}: ${b.completed} completed`}
                  >
                    <motion.span
                      className="w-full max-w-6 rounded-t-sm bg-[#22A06B] transition-opacity group-hover:opacity-80"
                      initial={{ height: 0 }}
                      animate={{ height: `${(b.completed / maxCompleted) * 100}%` }}
                      transition={{ duration: 0.5, delay: Math.min(i, 30) * 0.01, ease: [0.16, 1, 0.3, 1] }}
                      style={{ minHeight: b.completed ? 3 : 0 }}
                    />
                    {isToday && <span className="absolute -bottom-2.5 h-1 w-1 rounded-full bg-[#2563EB]" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex justify-between text-[11px] tabular-nums text-[#A1A1AA]">
              <span>{shortDay(r.buckets[0]?.from || today)}</span>
              <span>Today</span>
            </div>
          </Card>
        </div>

        <Card
          icon={<Activity size={16} />}
          title="My activity"
          hint={
            r.streakDays > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[11px] font-semibold text-[#EA580C]">
                <Flame size={11} /> {r.streakDays}d streak
              </span>
            ) : (
              `${r.activeDaysCount} active ${r.activeDaysCount === 1 ? "day" : "days"}`
            )
          }
        >
          <ul className="-mx-2 mt-3 space-y-1">
            <li>
              <RowButton
                disabled={r.commentedTickets.length === 0}
                active={pane?.kind === "commented"}
                onClick={() => setPane({ kind: "commented" })}
              >
                <MessageSquare size={14} className="shrink-0 text-[#2563EB]" />
                <span className="flex-1 truncate text-[#52525B]">Comments posted</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.myCommentsCount}</span>
              </RowButton>
            </li>
            <li>
              <RowButton onClick={() => setPane({ kind: "open" })}>
                <Layers size={14} className="shrink-0 text-[#D97706]" />
                <span className="flex-1 truncate text-[#52525B]">Status moves</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.myMovesCount}</span>
              </RowButton>
            </li>
            <li>
              <RowButton
                disabled={r.reportedTickets.length === 0}
                active={pane?.kind === "reported"}
                onClick={() => setPane({ kind: "reported" })}
              >
                <PlusCircle size={14} className="shrink-0 text-[#7C3AED]" />
                <span className="flex-1 truncate text-[#52525B]">Issues created</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.reportedTickets.length}</span>
              </RowButton>
            </li>
            <li>
              <RowButton
                disabled={r.inReviewTickets.length === 0}
                active={pane?.kind === "inReviewCycle"}
                onClick={() => setPane({ kind: "inReviewCycle" })}
              >
                <Clock size={14} className="shrink-0 text-[#0284C7]" />
                <span className="flex-1 truncate text-[#52525B]">Moved to In review</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.inReviewTickets.length}</span>
              </RowButton>
            </li>
          </ul>
          <p className="mt-3 border-t border-[#F4F4F5] pt-2.5 text-[11px] text-[#71717A]">
            Active on <span className="font-semibold text-[#09090B]">{r.activeDaysCount}</span> of the last {period} days.
          </p>
        </Card>
      </div>

      {/* Workload by board + Schedule */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card icon={<FolderKanban size={16} />} title="My work by board" hint={`${r.byBoard.length} boards`}>
          {r.byBoard.length === 0 ? (
            <EmptyState icon={<FolderKanban size={20} />} text="No issues assigned or completed on your boards yet." />
          ) : (
            <ul className="-mx-2 mt-3 space-y-1">
              {r.byBoard.map((b) => {
                const pct = b.total > 0 ? Math.round((b.done / b.total) * 100) : 0;
                return (
                  <li key={b.boardId}>
                    <RowButton
                      active={pane?.kind === "board" && pane.boardId === b.boardId}
                      onClick={() => setPane({ kind: "board", boardId: b.boardId, clientName: b.clientName })}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: avatarColor(b.clientName) }} />
                      <span className="min-w-0 flex-1 truncate font-medium text-[#18181B]">{b.clientName}</span>
                      {b.overdue > 0 && (
                        <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#DC2626]">
                          {b.overdue} overdue
                        </span>
                      )}
                      <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-[#71717A]">
                        {b.open} open · {pct}%
                      </span>
                    </RowButton>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card icon={<CalendarClock size={16} />} title="My schedule & due dates" hint={`${r.open.length} open`}>
          <ul className="-mx-2 mt-3 space-y-1">
            <li>
              <RowButton
                disabled={r.overdue.length === 0}
                active={pane?.kind === "overdue"}
                onClick={() => setPane({ kind: "overdue" })}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#DC2626]" />
                <span className="flex-1 text-[#52525B]">Overdue</span>
                <span className={`font-semibold tabular-nums ${r.overdue.length ? "text-[#DC2626]" : "text-[#09090B]"}`}>
                  {r.overdue.length}
                </span>
              </RowButton>
            </li>
            <li>
              <RowButton
                disabled={r.dueSoon.length === 0}
                active={pane?.kind === "dueSoon"}
                onClick={() => setPane({ kind: "dueSoon" })}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#D97706]" />
                <span className="flex-1 text-[#52525B]">Due in next 7 days</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.dueSoon.length}</span>
              </RowButton>
            </li>
            <li>
              <RowButton
                disabled={r.upcoming.length === 0}
                active={pane?.kind === "upcoming"}
                onClick={() => setPane({ kind: "upcoming" })}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                <span className="flex-1 text-[#52525B]">Due later</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.upcoming.length}</span>
              </RowButton>
            </li>
            <li>
              <RowButton
                disabled={r.noDue.length === 0}
                active={pane?.kind === "noDue"}
                onClick={() => setPane({ kind: "noDue" })}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#A1A1AA]" />
                <span className="flex-1 text-[#52525B]">No due date</span>
                <span className="font-semibold tabular-nums text-[#09090B]">{r.noDue.length}</span>
              </RowButton>
            </li>
          </ul>
        </Card>
      </div>

      {/* Open workload: every part opens the side pane */}
      <Card
        icon={<Clock size={16} />}
        title="My open workload"
        hint={
          <button type="button" onClick={() => setPane({ kind: "open" })} className="cursor-pointer font-medium text-[#52525B] hover:text-[#09090B]">
            {r.open.length} issues →
          </button>
        }
      >
        {r.open.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={22} />} text="Nothing open is assigned to you." />
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* By status */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">By status</p>
              <div className="mt-2 flex h-2.5 gap-px overflow-hidden rounded-full bg-[#F4F4F5]">
                {r.byStatus.map((s) => (
                  <motion.button
                    key={s.label}
                    type="button"
                    aria-label={`${s.label}: ${s.count}`}
                    title={`${s.label}: ${s.count}`}
                    onClick={() => setPane({ kind: "status", status: s.label })}
                    className="h-full cursor-pointer transition-opacity hover:opacity-75"
                    style={{ background: s.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(s.count / r.open.length) * 100}%` }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  />
                ))}
              </div>
              <ul className="-mx-2 mt-2.5 space-y-0.5">
                {r.byStatus.map((s) => (
                  <li key={s.label}>
                    <RowButton
                      active={pane?.kind === "status" && pane.status === s.label}
                      onClick={() => setPane({ kind: "status", status: s.label })}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                      <span className="flex-1 truncate text-[#52525B]">{s.label}</span>
                      <span className="font-semibold tabular-nums text-[#09090B]">{s.count}</span>
                    </RowButton>
                  </li>
                ))}
              </ul>
            </div>

            {/* By priority */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">By priority</p>
              <ul className="-mx-2 mt-1.5 space-y-0.5">
                {r.byPriority.map((p) => (
                  <li key={p.label}>
                    <RowButton
                      disabled={p.count === 0}
                      active={pane?.kind === "priority" && pane.priority === p.label}
                      onClick={() => setPane({ kind: "priority", priority: p.label })}
                    >
                      <span className="flex w-20 shrink-0 items-center gap-1.5 text-[#52525B]">
                        <PriorityIcon priority={p.label} size={13} />
                        {p.label}
                      </span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                        <motion.span
                          className="block h-full rounded-full"
                          style={{ background: p.color }}
                          initial={{ width: 0 }}
                          animate={{ width: `${(p.count / r.open.length) * 100}%` }}
                          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </span>
                      <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-[#09090B]">{p.count}</span>
                    </RowButton>
                  </li>
                ))}
              </ul>
            </div>

            {/* Overdue */}
            <div>
              <button
                type="button"
                onClick={() => setPane({ kind: "overdue" })}
                className="flex w-full cursor-pointer items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#71717A] hover:text-[#09090B]"
              >
                <span className="flex items-center gap-1.5">
                  <AlarmClock size={12} className={r.overdue.length ? "text-[#DC2626]" : ""} /> Overdue
                </span>
                <span className={r.overdue.length ? "text-[#DC2626]" : ""}>{r.overdue.length} →</span>
              </button>
              {r.overdue.length === 0 ? (
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
                  <CheckCircle2 size={14} /> Nothing overdue.
                </p>
              ) : (
                <ul className="-mx-2 mt-1.5 space-y-0.5">
                  {r.overdue.slice(0, 5).map((t) => (
                    <li key={`${t.boardId}:${t.id}`}>
                      <RowButton onClick={() => onSelectTicket(t)}>
                        <span className="shrink-0 font-mono text-[11px] text-[#71717A]">{t.ticketKey}</span>
                        <span className="min-w-0 flex-1 truncate font-medium text-[#18181B]">{t.title}</span>
                        <DueChip dueDate={t.dueDate} today={today} isDone={false} />
                      </RowButton>
                    </li>
                  ))}
                  {r.overdue.length > 5 && (
                    <li>
                      <RowButton onClick={() => setPane({ kind: "overdue" })}>
                        <span className="text-[#52525B]">+{r.overdue.length - 5} more</span>
                      </RowButton>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Completed list */}
      <Card
        icon={<CheckCircle2 size={16} />}
        title="Completed by me"
        hint={
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {r.fastestMs !== null && (
              <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 font-medium text-[#15803D]">
                Fastest: {formatDurationMs(r.fastestMs)}
              </span>
            )}
            {r.avgMs !== null && (
              <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#1D4ED8]">
                Avg: {formatDurationMs(r.avgMs)}
              </span>
            )}
            {r.slowestMs !== null && (
              <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 font-medium text-[#52525B]">
                Slowest: {formatDurationMs(r.slowestMs)}
              </span>
            )}
            <span className="text-[#71717A]">
              {r.completed.length} in {period}d
            </span>
          </div>
        }
      >
        {r.completed.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={22} />} text="Nothing completed in this period yet." />
        ) : (
          <div className="-mx-2 mt-3 overflow-x-auto">
            <table className="w-full min-w-[54rem] text-left text-xs">
              <thead className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                <tr>
                  <th className="px-2 py-2">Issue</th>
                  <th className="px-2 py-2">Board</th>
                  <th className="px-2 py-2">Created</th>
                  <th className="px-2 py-2">In review</th>
                  <th className="px-2 py-2">Done</th>
                  <th className="px-2 py-2">Cycle time</th>
                  <th className="px-2 py-2 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {r.completed.slice(0, 12).map(({ t, done, day, reviewAt, totalMs, toReviewMs }) => (
                  <tr key={`${t.boardId}:${t.id}`} onClick={() => onSelectTicket(t)} className="cursor-pointer transition-colors hover:bg-[#F7F9FC]">
                    <td className="max-w-[16rem] px-2 py-2.5">
                      <span className="flex items-center gap-2">
                        <PriorityIcon priority={t.priority} size={13} />
                        <span className="shrink-0 font-mono text-[11px] text-[#71717A]">{t.ticketKey}</span>
                        <span className="truncate font-medium text-[#18181B]">{t.title}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-[#52525B]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: avatarColor(t.clientName) }} />
                        {t.clientName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 tabular-nums text-[#52525B]">
                      {formatDateTime(t.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 tabular-nums text-[#52525B]">
                      {reviewAt ? (
                        <span>
                          {formatDateTime(reviewAt)}
                          {toReviewMs !== null && (
                            <span className="ml-1 text-[10.5px] text-[#0284C7]">({formatDurationMs(toReviewMs)})</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-[#A1A1AA]">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 tabular-nums text-[#52525B]">
                      {formatDateTime(done.at)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 tabular-nums">
                      {totalMs !== null ? (
                        <span className="rounded bg-[#F0FDF4] px-1.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          {formatDurationMs(totalMs)}
                        </span>
                      ) : (
                        <span className="text-[#A1A1AA]">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-right">
                      <OnTimeBadge dueDate={t.dueDate} doneDay={day} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <AnimatePresence>
        {paneData && (
          <IssuesPane
            key={JSON.stringify(pane)}
            title={paneData.title}
            color={paneData.color}
            icon={paneData.icon}
            summary={"summary" in paneData ? paneData.summary : undefined}
            items={paneData.items}
            today={today}
            doneDay={"showDone" in paneData && paneData.showDone ? r.doneDay : null}
            onClose={() => setPane(null)}
            onOpenIssue={(t) => {
              setPane(null);
              onSelectTicket(t);
            }}
            onJump={
              "jump" in paneData && paneData.jump
                ? () => {
                    setPane(null);
                    onJumpToIssues(paneData.jump);
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ====================================================================== */
/* Side pane                                                               */
/* ====================================================================== */

function IssuesPane({
  title,
  color,
  icon,
  summary,
  items,
  today,
  doneDay,
  onClose,
  onOpenIssue,
  onJump,
}: {
  title: string;
  color: string;
  icon: ReactNode;
  summary?: string;
  items: ReportTicket[];
  today: string;
  /** Set for completed lists: shows the completion day and on-time badge. */
  doneDay: Map<string, string> | null;
  onClose: () => void;
  onOpenIssue: (t: ReportTicket) => void;
  onJump?: () => void;
}) {
  const [query, setQuery] = useState("");

  // Escape: leave the search box first, otherwise close.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && el.tagName === "INPUT") {
        el.blur();
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const shown = q
    ? items.filter((t) => `${t.ticketKey} ${t.title} ${t.clientName}`.toLowerCase().includes(q))
    : items;
  // Group by board so work for different clients stays apart.
  const groups = Array.from(new Set(shown.map((t) => t.boardId))).map((boardId) => ({
    boardId,
    name: shown.find((t) => t.boardId === boardId)?.clientName || boardId,
    items: shown.filter((t) => t.boardId === boardId),
  }));

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]"
      />
      <motion.aside
        role="dialog"
        aria-label={title}
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 40 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${color}1A`, color }}>
              {icon}
            </span>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-sm font-semibold text-[#09090B]">{title}</h2>
                <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#52525B]">
                  {items.length}
                </span>
              </div>
              {summary && <p className="text-xs text-[#71717A]">{summary}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by key, title or board…"
              className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
            />
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2" data-lenis-prevent>
          {groups.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#71717A]">{items.length === 0 ? "Nothing here." : "No issues match."}</p>
          ) : (
            groups.map((g) => (
              <section key={g.boardId} className="mb-2">
                <p className="sticky top-0 z-[1] flex items-center gap-2 bg-white/95 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#71717A] backdrop-blur">
                  <span className="h-2 w-2 rounded-full" style={{ background: avatarColor(g.name) }} />
                  <span className="truncate">{g.name}</span>
                  <span className="rounded-full bg-[#F4F4F5] px-1.5 text-[10px] tabular-nums">{g.items.length}</span>
                </p>
                <ul>
                  {g.items.map((t) => {
                    const theme = listTheme(t.list);
                    const day = doneDay?.get(`${t.boardId}:${t.id}`);
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => onOpenIssue(t)}
                          className="group relative flex w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg px-2 py-2 text-left transition-colors hover:bg-[#F7F9FC]"
                        >
                          <span
                            aria-hidden
                            className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
                            style={{ background: color }}
                          />
                          <PriorityIcon priority={t.priority} />
                          <div className="min-w-0 flex-1">
                            <p className="flex min-w-0 items-baseline gap-2">
                              <span className="shrink-0 font-mono text-[11px] font-medium text-[#71717A]">{t.ticketKey}</span>
                              <span className="truncate text-[13px] font-medium text-[#18181B] group-hover:text-[#2563EB]">{t.title}</span>
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className="rounded px-1.5 py-px text-[11px] font-medium"
                                style={{ background: theme.soft, color: theme.text }}
                              >
                                {t.list}
                              </span>
                              {day ? (
                                <>
                                  <span className="text-[11px] tabular-nums text-[#71717A]">Done {shortDay(day)}</span>
                                  <OnTimeBadge dueDate={t.dueDate} doneDay={day} />
                                </>
                              ) : (
                                <DueChip dueDate={t.dueDate} dueLabel={t.dueLabel} today={today} isDone={false} />
                              )}
                            </div>
                          </div>
                          <ChevronRight size={14} className="shrink-0 text-[#D4D4D8] transition group-hover:translate-x-0.5 group-hover:text-[#2563EB]" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>

        {onJump && (
          <div className="border-t border-[#E4E4E7] px-4 py-3">
            <button
              type="button"
              onClick={onJump}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-[13px] font-semibold text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98]"
            >
              Open in Issues <ArrowRight size={15} />
            </button>
          </div>
        )}
      </motion.aside>
    </>
  );
}

/* ====================================================================== */
/* Pieces                                                                  */
/* ====================================================================== */

function trendOf(now: number, prev: number): number | null {
  if (prev === 0) return now > 0 ? 100 : null;
  return Math.round(((now - prev) / prev) * 100);
}

function OnTimeBadge({ dueDate, doneDay }: { dueDate: string | null; doneDay: string }) {
  if (!dueDate) return <span className="text-[11px] text-[#A1A1AA]">No due date</span>;
  return doneDay > dueDate ? (
    <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#DC2626]">Late</span>
  ) : (
    <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">On time</span>
  );
}

function Kpi({
  icon,
  color,
  label,
  value,
  trend,
  danger,
  active,
  onClick,
}: {
  icon: ReactNode;
  color: string;
  label: string;
  value: ReactNode;
  trend?: number | null;
  danger?: boolean;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group cursor-pointer rounded-xl border bg-white p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs ${
        active ? "border-[#18181B]" : danger ? "border-[#FECACA] hover:border-[#FCA5A5]" : "border-[#E4E4E7] hover:border-[#D4D4D8]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#71717A]">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ color, background: `${color}14` }}>
          {icon}
        </span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`text-2xl font-semibold tabular-nums ${danger ? "text-[#DC2626]" : "text-[#09090B]"}`}>{value}</span>
        {typeof trend === "number" && trend !== 0 && (
          <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${trend > 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
            {trend > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
    </button>
  );
}

function RowButton({
  children,
  onClick,
  active,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs transition-colors disabled:cursor-default disabled:opacity-50 ${
        active ? "bg-[#F4F4F5]" : "hover:bg-[#F7F9FC] disabled:hover:bg-transparent"
      }`}
    >
      {children}
    </button>
  );
}

function Card({ icon, title, hint, children }: { icon: ReactNode; title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]">
            {icon}
          </span>
          {title}
        </h2>
        {hint && <span className="text-xs text-[#71717A]">{hint}</span>}
      </div>
      {children}
    </section>
  );
}
