"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlarmClock,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Clock,
  Hand,
  Inbox,
  KanbanSquare,
  ListTodo,
  MessageSquareReply,
  Plus,
  Search,
  User as UserIcon,
  X,
} from "lucide-react";
import type { BoardCard } from "@/lib/client-storage";
import { isStaff } from "@/lib/roles";
import {
  Avatar,
  DueChip,
  EmptyState,
  Panel,
  PriorityIcon,
  SPRING,
  StatCard,
  avatarColor,
  initials,
  listTheme,
} from "@/components/client/board-ui";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface TeamDashBoard {
  boardId: string;
  clientName: string;
  lists: string[];
}

export interface TeamDashEntry {
  card: BoardCard;
  key: string;
  b: TeamDashBoard;
  isDone: boolean;
  isInProgress: boolean;
  isOverdue: boolean;
}

export interface TeamDashActivity {
  id: string;
  boardId: string;
  boardName: string;
  cardId: string;
  cardKey: string;
  kind: "comment" | "history";
  actorName: string;
  text: string;
  timestamp: string;
}

interface TeamDashboardProps {
  userId: string;
  userName: string;
  boards: TeamDashBoard[];
  entries: TeamDashEntry[];
  activity: TeamDashActivity[];
  /** Local YYYY-MM-DD. */
  today: string;
  saving: boolean;
  onOpen: (boardId: string, cardId: string) => void;
  onAssignToMe: (boardId: string, cardId: string) => void;
  onCreate: () => void;
  onOpenBoard: () => void;
  /** Opens one board's Kanban. */
  onOpenBoardById: (boardId: string) => void;
  /** Opens Create issue on the given board. */
  onCreateOnBoard: (boardId: string) => void;
}

type WorkTab = "today" | "week" | "reply" | "all";

/* ------------------------------------------------------------------ */
/* Date helpers (all on YYYY-MM-DD strings, so no timezone drift)      */
/* ------------------------------------------------------------------ */

