"use client";

import { descriptionPlainText } from "@/components/client/description-editor";
import {
  Archive,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  Equal,
  Lock,
  type LucideIcon,
  MessageSquare,
  User as UserIcon,
} from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { useState, type CSSProperties, type DragEvent, type MouseEvent, type ReactNode } from "react";
import type { BoardCard } from "@/lib/client-storage";

export const SPRING = { type: "spring", stiffness: 520, damping: 40, mass: 0.7 } as const;

export function formatMinutes(total: number): string {
  if (!total || total <= 0) return "";
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ""}` : `${m}m`;
}

/* ------------------------------------------------------------------ */
/* Minimal Monochrome Design Tokens                                    */
/* ------------------------------------------------------------------ */

export const UI = {
  ink: "#09090B",
  ink2: "#52525B",
  mute: "#71717A",
  line: "#E4E4E7",
  panel: "#FAFAFA",
  column: "#F4F4F5",
  primary: "#18181B",
  primaryHover: "#27272A",
  primarySoft: "#F4F4F5",
} as const;

export interface ListTheme {
  color: string;
  soft: string;
  text: string;
}

const LIST_THEMES: Record<string, ListTheme> = {
  "to do": { color: "#CBD5E1", soft: "#F8FAFC", text: "#475569" },
  "in progress": { color: "#2563EB", soft: "#EFF6FF", text: "#1D4ED8" },
  "in review": { color: "#D97706", soft: "#FFFBEB", text: "#B45309" },
  done: { color: "#16A34A", soft: "#F0FDF4", text: "#15803D" },
};

const CUSTOM_THEMES: ListTheme[] = [
  { color: "#7C3AED", soft: "#F5F3FF", text: "#6D28D9" },
  { color: "#0891B2", soft: "#ECFEFF", text: "#0E7490" },
  { color: "#DB2777", soft: "#FDF2F8", text: "#BE185D" },
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function listTheme(name: string): ListTheme {
  return LIST_THEMES[name.toLowerCase()] || CUSTOM_THEMES[hash(name) % CUSTOM_THEMES.length];
}

export const PRIORITY: Record<
  "Low" | "Medium" | "High" | "Urgent",
  { color: string; soft: string; Icon: LucideIcon }
> = {
  Urgent: { color: "#DC2626", soft: "#FEF2F2", Icon: ChevronsUp },
  High: { color: "#D97706", soft: "#FFFBEB", Icon: ChevronUp },
  Medium: { color: "#71717A", soft: "#F4F4F5", Icon: Equal },
  Low: { color: "#A1A1AA", soft: "#F4F4F5", Icon: ChevronDown },
};

export function PriorityIcon({
  priority,
  size = 14,
}: {
  priority?: "Low" | "Medium" | "High" | "Urgent";
  size?: number;
}) {
  const p = PRIORITY[priority || "Medium"];
  return (
    <span title={`${priority || "Medium"} priority`} className="inline-flex shrink-0">
      <p.Icon size={size} strokeWidth={2.25} style={{ color: p.color }} aria-hidden />
      <span className="sr-only">{priority || "Medium"} priority</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Avatars (minimal neutral tones)                                     */
/* ------------------------------------------------------------------ */

const AVATAR_COLORS = ["#18181B", "#3F3F46", "#52525B", "#27272A"];

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

export function avatarColor(name: string) {
  return AVATAR_COLORS[hash(name) % AVATAR_COLORS.length];
}

export function Avatar({
  name,
  size = 26,
  className = "",
  style,
}: {
  name: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium text-white ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.38)),
        background: avatarColor(name),
        ...style,
      }}
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Due date chip                                                       */
/* ------------------------------------------------------------------ */

export function formatDay(date: string) {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** Local calendar day as YYYY-MM-DD (due dates are compared in this form; toISOString would give the UTC day). */
export function localYmd(date: Date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export function addDaysYmd(days: number, base: Date = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return localYmd(d);
}

export function nextMondayYmd(base: Date = new Date()): string {
  const day = base.getDay(); // 0 = Sun, 1 = Mon
  const daysUntil = day === 1 ? 7 : (8 - day) % 7;
  return addDaysYmd(daysUntil, base);
}

export function defaultDueForPriority(priority: "Low" | "Medium" | "High" | "Urgent"): string {
  switch (priority) {
    case "Urgent":
      return addDaysYmd(1);
    case "High":
      return addDaysYmd(3);
    case "Medium":
      return addDaysYmd(7);
    case "Low":
      return "";
  }
}

export function dueQuickPicks(): { label: string; value: string }[] {
  return [
    { label: "Today", value: addDaysYmd(0) },
    { label: "Tomorrow", value: addDaysYmd(1) },
    { label: "+3 days", value: addDaysYmd(3) },
    { label: "Next Mon", value: nextMondayYmd() },
  ];
}

export function dueState(dueDate: string | null, today: string, isDone: boolean) {
  if (!dueDate) return "none" as const;
  if (isDone) return "done" as const;
  if (dueDate < today) return "overdue" as const;
  const diff = (new Date(dueDate).getTime() - new Date(today).getTime()) / 86400000;
  if (diff <= 2) return "soon" as const;
  return "later" as const;
}

const DUE_STYLE = {
  overdue: { bg: "#FEF2F2", fg: "#DC2626", border: "#FECACA" },
  soon: { bg: "#FFFBEB", fg: "#B45309", border: "#FDE68A" },
  done: { bg: "#F4F4F5", fg: "#52525B", border: "#E4E4E7" },
  later: { bg: "#FAFAFA", fg: "#52525B", border: "#E4E4E7" },
  none: { bg: "#FAFAFA", fg: "#52525B", border: "#E4E4E7" },
};

export function DueChip({
  dueDate,
  dueLabel,
  today,
  isDone,
}: {
  dueDate: string | null;
  dueLabel?: string | null;
  today: string;
  isDone: boolean;
}) {
  if (!dueDate && !dueLabel) return null;
  const state = dueState(dueDate, today, isDone);
  const s = DUE_STYLE[state];
  const text = [dueLabel, dueDate ? formatDay(dueDate) : null].filter(Boolean).join(" · ");
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-medium tabular-nums"
      style={{ background: s.bg, color: s.fg, borderColor: s.border }}
      title={state === "overdue" ? "Overdue" : dueDate ? `Due ${dueDate}` : undefined}
    >
      <CalendarDays size={11} strokeWidth={2} aria-hidden />
      {text}
    </span>
  );
}

/* ====================================================================== */
/* Shared workspace pieces                                                 */
/* ====================================================================== */

export function BoardCardTile({
  card,
  cardKey,
  today,
  isDone,
  index,
  draggable,
  isDragging,
  showDropLine,
  dropLine,
  projectName,
  footerAction,
  layoutDependency,
  onOpen,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: {
  card: BoardCard;
  cardKey: string;
  today: string;
  isDone: boolean;
  index: number;
  draggable: boolean;
  isDragging: boolean;
  showDropLine: boolean;
  /** Black insertion line in the gap above ("before") or below ("after") this card while dragging. */
  dropLine?: "before" | "after" | null;
  dropColor?: string;
  columnColor?: string;
  projectName?: string;
  /** Extra control shown next to the assignee (e.g. the mobile "move to" button). */
  footerAction?: ReactNode;
  /** When given, the card is only measured for its move animation when this changes, and appears without a fade. */
  layoutDependency?: string;
  onOpen: () => void;
  onDragStart: (e: DragEvent) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent) => void;
  /** Leave out to let the column handle the drop. */
  onDrop?: (e: DragEvent) => void;
}) {
  const commentCount = card.comments?.length || 0;
  const priority = card.priority || "Medium";

  return (
    <motion.div
      layout
      layoutDependency={layoutDependency}
      layoutId={`card-${card.id}`}
      initial={layoutDependency === undefined ? { opacity: 0, y: 6 } : false}
      animate={{
        opacity: isDragging ? 0.45 : 1,
        y: 0,
        scale: isDragging ? 0.98 : 1,
        rotate: isDragging ? 1.5 : 0,
      }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14 } }}
      transition={{ ...SPRING, delay: Math.min(index, 6) * 0.015 }}
      className="relative"
      data-drop-item
    >
      {(dropLine || showDropLine) && (
        <motion.span
          aria-hidden
          initial={{ opacity: 0, scaleX: 0.6 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ type: "spring", stiffness: 600, damping: 40 }}
          className={`pointer-events-none absolute right-0 left-0 z-20 flex items-center ${
            dropLine === "after" ? "-bottom-[6px]" : "-top-[6px]"
          }`}
        >
          <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
          <span className="h-[3px] flex-1 rounded-full bg-[#18181B]" />
          <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
        </motion.span>
      )}
      <div
        role="button"
        tabIndex={0}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
        aria-label={`${cardKey}: ${card.title}`}
        className={`group/card relative min-w-0 overflow-hidden cursor-pointer rounded-lg border border-[#E4E4E7] bg-white p-3.5 text-left transition-[border-color,box-shadow] duration-150 hover:border-[#A1A1AA] hover:shadow-xs focus-visible:border-[#18181B] focus-visible:outline-none active:cursor-grabbing ${
          card.archived ? "opacity-60" : ""
        }`}
      >
        {projectName && (
          <span className="mb-1.5 inline-flex max-w-full items-center gap-1.5 truncate rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 text-[11px] font-medium text-[#52525B]">
            {projectName}
          </span>
        )}
        <div className="flex min-w-0 items-start justify-between gap-2">
          <p
            className={`min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-[13.5px] font-medium leading-snug ${
              isDone ? "text-[#52525B]" : "text-[#09090B]"
            }`}
          >
            {card.title}
          </p>
          {card.clientEditable === false && (
            <span
              title="Locked by team"
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A]"
            >
              <Lock size={11} strokeWidth={2} />
            </span>
          )}
        </div>

        {card.description && (
          <p className="mt-1 line-clamp-2 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#71717A]">
            {descriptionPlainText(card.description)}
          </p>
        )}

        {(card.dueDate || card.dueLabel || (card.labels && card.labels.length > 0) || card.archived) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {card.labels?.map((label) => (
              <span
                key={label}
                className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 text-[11px] font-medium text-[#52525B]"
              >
                {label}
              </span>
            ))}
            <DueChip dueDate={card.dueDate} dueLabel={card.dueLabel} today={today} isDone={isDone} />
            {card.archived && (
              <span className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 text-[11px] font-medium text-[#71717A]">
                <Archive size={11} /> Archived
              </span>
            )}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs text-[#71717A]">
            <span className="flex items-center gap-1">
              {isDone ? (
                <CheckCircle2 size={14} className="text-[#16A34A]" />
              ) : (
                <PriorityIcon priority={priority} />
              )}
              <span className="font-mono text-[11px] font-medium text-[#52525B]">{cardKey}</span>
            </span>
            {commentCount > 0 && (
              <span className="flex items-center gap-1 text-[11px]" title={`${commentCount} comments`}>
                <MessageSquare size={12} />
                {commentCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
          {footerAction}
          {card.assignee ? (
            <Avatar name={card.assignee.name} size={22} />
          ) : (
            <span
              title="Unassigned"
              className="flex h-[22px] w-[22px] items-center justify-center rounded-full border border-dashed border-[#D4D4D8] text-[#A1A1AA]"
            >
              <UserIcon size={11} />
            </span>
          )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function SidebarHeading({ children }: { children: ReactNode }) {
  return (
    <p className="mt-5 mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
      {children}
    </p>
  );
}

export function Panel({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-20 rounded-xl border border-[#E4E4E7] bg-white p-5 ${className}`}>
      {children}
    </section>
  );
}

