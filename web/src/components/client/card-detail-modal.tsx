"use client";

import { groupByRole, isStaff, roleLabel } from "@/lib/roles";
import { useLenis } from "lenis/react";
import {
  AlignLeft,
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  Flag,
  History,
  Layers,
  Link2,
  Lock,
  MessageSquare,
  Reply,
  Timer,
  Trash2,
  User as UserIcon,
  UserX,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { FormEvent, ReactNode, useEffect, useId, useRef, useState } from "react";
import { Avatar, DueChip, PRIORITY, PriorityIcon, listTheme, localYmd } from "@/components/client/board-ui";
import { OpenInClaudeMenu } from "@/components/client/open-in-claude-menu";
import { DescriptionEditor } from "@/components/client/description-editor";
import { buildTaskClaudePrompt } from "@/lib/claude-prompt";
import { issueShareUrl } from "@/lib/client-links";
import type { AssignableUser, BoardCard, CardComment } from "@/lib/client-storage";

export interface CardDetailProps {
  card: BoardCard;
  boardId: string;
  clientName: string;
  ticketKey?: string;
  highlightCommentId?: string | null;
  lists: string[];
  assignableUsers: AssignableUser[];
  userRole: "admin" | "member" | "client";
  saving: boolean;
  onClose?: () => void;
  /** Saves a change; resolves to false when it could not be saved. */
  onMutate: (payload: Record<string, unknown>) => Promise<boolean>;
  /** Boards this issue can be moved to (staff only). Shown as a "Board" picker when given with onMoveToBoard. */
  moveTargets?: { boardId: string; clientName: string }[];
  onMoveToBoard?: (toBoardId: string) => Promise<void>;
}

type ActivityTab = "all" | "comments" | "history" | "worklog";
type Priority = "Low" | "Medium" | "High" | "Urgent";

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

function formatMinutes(total: number): string {
  if (!total || total <= 0) return "0m";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

const URL_REGEX = /(https?:\/\/[^\s<>]+)/g;

function linkifyText(text: string): ReactNode {
  if (!text) return text;
  const parts = text.split(URL_REGEX);
  if (parts.length === 1) return text;
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const match = part.match(/^(.*?)([.,!?;:]+)?$/);
    const url = match?.[1] || part;
    const trailing = match?.[2] || "";
    return (
      <span key={i}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#2563EB] underline decoration-[#93C5FD] underline-offset-2 transition-colors hover:text-[#1D4ED8]"
        >
          {url}
        </a>
        {trailing}
      </span>
    );
  });
}

/** Highlights all "@Name" mentions and turns URLs into clickable links. */
function renderBody(body: string, names: string[]): ReactNode {
  const uniqueNames = Array.from(new Set(names.filter(Boolean))).sort((a, b) => b.length - a.length);
  if (uniqueNames.length === 0) return linkifyText(body);

  const escaped = uniqueNames.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const mentionRe = new RegExp(`(@(?:${escaped.join("|")}))(?=$|\\s|[.,!?;:)])`, "g");
  const parts = body.split(mentionRe);
  if (parts.length === 1) return linkifyText(body);

  return parts.map((part, i) => {
    if (i % 2 === 1) {
      return (
        <span key={`m-${i}`} className="rounded bg-[#EFF6FF] px-1 font-medium text-[#1D4ED8]">
          {part}
        </span>
      );
    }
    return <span key={`t-${i}`}>{linkifyText(part)}</span>;
  });
}