function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() + days);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function daysBetween(from: string, to: string) {
  return Math.round(
    (new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000
  );
}

function dueRelative(ymd: string, today: string) {
  const d = daysBetween(today, ymd);
  if (d < 0) return `${-d}d late`;
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  return `in ${d}d`;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const PRIORITY_RANK: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

function greeting(now: Date) {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** The newest top-level-or-reply comment on the card, if it came from a client: the ball is in our court. */
function awaitingReply(card: BoardCard): boolean {
  const comments = card.comments || [];
  if (comments.length === 0) return false;
  const last = [...comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[comments.length - 1];
  return !isStaff(last.authorRole);
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function TeamDashboard({
  userId,
  userName,
  boards,
  entries,
  activity,
  today,
  saving,
  onOpen,
  onAssignToMe,
  onCreate,
  onOpenBoard,
  onOpenBoardById,
  onCreateOnBoard,
}: TeamDashboardProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [tab, setTab] = useState<WorkTab>("today");
  const [paneBoardId, setPaneBoardId] = useState<string | null>(null);
  const paneBoard = boards.find((b) => b.boardId === paneBoardId) || null;

  // Live clock, ticking on the minute (rendered client-side only to avoid hydration drift).
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000));
    };
    const init = window.setTimeout(tick, 0);
    return () => {
      window.clearTimeout(init);
      window.clearTimeout(timer);
    };
  }, []);

  const weekEnd = addDays(today, 7);
  const firstName = userName.split(" ")[0] || userName;

  const d = useMemo(() => {
    const open = entries.filter((e) => !e.isDone);
    const mine = open.filter((e) => e.card.assignee?.userId === userId);
    const mineOverdue = mine.filter((e) => e.isOverdue);
    const mineDueToday = mine.filter((e) => e.card.dueDate === today);
    const mineInProgress = mine.filter((e) => e.isInProgress);
    const mineWeek = mine.filter((e) => e.card.dueDate && e.card.dueDate <= weekEnd);
    const mineReply = mine.filter((e) => awaitingReply(e.card));
    // "Focus today": late, due today, or already being worked on.
    const mineToday = mine.filter(
      (e) => e.isOverdue || e.card.dueDate === today || e.isInProgress
    );
    const unassigned = open
      .filter((e) => !e.card.assignee)
      .sort(
        (a, b) =>
          (PRIORITY_RANK[a.card.priority || "Medium"] ?? 2) - (PRIORITY_RANK[b.card.priority || "Medium"] ?? 2) ||
          (a.card.dueDate || "9999").localeCompare(b.card.dueDate || "9999")
      );
    const clientRequests = unassigned.filter((e) => e.card.createdByRole === "client");
    const doneCount = entries.filter((e) => e.isDone).length;
    const pct = entries.length > 0 ? Math.round((doneCount / entries.length) * 100) : 0;
    return {
      open,
      mine,
      mineOverdue,
      mineDueToday,
      mineInProgress,
      mineWeek,
      mineReply,
      mineToday,
      unassigned,
      clientRequests,
      pct,
    };
  }, [entries, userId, today, weekEnd]);

  const byUrgency = (list: TeamDashEntry[]) =>
    [...list].sort(
      (a, b) =>
        Number(b.isOverdue) - Number(a.isOverdue) ||
        (a.card.dueDate || "9999").localeCompare(b.card.dueDate || "9999") ||
        (PRIORITY_RANK[a.card.priority || "Medium"] ?? 2) - (PRIORITY_RANK[b.card.priority || "Medium"] ?? 2)
    );

  const workLists: Record<WorkTab, TeamDashEntry[]> = {
    today: byUrgency(d.mineToday),
    week: byUrgency(d.mineWeek),
    reply: byUrgency(d.mineReply),
    all: byUrgency(d.mine),
  };
  const shownWork = workLists[tab];

  const jumpTo = (id: string, nextTab?: WorkTab) => {
    if (nextTab) setTab(nextTab);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /* Due soon: everything with a date on my boards, next 14 days + overdue */
  const dueGroups = useMemo(() => {
    const dated = d.open
      .filter((e) => e.card.dueDate && e.card.dueDate <= addDays(today, 14))
      .sort((a, b) => (a.card.dueDate as string).localeCompare(b.card.dueDate as string));
    return [
      {
        id: "overdue",
        label: "Overdue",
        color: "#DC2626",
        soft: "#FEF2F2",
        border: "#FECACA",
        items: dated.filter((e) => (e.card.dueDate as string) < today),
      },
      {
        id: "today",
        label: "Today",
        color: "#D97706",
        soft: "#FFFBEB",
        border: "#FDE68A",
        items: dated.filter((e) => e.card.dueDate === today),
      },
      {
        id: "week",
        label: "Next 7 days",
        color: "#2563EB",
        soft: "#EFF6FF",
        border: "#BFDBFE",
        items: dated.filter((e) => (e.card.dueDate as string) > today && (e.card.dueDate as string) <= weekEnd),
      },
      {
        id: "later",
        label: "Later",
        color: "#71717A",
        soft: "#F4F4F5",
        border: "#E4E4E7",
        items: dated.filter((e) => (e.card.dueDate as string) > weekEnd),
      },
    ];
  }, [d.open, today, weekEnd]);
  const dueCount = dueGroups.reduce((n, g) => n + g.items.length, 0);

  const chips = [
    {
      key: "overdue",
      n: d.mineOverdue.length,
      label: "overdue",
      icon: <AlarmClock size={13} />,
      color: "#DC2626",
      soft: "#FEF2F2",
      onClick: () => jumpTo("team-my-work", "today"),
    },
    {
      key: "today",
      n: d.mineDueToday.length,
      label: "due today",
      icon: <CalendarClock size={13} />,
      color: "#D97706",
      soft: "#FFFBEB",
      onClick: () => jumpTo("team-my-work", "today"),
    },
    {
      key: "reply",
      n: d.mineReply.length,
      label: d.mineReply.length === 1 ? "client reply waiting" : "client replies waiting",
      icon: <MessageSquareReply size={13} />,
      color: "#7C3AED",
      soft: "#F5F3FF",
      onClick: () => jumpTo("team-my-work", "reply"),
    },
    {
      key: "grab",
      n: d.unassigned.length,
      label: "unassigned on your boards",
      icon: <Hand size={13} />,
      color: "#2563EB",
      soft: "#EFF6FF",
      onClick: () => jumpTo("team-up-for-grabs"),
    },
  ].filter((c) => c.n > 0);

  return (
    <div className="space-y-5">
      {/* ------------------------------ Header ------------------------------ */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-5">
          <div>
            <nav className="flex items-center gap-1.5 text-xs text-[#71717A]">
              <span>Team workspace</span>
              <span className="text-[#D4D4D8]">/</span>
              <span className="font-medium text-[#09090B]">Dashboard</span>
            </nav>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#09090B] sm:text-2xl">
              {now ? greeting(now) : "Hello"}, {firstName}
            </h1>
            {now && (
              <p className="mt-1 text-xs font-medium tabular-nums text-[#71717A]">
                <time dateTime={now.toISOString()}>
                  {now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                  <span className="mx-1.5 text-[#D4D4D8]" aria-hidden>
                    ·
                  </span>
                  {now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                </time>
              </p>
            )}
          </div>

          <div className="border-t border-[#E4E4E7] pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">Today at a glance</p>
              <p className="text-[11px] font-medium tabular-nums text-[#71717A]">
                <span className="text-[#16A34A]">{d.pct}%</span> of your boards complete
              </p>
            </div>
            {chips.length === 0 ? (
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#16A34A]">
                <CheckCircle2 size={15} /> Nothing urgent. You&apos;re all caught up.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {chips.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={c.onClick}
                    aria-label={`${c.n} ${c.label}`}
                    style={{ "--chip": c.color, "--chip-soft": c.soft } as CSSProperties}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#52525B] transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--chip)] hover:bg-[var(--chip-soft)] hover:text-[var(--chip)] hover:shadow-xs"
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
                animate={{ width: `${d.pct}%` }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={<ListTodo size={16} />}
            label="My open issues"
            value={d.mine.length}
            color="#2563EB"
            active={tab === "all"}
            onClick={() => jumpTo("team-my-work", "all")}
          />
          <StatCard
            icon={<Clock size={16} />}
            label="In progress"
            value={d.mineInProgress.length}
            color="#D97706"
            onClick={() => jumpTo("team-my-work", "today")}
          />
          <StatCard
            icon={<CalendarRange size={16} />}
            label="Due this week"
            value={d.mineWeek.length}
            color="#7C3AED"
            active={tab === "week"}
            onClick={() => jumpTo("team-my-work", "week")}
          />
          <StatCard
            icon={<AlarmClock size={16} />}
            label="Overdue"
            value={d.mineOverdue.length}
            color="#DC2626"
            onClick={() => jumpTo("team-my-work", "today")}
          />
        </div>
      </div>

      {/* ------------------------------ Body ------------------------------ */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* My work */}
        <Panel id="team-my-work" className="lg:col-span-7">
          <SectionHeader
            icon={<UserIcon size={16} />}
            color="#2563EB"
            soft="#EFF6FF"
            title="My work"
            count={d.mine.length}
            action={
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#18181B] px-2.5 text-xs font-medium text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#27272A] active:scale-[0.98]"
              >
                <Plus size={13} /> New issue
              </button>
            }
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(
              [
                { id: "today", label: "Focus today", n: d.mineToday.length },
                { id: "week", label: "This week", n: d.mineWeek.length },
                { id: "reply", label: "Needs reply", n: d.mineReply.length },
                { id: "all", label: "All mine", n: d.mine.length },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={tab === f.id}
                onClick={() => setTab(f.id)}
                className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
                  tab === f.id ? "font-semibold text-[#09090B]" : "bg-[#FAFAFA] font-medium text-[#52525B] hover:bg-[#F4F4F5]"
                }`}
              >
                {tab === f.id && (
                  <motion.span layoutId="team-work-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-[#E4E4E7]" />
                )}
                <span className="relative">{f.label}</span>
                <span
                  className={`relative rounded-full px-1.5 text-[11px] font-medium tabular-nums ${
                    tab === f.id ? "bg-white text-[#09090B]" : f.n > 0 ? "text-[#52525B]" : "text-[#A1A1AA]"
                  }`}
                >
                  {f.n}
                </span>
              </button>
            ))}
          </div>

          <div className="-mx-2.5 mt-3 divide-y divide-[#F1F1F4] lg:max-h-[26rem] lg:overflow-y-auto lg:pr-1">
            {shownWork.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFFF1] text-[#1F845A]">
                  <CheckCircle2 size={24} />
                </span>
                <p className="mt-3 text-sm font-semibold text-[#09090B]">
                  {tab === "reply" ? "No client is waiting on you" : "Nothing here right now"}
                </p>
                <p className="mt-0.5 text-sm text-[#71717A]">
                  {d.unassigned.length > 0 ? "Pick something up from Up for grabs below." : "Enjoy the calm."}
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false} mode="popLayout">
                {shownWork.map((e, i) => (
                  <motion.div
                    key={`${tab}:${e.b.boardId}:${e.card.id}`}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.24, delay: Math.min(i, 10) * 0.025, ease: [0.16, 1, 0.3, 1] }}
                    className="py-1"
                  >
                    <IssueRow
                      entry={e}
                      today={today}
                      showBoard={boards.length > 1}
                      flag={awaitingReply(e.card) ? "reply" : null}
                      onOpen={() => onOpen(e.b.boardId, e.card.id)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </Panel>

        {/* Due soon */}
        <Panel id="team-due" className="lg:col-span-5">
          <SectionHeader
            icon={<CalendarClock size={16} />}
            color="#D97706"
            soft="#FFFBEB"
            title="Due soon"
            count={dueCount}
            hint="Next 2 weeks"
          />
          <div className="-mx-2.5 mt-3 space-y-4 lg:max-h-[29rem] lg:overflow-y-auto lg:pr-1">
            {dueCount === 0 ? (
              <EmptyState icon={<CalendarClock size={22} />} text="No open issues due in the next 2 weeks." />
            ) : (
              dueGroups
                .filter((g) => g.items.length > 0)
                .map((g) => (
                  <div key={g.id}>
                    <p
                      className="mb-1 flex items-center gap-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: g.color }}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
                      {g.label}
                      <span className="rounded-full px-1.5 text-[10px] tabular-nums" style={{ background: g.soft, color: g.color }}>
                        {g.items.length}
                      </span>
                    </p>
                    <div className="divide-y divide-[#F1F1F4]">
                      {g.items.map((e) => {
                        const ymd = e.card.dueDate as string;
                        const mine = e.card.assignee?.userId === userId;
                        return (
                          <button
                            key={`${e.b.boardId}:${e.card.id}`}
                            type="button"
                            onClick={() => onOpen(e.b.boardId, e.card.id)}
                            className="group relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-lg px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-[#F7F9FC]"
                          >
                            <span
                              aria-hidden
                              className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
                              style={{ background: g.color }}
                            />
                            <div
                              className="flex w-11 shrink-0 flex-col items-center overflow-hidden rounded-md border bg-white leading-tight"
                              style={{ borderColor: g.border }}
                            >
                              <span className="w-full py-px text-center text-[10px] font-semibold uppercase text-white" style={{ background: g.color }}>
                                {MONTHS[Number(ymd.slice(5, 7)) - 1]}
                              </span>
                              <span className="w-full py-0.5 text-center text-sm font-semibold tabular-nums" style={{ background: g.soft, color: g.color }}>
                                {Number(ymd.slice(8, 10))}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-medium text-[#18181B] transition-colors duration-150 group-hover:text-[#2563EB]">
                                {e.card.title}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#71717A]">
                                <span className="font-mono text-[11px] font-medium">{e.key}</span>
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: avatarColor(e.b.clientName) }} />
                                <span className="truncate">{e.b.clientName}</span>
                              </p>
                            </div>
                            <span
                              className="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                              style={{ color: g.color, background: g.soft, borderColor: g.border }}
                            >
                              {dueRelative(ymd, today)}
                            </span>
                            {e.card.assignee ? (
                              <span className={mine ? "rounded-full ring-2 ring-[#2563EB] ring-offset-1" : ""} title={mine ? "Assigned to you" : e.card.assignee.name}>
                                <Avatar name={e.card.assignee.name} size={24} />
                              </span>
                            ) : (
                              <span
                                title="Unassigned"
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#B3B9C4] text-[#A1A1AA]"
                              >
                                <UserIcon size={11} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
            )}
          </div>
        </Panel>

        {/* Up for grabs */}
        <Panel id="team-up-for-grabs" className="lg:col-span-7">
          <SectionHeader
            icon={<Hand size={16} />}
            color="#7C3AED"
            soft="#F5F3FF"
            title="Up for grabs"
            count={d.unassigned.length}
            hint={d.clientRequests.length > 0 ? `${d.clientRequests.length} from clients` : "Unassigned on your boards"}
          />
          <div className="-mx-2.5 mt-3 divide-y divide-[#F1F1F4] lg:max-h-[22rem] lg:overflow-y-auto lg:pr-1">
            {d.unassigned.length === 0 ? (
              <EmptyState icon={<Inbox size={22} />} text="Every open issue on your boards has an owner." />
            ) : (
              d.unassigned.map((e) => (
                <div key={`${e.b.boardId}:${e.card.id}`} className="flex items-center gap-2 py-1">
                  <div className="min-w-0 flex-1">
                    <IssueRow
                      entry={e}
                      today={today}
                      showBoard={boards.length > 1}
                      flag={e.card.createdByRole === "client" ? "client" : null}
                      onOpen={() => onOpen(e.b.boardId, e.card.id)}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onAssignToMe(e.b.boardId, e.card.id)}
                    className="mr-2.5 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-[#C7C7CC] bg-white px-2.5 text-xs font-medium text-[#52525B] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Hand size={13} /> Take it
                  </button>
                </div>
              ))
            )}
          </div>
        </Panel>

        {/* Right column: boards + activity */}
        <div className="space-y-5 lg:col-span-5">
          <Panel>
            <SectionHeader
              icon={<KanbanSquare size={16} />}
              color="#18181B"
              soft="#F4F4F5"
              title="My boards"
              count={boards.length}
              action={
                <button
                  type="button"
                  onClick={onOpenBoard}
                  className="cursor-pointer text-xs font-medium text-[#52525B] hover:text-[#09090B]"
                >
                  Open board →
                </button>
              }
            />
            <ul className="-mx-2.5 mt-2 space-y-0.5">
              {boards.map((b) => {
                const bEntries = entries.filter((e) => e.b.boardId === b.boardId);
                const done = bEntries.filter((e) => e.isDone).length;
                const open = bEntries.length - done;
                const late = bEntries.filter((e) => e.isOverdue).length;
                const mine = bEntries.filter((e) => !e.isDone && e.card.assignee?.userId === userId).length;
                const pct = bEntries.length ? Math.round((done / bEntries.length) * 100) : 0;
                return (
                  <li key={b.boardId}>
                    <button
                      type="button"
                      onClick={() => setPaneBoardId(b.boardId)}
                      aria-haspopup="dialog"
                      className="group w-full cursor-pointer rounded-lg px-2.5 py-2.5 text-left transition-colors duration-150 hover:bg-[#F7F9FC]"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 font-medium text-[#09090B]">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                            style={{ background: avatarColor(b.clientName) }}
                          >
                            {initials(b.clientName)}
                          </span>
                          <span className="truncate transition-colors group-hover:text-[#2563EB]">{b.clientName}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-[#71717A]">
                          {open} open
                          {mine > 0 && <span className="font-medium text-[#2563EB]">· {mine} mine</span>}
                          {late > 0 && <span className="font-medium text-[#DC2626]">· {late} late</span>}
                          <span className="font-medium text-[#16A34A]">{pct}%</span>
                          <ChevronRight
                            size={14}
                            className="text-[#A1A1AA] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#2563EB]"
                          />
                        </span>
                      </div>
                      <StatusBar lists={b.lists} entries={bEntries} className="mt-2 ml-8" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel>
            <SectionHeader icon={<Activity size={16} />} color="#18181B" soft="#F4F4F5" title="Recent activity" />
            {activity.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#71717A]">No activity yet.</p>
            ) : (
              <ul className="-mx-2.5 mt-2 divide-y divide-[#F1F1F4]">
                {activity.slice(0, 7).map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(a.boardId, a.cardId)}
                      className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#F7F9FC]"
                    >
                      <Avatar name={a.actorName} size={22} />
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="text-[#52525B]">
                          <span className="font-medium text-[#09090B]">{a.actorName}</span>{" "}
                          {a.kind === "comment" ? "commented on" : "updated"}{" "}
                          <span className="font-mono text-[11px] font-medium text-[#09090B]">{a.cardKey}</span>
                        </p>
                        <p className="mt-0.5 truncate text-[#71717A]">{a.text}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#A1A1AA]">{timeAgo(a.timestamp)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <AnimatePresence>
        {paneBoard && (
          <BoardPane
            key={paneBoard.boardId}
            board={paneBoard}
            entries={entries.filter((e) => e.b.boardId === paneBoard.boardId)}
            userId={userId}
            today={today}
            onClose={() => setPaneBoardId(null)}
            onOpenIssue={(cardId) => {
              setPaneBoardId(null);
              onOpen(paneBoard.boardId, cardId);
            }}
            onOpenBoard={() => {
              setPaneBoardId(null);
              onOpenBoardById(paneBoard.boardId);
            }}
            onCreate={() => {
              setPaneBoardId(null);
              onCreateOnBoard(paneBoard.boardId);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function SectionHeader({
  icon,
  color,
  soft,
  title,
  count,
  hint,
  action,
}: {
  icon: ReactNode;
  color: string;
  soft: string;
  title: string;
  count?: number;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#F1F1F4] pb-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: soft, color }}>
          {icon}
        </span>
        <h2 className="truncate text-sm font-semibold text-[#09090B]">{title}</h2>
        {typeof count === "number" && (
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums" style={{ background: soft, color }}>
            {count}
          </span>
        )}
        {hint && <span className="hidden truncate text-xs text-[#A1A1AA] sm:inline">{hint}</span>}
      </div>
      {action}
    </div>
  );
}

function IssueRow({
  entry,
  today,
  showBoard,
  flag,
  onOpen,
}: {
  entry: TeamDashEntry;
  today: string;
  showBoard: boolean;
  flag: "reply" | "client" | null;
  onOpen: () => void;
}) {
  const { card: c, key, b } = entry;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex w-full cursor-pointer items-start gap-3 overflow-hidden rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[#F7F9FC]"
    >
      <span
        aria-hidden
        className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
        style={{ background: entry.isOverdue ? "#DC2626" : "#2563EB" }}
      />
      <span className="mt-0.5 shrink-0">
        <PriorityIcon priority={c.priority} />
      </span>
      <div className="min-w-0 flex-1 transition-transform duration-200 ease-out group-hover:translate-x-0.5">
        <p className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 font-mono text-[11px] font-medium text-[#71717A]">{key}</span>
          <span className="line-clamp-1 text-[13px] font-medium text-[#18181B] transition-colors duration-150 group-hover:text-[#2563EB]">
            {c.title}
          </span>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-[#71717A]">
          {showBoard && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: avatarColor(b.clientName) }} />
              <span className="max-w-[12rem] truncate">{b.clientName}</span>
            </span>
          )}
          <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-px text-[11px] font-medium text-[#52525B]">
            {c.list}
          </span>
          <DueChip dueDate={c.dueDate} dueLabel={c.dueLabel} today={today} isDone={entry.isDone} />
          {flag === "reply" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] px-1.5 py-px text-[11px] font-medium text-[#6D28D9]">
              <MessageSquareReply size={11} /> Client replied
            </span>
          )}
          {flag === "client" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] px-1.5 py-px text-[11px] font-medium text-[#6D28D9]">
              <Inbox size={11} /> Client request
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/** One thin bar split by status, in each column's colour. */
function StatusBar({
  lists,
  entries,
  className = "",
}: {
  lists: string[];
  entries: TeamDashEntry[];
  className?: string;
}) {
  const total = entries.length;
  return (
    <div className={`flex h-1.5 gap-px overflow-hidden rounded-full bg-[#F4F4F5] ${className}`}>
      {total > 0 &&
        lists.map((l) => {
          const n = entries.filter((e) => e.card.list === l).length;
          if (n === 0) return null;
          return (
            <motion.span
              key={l}
              title={`${l}: ${n}`}
              className="h-full"
              style={{ background: listTheme(l).color }}
              initial={{ width: 0 }}
              animate={{ width: `${(n / total) * 100}%` }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            />
          );
        })}
    </div>
  );
}

type PaneFilter = "open" | "mine" | "unassigned" | "late" | "done";

/** Side panel for one board: health at a glance, filterable issues by status, and a way into the board. */
function BoardPane({
  board,
  entries,
  userId,
  today,
  onClose,
  onOpenIssue,
  onOpenBoard,
  onCreate,
}: {
  board: TeamDashBoard;
  entries: TeamDashEntry[];
  userId: string;
  today: string;
  onClose: () => void;
  onOpenIssue: (cardId: string) => void;
  onOpenBoard: () => void;
  onCreate: () => void;
}) {
  const [filter, setFilter] = useState<PaneFilter>("open");
  const [query, setQuery] = useState("");

  // Escape: leave the search box first, otherwise close the panel.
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

  const counts: Record<PaneFilter, number> = {
    open: entries.filter((e) => !e.isDone).length,
    mine: entries.filter((e) => !e.isDone && e.card.assignee?.userId === userId).length,
    unassigned: entries.filter((e) => !e.isDone && !e.card.assignee).length,
    late: entries.filter((e) => e.isOverdue).length,
    done: entries.filter((e) => e.isDone).length,
  };
  const pct = entries.length ? Math.round((counts.done / entries.length) * 100) : 0;

  const q = query.trim().toLowerCase();
  const shown = entries.filter((e) => {
    if (filter === "open" && e.isDone) return false;
    if (filter === "mine" && (e.isDone || e.card.assignee?.userId !== userId)) return false;
    if (filter === "unassigned" && (e.isDone || e.card.assignee)) return false;
    if (filter === "late" && !e.isOverdue) return false;
    if (filter === "done" && !e.isDone) return false;
    if (!q) return true;
    return `${e.key} ${e.card.title} ${e.card.assignee?.name || ""}`.toLowerCase().includes(q);
  });
  const groups = board.lists
    .map((l) => ({
      list: l,
      items: shown
        .filter((e) => e.card.list === l)
        .sort(
          (a, b) =>
            Number(b.isOverdue) - Number(a.isOverdue) ||
            (PRIORITY_RANK[a.card.priority || "Medium"] ?? 2) - (PRIORITY_RANK[b.card.priority || "Medium"] ?? 2) ||
            (a.card.dueDate || "9999").localeCompare(b.card.dueDate || "9999")
        ),
    }))
    .filter((g) => g.items.length > 0);

  const filters: { id: PaneFilter; label: string; color: string }[] = [
    { id: "open", label: "Open", color: "#2563EB" },
    { id: "mine", label: "Mine", color: "#7C3AED" },
    { id: "unassigned", label: "Unassigned", color: "#D97706" },
    { id: "late", label: "Late", color: "#DC2626" },
    { id: "done", label: "Done", color: "#16A34A" },
  ];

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
        aria-label={`${board.clientName} issues`}
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 40 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="border-b border-[#E4E4E7] px-4 pb-4 pt-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                style={{ background: avatarColor(board.clientName) }}
              >
                {initials(board.clientName)}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-[#09090B]">{board.clientName}</h2>
                <p className="text-xs tabular-nums text-[#71717A]">
                  {entries.length} issues · <span className="font-medium text-[#16A34A]">{pct}% done</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close board panel"
              className="cursor-pointer rounded-lg p-1.5 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
            >
              <X size={16} />
            </button>
          </div>

          {/* Status breakdown */}
          <StatusBar lists={board.lists} entries={entries} className="mt-3.5 h-2" />
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {board.lists.map((l) => {
              const n = entries.filter((e) => e.card.list === l).length;
              return (
                <span key={l} className="inline-flex items-center gap-1.5 text-[11px] text-[#52525B]">
                  <span className="h-2 w-2 rounded-full" style={{ background: listTheme(l).color }} />
                  {l}
                  <span className="font-semibold tabular-nums text-[#09090B]">{n}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Filters + search */}
        <div className="space-y-2.5 border-b border-[#F4F4F5] px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  style={{ "--chip": f.color } as CSSProperties}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? "border-[var(--chip)] bg-white font-semibold text-[var(--chip)]"
                      : "border-transparent bg-[#FAFAFA] font-medium text-[#52525B] hover:bg-[#F4F4F5]"
                  }`}
                >
                  {f.label}
                  <span className={`tabular-nums ${counts[f.id] > 0 ? "" : "text-[#A1A1AA]"}`}>{counts[f.id]}</span>
                </button>
              );
            })}
          </div>
          <label className="relative flex items-center">
            <Search size={13} className="pointer-events-none absolute left-2.5 text-[#71717A]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by key, title or person…"
              className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
            />
          </label>
        </div>

        {/* Issues grouped by status */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2" data-lenis-prevent>
          {groups.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F5] text-[#71717A]">
                <Inbox size={20} />
              </span>
              <p className="mt-3 text-sm font-medium text-[#09090B]">No issues match</p>
              <p className="mt-0.5 text-xs text-[#71717A]">Try another filter.</p>
            </div>
          ) : (
            groups.map((g) => {
              const theme = listTheme(g.list);
              return (
                <section key={g.list} className="mb-2">
                  <p
                    className="sticky top-0 z-[1] flex items-center gap-2 bg-white/95 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider backdrop-blur"
                    style={{ color: theme.text }}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: theme.color }} />
                    {g.list}
                    <span className="rounded-full px-1.5 text-[10px] tabular-nums" style={{ background: theme.soft }}>
                      {g.items.length}
                    </span>
                  </p>
                  <ul>
                    {g.items.map((e) => (
                      <li key={e.card.id}>
                        <button
                          type="button"
                          onClick={() => onOpenIssue(e.card.id)}
                          className="group relative flex w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg px-2 py-2 text-left transition-colors hover:bg-[#F7F9FC]"
                        >
                          <span
                            aria-hidden
                            className="absolute inset-y-2 left-0 w-[3px] scale-y-0 rounded-r-full transition-transform duration-200 ease-out group-hover:scale-y-100"
                            style={{ background: theme.color }}
                          />
                          <PriorityIcon priority={e.card.priority} />
                          <div className="min-w-0 flex-1">
                            <p className="flex min-w-0 items-baseline gap-2">
                              <span className="shrink-0 font-mono text-[11px] font-medium text-[#71717A]">{e.key}</span>
                              <span className="truncate text-[13px] font-medium text-[#18181B] group-hover:text-[#2563EB]">
                                {e.card.title}
                              </span>
                            </p>
                            {(e.card.dueDate || e.card.dueLabel || awaitingReply(e.card)) && (
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <DueChip dueDate={e.card.dueDate} dueLabel={e.card.dueLabel} today={today} isDone={e.isDone} />
                                {!e.isDone && awaitingReply(e.card) && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] px-1.5 py-px text-[11px] font-medium text-[#6D28D9]">
                                    <MessageSquareReply size={11} /> Client replied
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          {e.card.assignee ? (
                            <span
                              title={e.card.assignee.userId === userId ? "Assigned to you" : e.card.assignee.name}
                              className={e.card.assignee.userId === userId ? "rounded-full ring-2 ring-[#2563EB] ring-offset-1" : ""}
                            >
                              <Avatar name={e.card.assignee.name} size={24} />
                            </span>
                          ) : (
                            <span
                              title="Unassigned"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#B3B9C4] text-[#A1A1AA]"
                            >
                              <UserIcon size={11} />
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 border-t border-[#E4E4E7] px-4 py-3">
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-[13px] font-medium text-[#09090B] transition hover:bg-[#FAFAFA]"
          >
            <Plus size={15} /> New issue
          </button>
          <button
            type="button"
            onClick={onOpenBoard}
            className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-[13px] font-semibold text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98]"
          >
            <KanbanSquare size={15} /> Open board
          </button>
        </div>
      </motion.aside>
    </>
  );
}