export function IconBadge({
  children,
}: {
  children: ReactNode;
  color?: string;
  soft?: string;
}) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]">
      {children}
    </span>
  );
}

export function MiniStat({
  label,
  value,
  color = "#18181B",
  soft = "#FAFAFA",
  active = false,
  onClick,
}: {
  label: string;
  value: ReactNode;
  color?: string;
  soft?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  const inner = (
    <>
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left transition-transform duration-300 ease-out ${
          hovered || active ? "scale-x-100" : "scale-x-0"
        }`}
        style={{ background: color }}
      />
      <p
        className="text-[11px] font-semibold uppercase tracking-wide transition-colors"
        style={{ color: hovered || active ? color : "#71717A" }}
      >
        {label}
      </p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums" style={{ color }}>
        {value}
      </p>
    </>
  );

  const style: CSSProperties = {
    background: hovered || active ? soft : "#FAFAFA",
    borderColor: hovered || active ? `${color}55` : "#E4E4E7",
    boxShadow: hovered || active ? `0 8px 20px -8px ${color}33` : undefined,
  };

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        style={style}
        className="relative w-full cursor-pointer overflow-hidden rounded-lg border p-3 text-left transition-colors duration-200"
      >
        {inner}
      </motion.button>
    );
  }

  return (
    <div
      style={style}
      className="relative overflow-hidden rounded-lg border p-3 transition-colors duration-200"
    >
      {inner}
    </div>
  );
}

export function StatCard({
  icon,
  label,
  value,
  color = "#2563EB",
  active = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  color?: string;
  soft?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const [hovered, setHovered] = useState(false);
  const isAlert = (color === "#C9372C" || color === "#DC2626") && Number(value) > 0;
  const accent = color === "#C9372C" ? "#DC2626" : color === "#1F845A" ? "#16A34A" : color;

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const content = (
    <>
      {spot && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: `radial-gradient(210px circle at ${spot.x}px ${spot.y}px, ${accent}1A, transparent 72%)`,
          }}
        />
      )}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2.5px] origin-left transition-transform duration-300 ease-out ${
          active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
        }`}
        style={{ background: accent }}
      />
      <div className="relative min-w-0 text-left">
        <p className="text-[11px] font-medium text-[#71717A] transition-colors duration-200 group-hover:text-[#09090B]">
          {label}
        </p>
        <p
          className={`mt-0.5 text-xl font-semibold tracking-tight tabular-nums transition-transform duration-200 group-hover:translate-x-0.5 ${
            isAlert ? "text-[#DC2626]" : "text-[#09090B]"
          }`}
        >
          {value}
        </p>
      </div>
      <span
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6 group-hover:shadow-sm"
        style={
          hovered
            ? {
                background: accent,
                borderColor: accent,
                color: "#FFFFFF",
              }
            : {
                background: "#FAFAFA",
                borderColor: "#F4F4F5",
                color: isAlert ? "#DC2626" : "#71717A",
              }
        }
        aria-hidden
      >
        {icon}
      </span>
    </>
  );

  const cardClass =
    "group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 transition-colors duration-200";
  const hoverStyle: CSSProperties =
    hovered || active
      ? {
          borderColor: active ? accent : `${accent}55`,
          boxShadow: `0 12px 28px -10px ${accent}33`,
        }
      : isAlert
        ? { borderColor: "#FECACA" }
        : {};

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setHovered(false);
          setSpot(null);
        }}
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.985 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        style={hoverStyle}
        className={`${cardClass} cursor-pointer`}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <motion.div
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        setHovered(false);
        setSpot(null);
      }}
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 420, damping: 28 }}
      style={hoverStyle}
      className={cardClass}
    >
      {content}
    </motion.div>
  );
}

