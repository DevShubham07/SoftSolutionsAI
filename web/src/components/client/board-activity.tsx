"use client";

import { Activity, Clock, History, Layers, MessageSquare } from "lucide-react";
import { motion } from "motion/react";
import { memo, useEffect, useMemo, useState } from "react";
import {
  Avatar,
  DueChip,
  EmptyState,
  IconBadge,
  Panel,
  PriorityIcon,
  SPRING,
  formatMinutes,
} from "@/components/client/board-ui";
import type { BoardCard } from "@/lib/client-storage";

/* The parts of the board page around the columns. Separate and memoised, so they are only drawn
 * again when their own data changes, not when someone types, drags or opens an issue. */

/** Date and time, ticking every second on its own. */
export function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    const init = window.setTimeout(update, 0);
    const t = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(t);
    };
  }, []);
  if (!now) return null;
  return (
    <p className="mt-1 text-xs tabular-nums text-[#71717A]">
      {now.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })}{" "}
      ·{" "}
      {now.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })}
    </p>
  );
}

type ActivityTab = "all" | "comments" | "history";

interface ActivityItem {
  id: string;
  kind: "comment" | "history" | "worklog";
  cardId: string;
  cardKey: string;
  cardTitle: string;
  actorName: string;
  text: string;
  timestamp: string;
  isReply?: boolean;
}

/** Comments, changes and work logs of every card, newest first. */
function activityOf(cards: BoardCard[], cardKeys: Map<string, string>): ActivityItem[] {
  const items = cards.flatMap((c) => {
    const base = { cardId: c.id, cardKey: cardKeys.get(c.id) || "", cardTitle: c.title };
    return [
      ...(c.comments || []).map((cm) => ({
        ...base,
        id: cm.id,
        kind: "comment" as const,
        actorName: cm.authorName,
        text: cm.body,
        timestamp: cm.createdAt,
        isReply: Boolean(cm.parentId),
      })),
      ...(c.history || []).map((h) => ({
        ...base,
        id: h.id,
        kind: "history" as const,
        actorName: h.actorName,
        text: h.details,
        timestamp: h.timestamp,
      })),
      ...(c.worklogs || []).map((w) => ({
        ...base,
        id: w.id,
        kind: "worklog" as const,
        actorName: w.authorName,
        text: `Logged ${formatMinutes(w.timeSpentMinutes)} (${w.workDate})${w.note ? ` — ${w.note}` : ""}`,
        timestamp: w.createdAt,
      })),
    ];
  });
  // ISO dates sort correctly as plain text; localeCompare is many times slower on long histories.
  return items.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export const BoardActivity = memo(function BoardActivity({
  cards,
  cardKeys,
  onOpen,
}: {
  cards: BoardCard[];
  cardKeys: Map<string, string>;
  onOpen: (cardId: string) => void;
}) {
  const [tab, setTab] = useState<ActivityTab>("all");
  const [newest, setNewest] = useState(true);
  const all = useMemo(() => activityOf(cards, cardKeys), [cards, cardKeys]);
  const commentCount = useMemo(() => all.filter((a) => a.kind === "comment").length, [all]);
  const shown = useMemo(() => {
    const kind = tab === "comments" ? "comment" : tab;
    const picked = tab === "all" ? all : all.filter((item) => item.kind === kind);
    return newest ? picked : [...picked].reverse();
  }, [all, tab, newest]);

  return (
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
          onClick={() => setNewest((v) => !v)}
          className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[#52525B] transition hover:bg-[#F4F4F5]"
        >
          {newest ? "Newest first ↓" : "Oldest first ↑"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            { id: "all", label: "All", icon: <Layers size={15} /> },
            {
              id: "comments",
              label: `Comments (${commentCount})`,
              icon: <MessageSquare size={15} />,
            },
            { id: "history", label: "History", icon: <History size={15} /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              tab === t.id
                ? "text-white"
                : "bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7]"
            }`}
          >
            {tab === t.id && (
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
        {shown.length === 0 ? (
          <EmptyState icon={<Activity size={22} />} text="No activity in this tab yet." />
        ) : (
          shown.slice(0, 40).map((item, i) => (
            <motion.button
              key={`${tab}-${item.id}`}
              type="button"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i, 12) * 0.02 }}
              onClick={() => onOpen(item.cardId)}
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
  );
});

export const UpcomingDueDates = memo(function UpcomingDueDates({
  cards,
  cardKeys,
  today,
  doneList,
  onOpen,
}: {
  cards: BoardCard[];
  cardKeys: Map<string, string>;
  today: string;
  doneList: string;
  onOpen: (cardId: string) => void;
}) {
  const dated = useMemo(
    () =>
      cards
        .filter((c) => c.dueDate || c.dueLabel)
        .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")),
    [cards]
  );
  return (
    <Panel>
      <div className="flex items-center gap-2 border-b border-[#E4E4E7] pb-3">
        <IconBadge color="#52525B" soft="#F4F4F5">
          <Clock size={17} />
        </IconBadge>
        <h3 className="text-sm font-semibold text-[#09090B]">Upcoming due dates</h3>
      </div>
      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
        {dated.length === 0 ? (
          <EmptyState
            icon={<Clock size={22} />}
            text="No due dates yet. Open any issue to set one."
          />
        ) : (
          dated.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpen(c.id)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#FAFAFA]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <PriorityIcon priority={c.priority} />
                  <span className="shrink-0 text-xs font-semibold text-[#71717A]">
                    {cardKeys.get(c.id)}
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
  );
});