function MentionTextarea({
  textareaRef,
  value,
  onChange,
  users,
  placeholder,
  rows = 2,
  className,
  onEscape,
}: {
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (next: string) => void;
  users: AssignableUser[];
  placeholder?: string;
  rows?: number;
  className?: string;
  onEscape?: () => void;
}) {
  const localRef = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef || localRef;
  const [mentionRange, setMentionRange] = useState<{ start: number; end: number; query: string } | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const matches = mentionRange
    ? users
        .filter((u) => {
          const q = mentionRange.query.toLowerCase();
          return !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
        })
        .slice(0, 6)
    : [];

  function detectMention(text: string, caret: number | null) {
    if (caret === null) {
      setMentionRange(null);
      return;
    }
    const before = text.slice(0, caret);
    const match = before.match(/(^|\s)@([^\s@]*)$/);
    if (!match) {
      setMentionRange(null);
      return;
    }
    const atStart = caret - match[2].length - 1;
    setMentionRange({ start: atStart, end: caret, query: match[2] });
    setActiveIdx(0);
  }

  function insertMention(user: AssignableUser) {
    if (!mentionRange) return;
    const before = value.slice(0, mentionRange.start);
    const after = value.slice(mentionRange.end);
    const inserted = `@${user.name} `;
    const next = `${before}${inserted}${after}`;
    const nextPos = before.length + inserted.length;
    onChange(next);
    setMentionRange(null);
    window.requestAnimationFrame(() => {
      const el = ref.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextPos, nextPos);
      }
    });
  }

  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next);
          detectMention(next, e.target.selectionStart);
        }}
        onClick={(e) => detectMention(e.currentTarget.value, e.currentTarget.selectionStart)}
        onKeyDown={(e) => {
          if (mentionRange && matches.length > 0) {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIdx((i) => (i + 1) % matches.length);
              return;
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIdx((i) => (i - 1 + matches.length) % matches.length);
              return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              insertMention(matches[activeIdx] || matches[0]);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setMentionRange(null);
              return;
            }
          }
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
            return;
          }
          if (e.key === "Escape" && onEscape) {
            e.stopPropagation();
            onEscape();
          }
        }}
        placeholder={placeholder}
        rows={rows}
        className={className}
      />
      {mentionRange && matches.length > 0 && (
        <div
          role="listbox"
          aria-label="Mention someone"
          className="absolute bottom-full left-0 z-30 mb-1.5 w-64 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white py-1 shadow-xl"
        >
          <p className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-[#A1A1AA] uppercase">
            Mention people
          </p>
          {matches.map((u, idx) => (
            <button
              key={u.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                insertMention(u);
              }}
              className={`flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-left text-xs transition-colors ${
                idx === activeIdx ? "bg-[#EFF6FF] text-[#1D4ED8]" : "text-[#18181B] hover:bg-[#F4F4F5]"
              }`}
            >
              <Avatar name={u.name} size={22} />
              <span className="min-w-0 flex-1 truncate font-medium">{u.name}</span>
              <span className="shrink-0 text-[10.5px] text-[#71717A]">{roleLabel(u.role)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const SPRING = { type: "spring", stiffness: 520, damping: 40, mass: 0.7 } as const;

const fieldClass =
  "w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-[13px] text-[#27272A] outline-none transition-colors duration-150 hover:bg-[#F4F4F5] focus:border-[#93C5FD] focus:bg-white focus:ring-2 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent";

const boxClass =
  "w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[13.5px] text-[#18181B] outline-none transition-colors duration-150 placeholder:text-[#A1A1AA] hover:border-[#D4D4D8] focus:border-[#93C5FD] focus:ring-2 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:bg-[#FAFAFA] disabled:opacity-70";

const primaryBtn =
  "cursor-pointer rounded-lg bg-[#18181B] px-3.5 py-1.5 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)] transition-colors duration-150 hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50";

const ghostBtn =
  "cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#52525B] transition-colors duration-150 hover:bg-[#F4F4F5] hover:text-[#18181B]";

/**
 * The issue panel. When someone else changes the open issue, the new version is shown right away,
 * unless this person has been working in the panel: then nothing they typed is touched and
 * they choose when to load it. Callers must key it by issue.
 */
export function CardDetailPanel(props: CardDetailProps) {
  const { card, onMutate, saving } = props;
  const [shown, setShown] = useState(card);
  const [touched, setTouched] = useState(false);

  const changed = card.updatedAt !== shown.updatedAt;
  if (card !== shown && (!changed || !touched)) setShown(card);

  function showLatest() {
    setTouched(false);
    setShown(card);
  }

  return (
    <div onInput={() => setTouched(true)} onClick={() => setTouched(true)}>
      {changed && touched && !saving && (
        <div
          role="status"
          className="sticky top-0 z-20 mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-[13px] text-[#1E40AF]"
        >
          <span>Someone else updated this issue. Loading their changes clears anything you haven&apos;t saved.</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showLatest();
            }}
            className="shrink-0 cursor-pointer rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            Load changes
          </button>
        </div>
      )}
      <CardDetailContent
        {...props}
        key={shown.updatedAt}
        card={shown}
        onMutate={async (payload) => {
          const saved = await onMutate(payload);
          if (saved) setTouched(false); // the panel starts fresh from what was saved
          return saved;
        }}
      />
    </div>
  );
}

function CardDetailContent({
  card,
  boardId,
  clientName,
  ticketKey,
  highlightCommentId,
  lists,
  assignableUsers,
  userRole,
  saving,
  onClose,
  onMutate,
  moveTargets,
  onMoveToBoard,
}: CardDetailProps) {
  const formId = useId();
  const [movingBoard, setMovingBoard] = useState(false);
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || "");
  const [list, setList] = useState(card.list);
  const [dueDate, setDueDate] = useState(card.dueDate || "");
  const [dueLabel, setDueLabel] = useState(card.dueLabel || "");
  const [priority, setPriority] = useState<Priority>(card.priority || "Medium");
  const [assigneeId, setAssigneeId] = useState(card.assignee?.userId || "");
  const [clientEditable, setClientEditable] = useState(card.clientEditable !== false);
  // Admins and team members are staff here: they can edit locked issues and set client access.
  const staff = isStaff(userRole);
  const isLockedForClient = !staff && card.clientEditable === false;
  const isClientCreated =
    card.createdByRole === "client" ||
    (!card.createdByRole && card.history?.[0]?.actorRole === "client");
  const canDelete = staff || isClientCreated;

  // Reporter who has since lost access to this board (unassigned by an admin or deactivated).
  // assignableUsers is exactly the set of active people with access to this board.
  const createdEntry = card.history?.find((h) => h.action === "created") ?? card.history?.[0];
  const reporterId =
    card.createdById ||
    (createdEntry && createdEntry.actorName === card.createdBy ? createdEntry.actorId : undefined);
  const reporterRole = card.createdByRole ?? createdEntry?.actorRole;
  const reporterRemoved =
    Boolean(reporterId) &&
    reporterRole !== "admin" &&
    assignableUsers.length > 0 &&
    !assignableUsers.some((u) => u.id === reporterId);

  const [activityTab, setActivityTab] = useState<ActivityTab>(
    highlightCommentId ? "comments" : "all"
  );
  const [newestFirst, setNewestFirst] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const commentRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!highlightCommentId) return;
    const el = commentRefs.current[highlightCommentId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightCommentId, activityTab]);

  // Escape: first leave a focused field (keeps the edit), otherwise close like the X button.
  // Nested popovers (e.g. Open in Claude) handle Escape in the capture phase and preventDefault.
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)
      ) {
        el.blur();
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copyShareLink(commentId?: string) {
    const link = issueShareUrl(boardId, card.id, commentId);
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Fallback for restricted clipboard contexts
      window.prompt("Copy share link:", link);
    }
    const key = commentId || "task";
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  }

  const [commentBody, setCommentBody] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [expandedThreads, setExpandedThreads] = useState<Set<string>>(() => new Set());
  const replyInputRef = useRef<HTMLTextAreaElement>(null);
  const [workHours, setWorkHours] = useState("0");
  const [workMins, setWorkMins] = useState("30");
  const [workDate, setWorkDate] = useState(() => localYmd());
  const [workNote, setWorkNote] = useState("");

  const comments = card.comments || [];
  const history = card.history || [];
  const worklogs = card.worklogs || [];
  const statusTheme = listTheme(list);
  const assignee =
    assignableUsers.find((u) => u.id === assigneeId) ||
    (card.assignee && card.assignee.userId === assigneeId
      ? {
          id: card.assignee.userId,
          name: card.assignee.name,
          email: "",
          role: card.assignee.role,
          boardId: null,
        }
      : undefined);

  const isDirty =
    title.trim() !== card.title ||
    description !== (card.description || "") ||
    dueDate !== (card.dueDate || "") ||
    dueLabel !== (card.dueLabel || "") ||
    priority !== (card.priority || "Medium") ||
    assigneeId !== (card.assignee?.userId || "") ||
    (staff && clientEditable !== (card.clientEditable !== false));

  function discardChanges() {
    setTitle(card.title);
    setDescription(card.description || "");
    setDueDate(card.dueDate || "");
    setDueLabel(card.dueLabel || "");
    setPriority(card.priority || "Medium");
    setAssigneeId(card.assignee?.userId || "");
    setClientEditable(card.clientEditable !== false);
  }

  async function handleStatusChange(nextList: string) {
    setList(nextList);
    await onMutate({
      action: "move",
      boardId,
      cardId: card.id,
      list: nextList,
    });
  }

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onMutate({
      action: "update",
      boardId,
      cardId: card.id,
      title: title.trim(),
      description,
      list,
      dueDate: dueDate || null,
      dueLabel: dueLabel.trim() || null,
      priority,
      assigneeId: assigneeId || null,
      ...(staff ? { clientEditable } : {}),
    });
  }

  async function handleCommentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    await onMutate({
      action: "comment",
      boardId,
      cardId: card.id,
      body: commentBody.trim(),
    });
    setCommentBody("");
  }

  async function handleWorklogSubmit(e: FormEvent) {
    e.preventDefault();
    const total = (Number(workHours) || 0) * 60 + (Number(workMins) || 0);
    if (total <= 0) return;
    await onMutate({
      action: "worklog",
      boardId,
      cardId: card.id,
      timeSpentMinutes: total,
      workDate,
      note: workNote.trim(),
    });
    setWorkNote("");
  }

  /* ---------- Comment threads (one level of replies) ---------- */
  const commentIds = new Set(comments.map((c) => c.id));
  const mentionNames = Array.from(
    new Set([...comments.map((c) => c.authorName), ...assignableUsers.map((u) => u.name)])
  );
  const isReply = (c: CardComment) => Boolean(c.parentId && commentIds.has(c.parentId));
  const topLevelComments = comments.filter((c) => !isReply(c));
  const repliesByParent = new Map<string, CardComment[]>();
  for (const c of comments) {
    if (!isReply(c)) continue;
    const list = repliesByParent.get(c.parentId as string) || [];
    list.push(c);
    repliesByParent.set(c.parentId as string, list);
  }
  for (const list of repliesByParent.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async function handleReplySubmit(e: FormEvent, parentId: string) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    await onMutate({
      action: "comment",
      boardId,
      cardId: card.id,
      body: replyBody.trim(),
      parentId,
    });
    setReplyBody("");
    setReplyingTo(null);
  }

  function startReply(root: CardComment, mention?: string) {
    setReplyingTo(root.id);
    setReplyBody(mention ? `@${mention} ` : "");
    setExpandedThreads((cur) => new Set(cur).add(root.id));
    window.setTimeout(() => {
      const el = replyInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 60);
  }

  function renderComment(c: CardComment, asReply: boolean, root?: CardComment) {
    const highlighted = highlightCommentId === c.id;
    const replyCount = repliesByParent.get(c.id)?.length || 0;
    return (
      <div
        ref={(el) => {
          commentRefs.current[c.id] = el;
        }}
        className={`group/comment min-w-0 overflow-hidden rounded-xl border transition-[border-color,box-shadow] duration-150 ${asReply ? "px-3 py-2" : "px-3.5 py-2.5"} ${
          highlighted
            ? "border-[#93C5FD] bg-[#EFF6FF] ring-2 ring-[#DBEAFE]"
            : "border-[#EDEDF0] bg-white hover:border-[#E4E4E7] hover:shadow-[0_1px_3px_rgba(16,24,40,0.06)]"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {asReply && <Avatar name={c.authorName} size={20} />}
          <span className="text-[13px] font-semibold text-[#18181B]">{c.authorName}</span>
          <RoleTag role={c.authorRole} />
          <span className="text-xs text-[#A1A1AA]">{formatTime(c.createdAt)}</span>
          <button
            type="button"
            onClick={() => void copyShareLink(c.id)}
            className="ml-auto flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-[#71717A] opacity-0 transition hover:bg-[#F4F4F5] hover:text-[#18181B] group-hover/comment:opacity-100 focus:opacity-100"
          >
            {copiedKey === c.id ? <Check size={13} /> : <Link2 size={13} />}
            {copiedKey === c.id ? "Copied" : "Link"}
          </button>
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#27272A]">
          {renderBody(c.body, mentionNames)}
        </p>
        <div className="mt-1.5 -ml-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => (asReply && root ? startReply(root, c.authorName) : startReply(c))}
            className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <Reply size={13} /> Reply
          </button>
          {!asReply && replyCount > 0 && (
            <button
              type="button"
              onClick={() =>
                setExpandedThreads((cur) => {
                  const next = new Set(cur);
                  if (next.has(c.id)) next.delete(c.id);
                  else next.add(c.id);
                  return next;
                })
              }
              className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#2563EB] transition hover:bg-[#EFF6FF]"
            >
              <MessageSquare size={13} />
              {replyCount} {replyCount === 1 ? "reply" : "replies"}
            </button>
          )}
        </div>
      </div>
    );
  }

  function renderThread(root: CardComment) {
    const replies = repliesByParent.get(root.id) || [];
    const hasHighlight = replies.some((r) => r.id === highlightCommentId);
    const expanded = expandedThreads.has(root.id) || hasHighlight || replies.length <= 3;
    const visible = expanded ? replies : replies.slice(-2);
    const composing = replyingTo === root.id;
    if (replies.length === 0 && !composing) return null;
    return (
      <div className="mt-2 ml-3 space-y-2 border-l border-[#E4E4E7] pl-4">
        {!expanded && (
          <button
            type="button"
            onClick={() => setExpandedThreads((cur) => new Set(cur).add(root.id))}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[#2563EB] transition hover:bg-[#EFF6FF]"
          >
            Show {replies.length - visible.length} earlier{" "}
            {replies.length - visible.length === 1 ? "reply" : "replies"}
          </button>
        )}
        <AnimatePresence initial={false}>
          {visible.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="min-w-0"
            >
              {renderComment(r, true, root)}
            </motion.div>
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {composing && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={(e) => handleReplySubmit(e, root.id)}
              className="overflow-visible"
            >
              <MentionTextarea
                textareaRef={replyInputRef}
                value={replyBody}
                onChange={setReplyBody}
                users={assignableUsers}
                placeholder={`Reply to ${root.authorName}… Type @ to mention`}
                rows={2}
                className={`${boxClass} min-h-[64px] resize-y bg-white [field-sizing:content]`}
                onEscape={() => setReplyingTo(null)}
              />
              <div className="flex items-center gap-2 pt-2">
                <button type="submit" disabled={saving || !replyBody.trim()} className={primaryBtn}>
                  {saving ? "Replying…" : "Reply"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(null);
                    setReplyBody("");
                  }}
                  className={ghostBtn}
                >
                  Cancel
                </button>
                <span className="ml-auto text-xs text-[#A1A1AA]">Ctrl + Enter to send</span>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    );
  }

  type UnifiedItem =
    | { kind: "comment"; id: string; timestamp: string; authorName: string; comment: CardComment }
    | { kind: "history"; id: string; timestamp: string; actorName: string; actorRole: string; details: string }
    | { kind: "worklog"; id: string; timestamp: string; authorName: string; minutes: number; workDate: string; note: string };

  const unifiedItems: UnifiedItem[] = [
    ...topLevelComments.map((c) => ({
      kind: "comment" as const,
      id: c.id,
      timestamp: c.createdAt,
      authorName: c.authorName,
      comment: c,
    })),
    ...history.map((h) => ({
      kind: "history" as const,
      id: h.id,
      timestamp: h.timestamp,
      actorName: h.actorName,
      actorRole: h.actorRole,
      details: h.details,
    })),
    ...worklogs.map((w) => ({
      kind: "worklog" as const,
      id: w.id,
      timestamp: w.createdAt,
      authorName: w.authorName,
      minutes: w.timeSpentMinutes,
      workDate: w.workDate,
      note: w.note,
    })),
  ].sort((a, b) =>
    newestFirst ? b.timestamp.localeCompare(a.timestamp) : a.timestamp.localeCompare(b.timestamp)
  );

  const shownItems = unifiedItems.filter((item) =>
    activityTab === "all"
      ? true
      : activityTab === "comments"
      ? item.kind === "comment"
      : activityTab === "history"
      ? item.kind === "history"
      : item.kind === "worklog"
  );

  const tabs = [
    { id: "all", label: "All", icon: <Layers size={13} /> },
    { id: "comments", label: `Comments (${comments.length})`, icon: <MessageSquare size={13} /> },
    { id: "history", label: "History", icon: <History size={13} /> },
  ] as const;

  const emptyText =
    activityTab === "comments"
      ? "No comments yet. Start the conversation."
      : activityTab === "history"
      ? "No history recorded yet."
      : activityTab === "worklog"
      ? "No work logged yet."
      : "No activity yet.";

  return (
    <div>
      {/* ============================ HEADER ============================ */}
      <div className="flex items-center justify-between gap-4 border-b border-[#EDEDF0] pb-3">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-[#A1A1AA]">
          <span className="hidden sm:inline">Projects</span>
          <span className="hidden sm:inline">/</span>
          <span className="truncate text-[#71717A]">{clientName}</span>
          <span>/</span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EDEDF0] bg-[#FAFAFA] px-2 py-0.5 text-[12.5px] font-medium tabular-nums text-[#3F3F46]">
            <PriorityIcon priority={card.priority} size={13} />
            {ticketKey || card.id.slice(0, 10)}
          </span>
          {card.archived && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F5F3FF] px-2 py-0.5 text-xs font-medium text-[#6D28D9]">
              <Archive size={12} /> Archived
            </span>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          {/* Claude access is for staff (admins and team members). */}
          {staff && (
            <OpenInClaudeMenu
              compact
              getPrompt={() =>
                buildTaskClaudePrompt({
                  boardId,
                  boardName: clientName,
                  ticketKey,
                  card,
                  url:
                    typeof window !== "undefined"
                      ? `${window.location.origin}${window.location.pathname}?boardId=${encodeURIComponent(boardId)}&cardId=${encodeURIComponent(card.id)}`
                      : undefined,
                })
              }
            />
          )}
          <HeaderButton
            onClick={() => void copyShareLink()}
            label={copiedKey === "task" ? "Link copied" : "Copy link"}
            active={copiedKey === "task"}
          >
            {copiedKey === "task" ? <Check size={16} /> : <Link2 size={16} />}
          </HeaderButton>
          {staff && (
            <HeaderButton
              disabled={saving}
              onClick={() =>
                onMutate({ action: "archive", boardId, cardId: card.id, archived: !card.archived })
              }
              label={card.archived ? "Restore from archive" : "Archive"}
            >
              {card.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            </HeaderButton>
          )}
          {canDelete && (
            <HeaderButton
              disabled={saving}
              danger
              onClick={async () => {
                if (!window.confirm("Delete this task permanently?")) return;
                await onMutate({ action: "delete", boardId, cardId: card.id });
                onClose?.();
              }}
              label="Delete"
            >
              <Trash2 size={16} />
            </HeaderButton>
          )}
          {onClose && (
            <>
              <span className="mx-1 h-5 w-px bg-[#E4E4E7]" />
              <HeaderButton onClick={onClose} label="Close (Esc)">
                <X size={18} />
              </HeaderButton>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ============================ LEFT ============================ */}
        <div className="min-w-0 space-y-7">
          {isLockedForClient && (
            <div className="flex items-start gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E]">
              <Lock size={16} className="mt-0.5 shrink-0" />
              <span>
                <strong className="font-semibold">Locked by the team.</strong> You can read the details
                and add comments, but editing and status changes are turned off.
              </span>
            </div>
          )}

          <textarea
            value={title}
            disabled={isLockedForClient}
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
            rows={1}
            aria-label="Issue title"
            className="-mx-2 block w-[calc(100%+1rem)] resize-none [field-sizing:content] rounded-lg border border-transparent bg-transparent px-2 py-1 text-xl font-semibold leading-snug tracking-[-0.01em] text-[#18181B] outline-none transition-colors duration-150 hover:bg-[#F7F7F8] focus:border-[#93C5FD] focus:bg-white focus:ring-2 focus:ring-[#DBEAFE] disabled:cursor-not-allowed disabled:hover:bg-transparent sm:text-[22px]"
          />

          {/* Quick facts strip */}
          <div className="-mt-4 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{
                background: statusTheme.soft,
                color: statusTheme.text,
                boxShadow: `inset 0 0 0 1px ${statusTheme.color}40`,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: statusTheme.color }} />
              {list}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#EDEDF0] bg-white px-2.5 py-0.5 text-xs font-medium text-[#52525B]">
              <PriorityIcon priority={priority} size={12} /> {priority}
            </span>
            {dueDate && (
              <DueChip
                dueDate={dueDate}
                dueLabel={dueLabel || null}
                today={localYmd()}
                isDone={list.toLowerCase() === "done"}
              />
            )}
            {comments.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#EDEDF0] bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#52525B]">
                <MessageSquare size={12} className="text-[#A1A1AA]" /> {comments.length}
              </span>
            )}
          </div>

          <section>
            <SectionTitle icon={<AlignLeft size={15} />}>Description</SectionTitle>
            {isLockedForClient && !description.trim() ? (
              <p className="px-3 py-2 text-[13px] text-[#A1A1AA]">No description.</p>
            ) : (
              <DescriptionEditor
                key={card.id}
                variant="panel"
                value={description}
                disabled={isLockedForClient}
                onChange={setDescription}
                placeholder="Add a description — goals, links, acceptance criteria…"
              />
            )}
          </section>

          {/* Unsaved changes bar */}
          <AnimatePresence>
            {isDirty && !isLockedForClient && (
              <motion.div
                initial={{ opacity: 0, y: 8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: 8, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DBEAFE] bg-[#F5F8FF] px-4 py-2">
                  <span className="flex items-center gap-2 text-[13px] font-medium text-[#1D4ED8]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                    Unsaved changes
                  </span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={discardChanges} className={ghostBtn}>
                      Discard
                    </button>
                    <button type="submit" form={formId} disabled={saving || !title.trim()} className={primaryBtn}>
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ---------------- Activity ---------------- */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <SectionTitle icon={<History size={15} />} className="mb-0">
                Activity
              </SectionTitle>
              <button
                type="button"
                onClick={() => setNewestFirst((v) => !v)}
                className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <ArrowUpDown size={13} />
                {newestFirst ? "Newest first" : "Oldest first"}
              </button>
            </div>

            <div className="inline-flex rounded-lg bg-[#F4F4F5] p-0.5" role="tablist" aria-label="Activity filter">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activityTab === t.id}
                  onClick={() => setActivityTab(t.id)}
                  className={`relative flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    activityTab === t.id ? "text-[#18181B]" : "text-[#71717A] hover:text-[#18181B]"
                  }`}
                >
                  {activityTab === t.id && (
                    <motion.span
                      layoutId={`detail-tab-${card.id}`}
                      transition={SPRING}
                      className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgba(16,24,40,0.1)]"
                    />
                  )}
                  <span className="relative">{t.icon}</span>
                  <span className="relative">{t.label}</span>
                </button>
              ))}
            </div>

            {/* Composer */}
            {(activityTab === "all" || activityTab === "comments") && (
              <form onSubmit={handleCommentSubmit} className="mt-4 flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[#71717A]">
                  <MessageSquare size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <MentionTextarea
                    value={commentBody}
                    onChange={setCommentBody}
                    users={assignableUsers}
                    placeholder="Add a comment… Type @ to mention someone"
                    rows={2}
                    className={`${boxClass} resize-y [field-sizing:content] min-h-[64px]`}
                  />
                  <AnimatePresence>
                    {commentBody.trim() && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="flex items-center gap-2 pt-2">
                          <button type="submit" disabled={saving} className={primaryBtn}>
                            {saving ? "Posting…" : "Comment"}
                          </button>
                          <button type="button" onClick={() => setCommentBody("")} className={ghostBtn}>
                            Cancel
                          </button>
                          <span className="ml-auto text-xs text-[#A1A1AA]">Ctrl + Enter to post</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <p className="mt-1.5 text-[11.5px] text-[#A1A1AA]">
                    Comments are kept permanently as part of the project history.
                  </p>
                </div>
              </form>
            )}

            {activityTab === "worklog" && (
              <form
                onSubmit={handleWorklogSubmit}
                className="mt-4 space-y-3 rounded-xl border border-[#DCDFE4] bg-[#F7F8F9] p-4"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
                  <Timer size={16} className="text-[#1F845A]" /> Log time
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <MiniField label="Hours">
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={workHours}
                      onChange={(e) => setWorkHours(e.target.value)}
                      className={`${boxClass} bg-white`}
                    />
                  </MiniField>
                  <MiniField label="Minutes">
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={workMins}
                      onChange={(e) => setWorkMins(e.target.value)}
                      className={`${boxClass} bg-white`}
                    />
                  </MiniField>
                  <MiniField label="Date">
                    <input
                      type="date"
                      value={workDate}
                      onChange={(e) => setWorkDate(e.target.value)}
                      className={`${boxClass} bg-white`}
                    />
                  </MiniField>
                </div>
                <input
                  type="text"
                  value={workNote}
                  onChange={(e) => setWorkNote(e.target.value)}
                  placeholder="What did you work on?"
                  className={`${boxClass} bg-white`}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || (Number(workHours) || 0) * 60 + (Number(workMins) || 0) <= 0}
                    className="cursor-pointer rounded-lg bg-[#1F845A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#216E4E] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Log work
                  </button>
                </div>
              </form>
            )}

            {/* Timeline */}
            <div className="mt-5">
              {shownItems.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-dashed border-[#E4E4E7] py-8 text-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F5] text-[#A1A1AA]">
                    <MessageSquare size={16} />
                  </span>
                  <p className="mt-2 text-[13px] text-[#71717A]">{emptyText}</p>
                </div>
              ) : (
                <ol className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-[13.5px] before:w-px before:bg-[#EDEDF0]">
                  {shownItems.map((item, i) => (
                    <motion.li
                      key={`${activityTab}-${item.id}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, delay: Math.min(i, 10) * 0.025, ease: [0.16, 1, 0.3, 1] }}
                      className="relative flex gap-3"
                    >
                      {item.kind === "comment" ? (
                        <>
                          <Avatar name={item.authorName} size={28} className="relative ring-4 ring-white" />
                          <div className="min-w-0 flex-1">
                            {renderComment(item.comment, false)}
                            {renderThread(item.comment)}
                          </div>
                        </>
                      ) : item.kind === "worklog" ? (
                        <>
                          <TimelineDot color="#15803D" soft="#F0FDF4">
                            <Timer size={13} />
                          </TimelineDot>
                          <div className="min-w-0 flex-1 pt-1 text-[13px]">
                            <p className="text-[#52525B]">
                              <span className="font-medium text-[#18181B]">{item.authorName}</span> logged{" "}
                              <span className="rounded bg-[#F0FDF4] px-1.5 py-0.5 font-medium text-[#15803D]">
                                {formatMinutes(item.minutes)}
                              </span>{" "}
                              for {item.workDate}
                            </p>
                            {item.note && <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[#27272A]">{item.note}</p>}
                            <p className="mt-0.5 text-xs text-[#A1A1AA]">{formatTime(item.timestamp)}</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <TimelineDot color="#A1A1AA" soft="#F4F4F5">
                            <History size={13} />
                          </TimelineDot>
                          <div className="min-w-0 flex-1 pt-1 text-[13px]">
                            <p className="text-[#71717A]">
                              <span className="font-medium text-[#3F3F46]">{item.actorName}</span>{" "}
                              {item.details}
                            </p>
                            <p className="mt-0.5 text-xs text-[#A1A1AA]">{formatTime(item.timestamp)}</p>
                          </div>
                        </>
                      )}
                    </motion.li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>

        {/* ============================ RIGHT ============================ */}
        <form id={formId} onSubmit={handleSaveDetails} className="space-y-4 lg:sticky lg:top-0 lg:self-start">
          {/* Status */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span
                className="pointer-events-none absolute top-1/2 left-3.5 h-2 w-2 -translate-y-1/2 rounded-full"
                style={{ background: statusTheme.color }}
              />
              <select
                value={list}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={saving || isLockedForClient}
                aria-label="Status"
                className="w-full cursor-pointer appearance-none rounded-lg py-2 pr-8 pl-8 text-[13px] font-medium outline-none transition duration-150 hover:brightness-[0.98] focus-visible:ring-2 focus-visible:ring-[#93C5FD] disabled:cursor-not-allowed disabled:opacity-60 [&>option]:bg-white [&_option]:text-[#18181B] [&_optgroup]:text-[#71717A]"
                style={{
                  background: statusTheme.soft,
                  color: statusTheme.text,
                  boxShadow: `inset 0 0 0 1px ${statusTheme.color}55`,
                }}
              >
                {lists.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
                style={{ color: statusTheme.text }}
              />
            </div>
          </div>

          {/* Details card */}
          <div className="rounded-xl border border-[#EDEDF0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <p className="border-b border-[#F1F1F4] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]">
              Details
            </p>
            <div className="space-y-0.5 p-2">
              {staff && onMoveToBoard && moveTargets && moveTargets.length > 0 && (
                <DetailRow label="Board">
                  <select
                    value={boardId}
                    disabled={movingBoard || saving}
                    aria-label="Move to board"
                    title="Move this issue to another board"
                    onChange={async (e) => {
                      const toBoardId = e.target.value;
                      const target = moveTargets.find((b) => b.boardId === toBoardId);
                      if (!target || toBoardId === boardId) return;
                      const ok = window.confirm(
                        `Move "${card.title}" to "${target.clientName}"?\n\n` +
                          `It gets a new issue key there, and later issues on "${clientName}" are renumbered. ` +
                          "Comments, history and work logs move with it."
                      );
                      if (!ok) return;
                      setMovingBoard(true);
                      try {
                        await onMoveToBoard(toBoardId);
                      } finally {
                        setMovingBoard(false);
                      }
                    }}
                    className={`${fieldClass} cursor-pointer truncate`}
                  >
                    <option value={boardId}>{clientName}</option>
                    {moveTargets
                      .filter((b) => b.boardId !== boardId)
                      .map((b) => (
                        <option key={b.boardId} value={b.boardId}>
                          Move to {b.clientName}
                        </option>
                      ))}
                  </select>
                </DetailRow>
              )}
              <DetailRow label="Assignee">
                <div
                  className="group/assignee relative"
                  title={
                    assignee ? `${assignee.name} (${roleLabel(assignee.role)})` : "Unassigned"
                  }
                >
                  <div
                    className={`flex min-h-[34px] items-center gap-2 rounded-md px-2 py-1 text-[13px] transition-colors duration-150 ${
                      isLockedForClient ? "opacity-60" : "group-hover/assignee:bg-[#F4F4F5]"
                    }`}
                  >
                    {assignee ? (
                      <Avatar name={assignee.name} size={22} />
                    ) : (
                      <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-dashed border-[#C4C9D2] text-[#A1A1AA]">
                        <UserIcon size={11} />
                      </span>
                    )}
                    <span className={`min-w-0 flex-1 truncate ${assignee ? "text-[#27272A]" : "text-[#A1A1AA]"}`}>
                      {assignee ? assignee.name : "Unassigned"}
                    </span>
                    {assignee && (
                      <span className="shrink-0 text-[11px] text-[#A1A1AA]">{roleLabel(assignee.role)}</span>
                    )}
                    <ChevronDown size={13} className="shrink-0 text-[#A1A1AA]" />
                  </div>
                  <select
                    value={assigneeId}
                    disabled={isLockedForClient}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    aria-label="Assignee"
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed [&_option]:text-[#18181B] [&_optgroup]:text-[#71717A]"
                  >
                    <option value="">Unassigned</option>
                    {assignee && !assignableUsers.some((u) => u.id === assignee.id) && (
                      <option value={assignee.id}>
                        {assignee.name} ({roleLabel(assignee.role)})
                      </option>
                    )}
                    {groupByRole(assignableUsers).map((g) => (
                      <optgroup key={g.role} label={g.label}>
                        {g.people.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({roleLabel(u.role)})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </DetailRow>

              <DetailRow label="Reporter">
                <div
                  className="flex min-w-0 items-center gap-2 px-2 py-1.5"
                  title={reporterRemoved ? `${card.createdBy} no longer has access to this board` : undefined}
                >
                  <span className={reporterRemoved ? "opacity-60 grayscale" : undefined}>
                    <Avatar name={card.createdBy || "?"} size={22} />
                  </span>
                  <div className="min-w-0 leading-tight">
                    <span
                      className={`block truncate text-[13px] ${
                        reporterRemoved ? "text-[#71717A]" : "text-[#27272A]"
                      }`}
                    >
                      {card.createdBy}
                    </span>
                    {reporterRemoved && (
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[#A1A1AA]">
                        <UserX size={11} aria-hidden />
                        No longer on this board
                      </span>
                    )}
                  </div>
                </div>
              </DetailRow>

              <DetailRow label="Priority">
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#F7F7F8] p-0.5">
                  {(["Low", "Medium", "High", "Urgent"] as const).map((p) => {
                    const meta = PRIORITY[p];
                    const active = priority === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        disabled={isLockedForClient}
                        onClick={() => setPriority(p)}
                        title={p}
                        aria-pressed={active}
                        className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-md py-1 text-[11px] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                          active ? "bg-white shadow-[0_1px_2px_rgba(16,24,40,0.1)]" : "hover:bg-white/70"
                        }`}
                        style={{ color: active ? meta.color : "#71717A" }}
                      >
                        <meta.Icon size={14} strokeWidth={2.5} style={{ color: meta.color }} />
                        {p}
                      </button>
                    );
                  })}
                </div>
              </DetailRow>

              <DetailRow label="Due date">
                <div className="relative">
                  <CalendarDays
                    size={14}
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#A1A1AA]"
                  />
                  <input
                    type="date"
                    value={dueDate}
                    disabled={isLockedForClient}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`${fieldClass} pl-8`}
                  />
                </div>
              </DetailRow>

              <DetailRow label="Milestone">
                <div className="relative">
                  <Flag
                    size={14}
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#A1A1AA]"
                  />
                  <input
                    type="text"
                    value={dueLabel}
                    disabled={isLockedForClient}
                    onChange={(e) => setDueLabel(e.target.value)}
                    placeholder="None"
                    maxLength={40}
                    className={`${fieldClass} pl-8`}
                  />
                </div>
                {!isLockedForClient && (
                  <div className="mt-1 flex flex-wrap gap-1 px-2">
                    {["Milestone", "Review", "UAT", "Launch"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDueLabel(preset)}
                        className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                          dueLabel === preset
                            ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#EDEDF0] text-[#71717A] hover:border-[#D4D4D8] hover:text-[#27272A]"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                )}
              </DetailRow>

              {staff && (
                <label className="mx-1 mt-2 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#F1F1F4] bg-[#FAFAFA] px-3 py-2.5 transition-colors hover:bg-[#F4F4F5]">
                  <span>
                    <span className="block text-[13px] font-medium text-[#18181B]">Client can edit</span>
                    <span className="block text-[11.5px] text-[#71717A]">Off locks this issue for the client</span>
                  </span>
                  <span className="relative inline-flex">
                    <input
                      type="checkbox"
                      checked={clientEditable}
                      onChange={(e) => setClientEditable(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="h-5 w-9 rounded-full bg-[#D4D4D8] transition-colors duration-200 peer-checked:bg-[#16A34A] peer-focus-visible:ring-2 peer-focus-visible:ring-[#93C5FD]" />
                    <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 peer-checked:translate-x-4" />
                  </span>
                </label>
              )}
            </div>

            {!isLockedForClient && (
              <div className="border-t border-[#F1F1F4] p-2.5">
                {isDirty || saving ? (
                  <button
                    type="submit"
                    disabled={saving || !title.trim()}
                    className={`${primaryBtn} w-full py-2`}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                ) : (
                  <p className="flex items-center justify-center gap-1.5 py-1.5 text-xs text-[#71717A]">
                    <Check size={13} className="text-[#16A34A]" /> All changes saved
                  </p>
                )}
              </div>
            )}
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-1 text-[11.5px]">
            <dt className="text-[#A1A1AA]">Created</dt>
            <dd className="text-[#71717A]">{formatTime(card.createdAt)}</dd>
            <dt className="text-[#A1A1AA]">Updated</dt>
            <dd className="text-[#71717A]">{formatTime(card.updatedAt)}</dd>
          </dl>
        </form>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */

function HeaderButton({
  children,
  label,
  onClick,
  disabled,
  danger,
  active,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 disabled:opacity-50 ${
        active
          ? "bg-[#F0FDF4] text-[#16A34A]"
          : danger
          ? "text-[#71717A] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
          : "text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
      }`}
    >
      {children}
    </button>
  );
}

function SectionTitle({
  icon,
  children,
  className = "mb-2",
}: {
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3 className={`flex items-center gap-2 text-[13px] font-semibold text-[#18181B] ${className}`}>
      <span className="text-[#A1A1AA]">{icon}</span>
      {children}
    </h3>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-2 rounded-lg px-2 py-1">
      <span className="pt-[7px] text-[12.5px] text-[#71717A]">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function MiniField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-[#71717A]">{label}</span>
      {children}
    </label>
  );
}

const ROLE_TAG_STYLE: Record<string, string> = {
  admin: "bg-[#18181B] text-white",
  member: "bg-[#EFF6FF] text-[#1D4ED8]",
  client: "bg-[#F5F3FF] text-[#6D28D9]",
};

function RoleTag({ role }: { role: string }) {
  return (
    <span className={`rounded-full px-1.5 py-px text-[10.5px] font-medium ${ROLE_TAG_STYLE[role] ?? ROLE_TAG_STYLE.client}`}>
      {roleLabel(role)}
    </span>
  );
}

function TimelineDot({ children, color, soft }: { children: ReactNode; color: string; soft: string }) {
  return (
    <span
      className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-white"
      style={{ background: soft, color }}
    >
      {children}
    </span>
  );
}

export function CardDetailModal(props: CardDetailProps) {
  const lenis = useLenis();

  useEffect(() => {
    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      lenis?.start();
    };
  }, [lenis]);

  // Escape is handled inside CardDetailPanel.

  return (
    <motion.div
      data-lenis-prevent
      onWheel={(e) => e.stopPropagation()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#091E42]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && props.onClose) props.onClose();
      }}
    >
      <motion.div
        data-lenis-prevent
        role="dialog"
        aria-modal="true"
        aria-label={props.ticketKey ? `${props.ticketKey}: ${props.card.title}` : props.card.title}
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7"
      >
        <CardDetailPanel {...props} />
      </motion.div>
    </motion.div>
  );
}