export function ProgressRing({ pct }: { pct: number }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const stroke = pct >= 75 ? "#16A34A" : pct > 0 ? "#2563EB" : "#E4E4E7";
  return (
    <div className="relative h-[68px] w-[68px] shrink-0">
      <svg viewBox="0 0 72 72" className="h-full w-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="#F4F4F5" strokeWidth="6" />
        <motion.circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * pct) / 100 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums text-[#09090B]">
        {pct}%
      </span>
    </div>
  );
}

export function EmptyState({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A]">
        {icon}
      </span>
      <p className="mt-2.5 text-xs text-[#71717A]">{text}</p>
    </div>
  );
}

export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-[#52525B]">
        {label}
        {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
      </span>
      {children}
    </label>
  );
}

export function BoardSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="h-14 border-b border-[#E4E4E7] bg-white" />
      <div className="flex">
        <div className="hidden h-[calc(100vh-3.5rem)] w-60 border-r border-[#E4E4E7] bg-white lg:block" />
        <div className="flex-1 p-6">
          <div className="h-4 w-40 animate-pulse rounded bg-[#E4E4E7]" />
          <div className="mt-3 h-7 w-56 animate-pulse rounded bg-[#E4E4E7]" />
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3">
                <div className="h-4 w-24 animate-pulse rounded bg-[#E4E4E7]" />
                {Array.from({ length: 3 - (i % 2) }).map((_, j) => (
                  <div
                    key={j}
                    className="h-24 animate-pulse rounded-lg bg-white"
                    style={{ animationDelay: `${(i + j) * 120}ms` }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Workspace brand: clean logo mark, wordmark, and area label. */
export function BrandMark({ area }: { area: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <Image
        src="/favicon.png"
        alt=""
        width={24}
        height={24}
        priority
        className="h-6 w-6 rounded border border-[#E4E4E7]"
      />
      <span className="hidden text-sm font-semibold tracking-tight text-[#09090B] sm:inline">
        SoftSolutionsAI
      </span>
      <span className="hidden h-4 w-px bg-[#E4E4E7] md:block" aria-hidden />
      <span className="hidden text-xs font-medium text-[#71717A] md:inline">{area}</span>
    </div>
  );
}
