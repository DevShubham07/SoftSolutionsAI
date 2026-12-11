"use client";

import { useLenis } from "lenis/react";
import {
  AlignLeft,
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  CheckCircle2,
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
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { FormEvent, ReactNode, useEffect, useId, useRef, useState } from "react";
import { Avatar, PRIORITY, PriorityIcon, listTheme } from "@/components/client/board-ui";
import { OpenInClaudeMenu } from "@/components/client/open-in-claude-menu";
import { buildTaskClaudePrompt } from "@/lib/claude-prompt";
import type { AssignableUser, BoardCard, CardComment } from "@/lib/client-storage";

export interface CardDetailProps {
  card: BoardCard;
  boardId: string;
  clientName: string;
  ticketKey?: string;
  highlightCommentId?: string | null;
  lists: string[];
  assignableUsers: AssignableUser[];
  userRole: "admin" | "client";
  saving: boolean;
  onClose?: () => void;
  onMutate: (payload: Record<string, unknown>) => Promise<void>;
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

/** Highlights a leading "@Name" (a known person) so a reply reads as a mention. */
function renderBody(body: string, names: string[]): ReactNode {
  const name = names
    .filter(Boolean)
    .sort((x, y) => y.length - x.length)
    .find((n) => body.startsWith(`@${n}`));
  if (!name) return body;
  return (
    <>
      <span className="rounded bg-[#E9F2FF] px-1 font-semibold text-[#0055CC]">@{name}</span>
      {body.slice(name.length + 1)}
    </>
  );
}

const SPRING = { type: "spring", stiffness: 520, damping: 40, mass: 0.7 } as const;

const fieldClass =
  "w-full rounded-lg border-2 border-transparent bg-transparent px-2.5 py-1.5 text-sm text-[#172B4D] outline-none transition hover:bg-[#F1F2F4] focus:border-[#388BFF] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent";

const boxClass =
  "w-full rounded-lg border-2 border-[#DCDFE4] bg-[#F7F8F9] px-3 py-2 text-sm text-[#172B4D] outline-none transition placeholder:text-[#8590A2] hover:bg-[#F1F2F4] focus:border-[#388BFF] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60";

export function CardDetailPanel({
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
}: CardDetailProps) {
  const formId = useId();
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || "");
  const [list, setList] = useState(card.list);
  const [dueDate, setDueDate] = useState(card.dueDate || "");
  const [dueLabel, setDueLabel] = useState(card.dueLabel || "");
  const [priority, setPriority] = useState<Priority>(card.priority || "Medium");
  const [assigneeId, setAssigneeId] = useState(card.assignee?.userId || "");
  const [clientEditable, setClientEditable] = useState(card.clientEditable !== false);
  const isLockedForClient = userRole !== "admin" && card.clientEditable === false;
  const isClientCreated =
    card.createdByRole === "client" ||
    (!card.createdByRole && card.history?.[0]?.actorRole === "client");
  const canDelete = userRole === "admin" || isClientCreated;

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

  async function copyShareLink(commentId?: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("boardId", boardId);
    url.searchParams.set("cardId", card.id);
    if (commentId) {
      url.searchParams.set("commentId", commentId);
    } else {
      url.searchParams.delete("commentId");
    }
    try {
      await navigator.clipboard.writeText(url.toString());
    } catch {
      // Fallback for restricted clipboard contexts
      window.prompt("Copy share link:", url.toString());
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
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [workNote, setWorkNote] = useState("");

  const comments = card.comments || [];
  const history = card.history || [];
  const worklogs = card.worklogs || [];
  const doneList = lists.find((l) => l.toLowerCase() === "done");
  const isDone = list === doneList;
  const statusTheme = listTheme(list);
  const assignee = assignableUsers.find((u) => u.id === assigneeId);

  const isDirty =
    title.trim() !== card.title ||
    description !== (card.description || "") ||
    dueDate !== (card.dueDate || "") ||
    dueLabel !== (card.dueLabel || "") ||
    priority !== (card.priority || "Medium") ||
    assigneeId !== (card.assignee?.userId || "") ||
    (userRole === "admin" && clientEditable !== (card.clientEditable !== false));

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
      ...(userRole === "admin" ? { clientEditable } : {}),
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
        className={`group/comment rounded-xl border transition ${asReply ? "px-3.5 py-2.5" : "px-4 py-3"} ${
          highlighted ? "border-[#388BFF] bg-[#E9F2FF] ring-2 ring-[#85B8FF]" : "border-[#DCDFE4] bg-white"
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {asReply && <Avatar name={c.authorName} size={22} />}
          <span className="text-sm font-semibold text-[#172B4D]">{c.authorName}</span>
          <RoleTag role={c.authorRole} />
          <span className="text-xs text-[#626F86]">{formatTime(c.createdAt)}</span>
          <button
            type="button"
            onClick={() => void copyShareLink(c.id)}
            className="ml-auto flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-[#0C66E4] opacity-0 transition hover:bg-[#E9F2FF] group-hover/comment:opacity-100 focus:opacity-100"
          >
            {copiedKey === c.id ? <Check size={13} /> : <Link2 size={13} />}
            {copiedKey === c.id ? "Copied" : "Link"}
          </button>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#172B4D]">
          {renderBody(c.body, mentionNames)}
        </p>
        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => (asReply && root ? startReply(root, c.authorName) : startReply(c))}
            className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-[#44546F] transition hover:bg-[#F1F2F4] hover:text-[#0C66E4]"
          >
            <Reply size={14} /> Reply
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
              className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#0C66E4] transition hover:bg-[#E9F2FF]"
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
      <div className="mt-2 ml-4 space-y-2 border-l-2 border-[#DCDFE4] pl-4">
        {!expanded && (
          <button
            type="button"
            onClick={() => setExpandedThreads((cur) => new Set(cur).add(root.id))}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-[#0C66E4] transition hover:bg-[#E9F2FF]"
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
              className="overflow-hidden"
            >
              <textarea
                ref={replyInputRef}
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    setReplyingTo(null);
                  }
                }}
                placeholder={`Reply to ${root.authorName}…`}
                rows={2}
                className={`${boxClass} min-h-[64px] resize-y bg-white [field-sizing:content]`}
              />
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving || !replyBody.trim()}
                  className="cursor-pointer rounded-lg bg-[#0C66E4] px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0055CC] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Replying…" : "Reply"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(null);
                    setReplyBody("");
                  }}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold text-[#44546F] transition hover:bg-[#F1F2F4]"
                >
                  Cancel
                </button>
                <span className="ml-auto text-xs text-[#626F86]">Ctrl + Enter to send</span>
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
    { id: "all", label: "All", icon: <Layers size={15} /> },
    { id: "comments", label: `Comments (${comments.length})`, icon: <MessageSquare size={15} /> },
    { id: "history", label: "History", icon: <History size={15} /> },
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
      <div className="flex items-center justify-between gap-4 border-b border-[#DCDFE4] pb-4">
        <nav className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-[#626F86]">
          <span className="hidden sm:inline">Projects</span>
          <span className="hidden text-[#B3B9C4] sm:inline">/</span>
          <span className="truncate font-medium text-[#44546F]">{clientName}</span>
          <span className="text-[#B3B9C4]">/</span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F2F4] px-2 py-1 text-sm font-semibold text-[#172B4D]">
            <PriorityIcon priority={card.priority} size={15} />
            {ticketKey || card.id.slice(0, 10)}
          </span>
          {card.archived && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F3F0FF] px-2 py-1 text-xs font-semibold text-[#5E4DB2]">
              <Archive size={13} /> Archived
            </span>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          {userRole === "admin" && (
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
            {copiedKey === "task" ? <Check size={18} /> : <Link2 size={18} />}
          </HeaderButton>
          {userRole === "admin" && (
            <HeaderButton
              disabled={saving}
              onClick={() =>
                onMutate({ action: "archive", boardId, cardId: card.id, archived: !card.archived })
              }
              label={card.archived ? "Restore from archive" : "Archive"}
            >
              {card.archived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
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
              <Trash2 size={18} />
            </HeaderButton>
          )}
          {onClose && (
            <>
              <span className="mx-1 h-6 w-px bg-[#DCDFE4]" />
              <HeaderButton onClick={onClose} label="Close (Esc)">
                <X size={20} />
              </HeaderButton>
            </>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ============================ LEFT ============================ */}
        <div className="min-w-0 space-y-6">
          {isLockedForClient && (
            <div className="flex items-start gap-3 rounded-lg border-l-4 border-[#B38600] bg-[#FFF7D6] px-4 py-3 text-sm text-[#7F5F01]">
              <Lock size={18} className="mt-0.5 shrink-0" />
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
            className="-mx-2.5 block w-[calc(100%+1.25rem)] resize-none [field-sizing:content] rounded-lg border-2 border-transparent bg-transparent px-2.5 py-1 text-lg font-semibold leading-snug tracking-tight text-[#09090B] outline-none transition hover:bg-[#F4F4F5] focus:border-[#388BFF] focus:bg-white disabled:cursor-not-allowed disabled:hover:bg-transparent sm:text-xl"
          />

          {/* Quick facts strip */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium"
              style={{ background: statusTheme.soft, color: statusTheme.text }}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: statusTheme.color }} />
              {list}
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold"
              style={{ background: PRIORITY[priority].soft, color: PRIORITY[priority].color }}
            >
              <PriorityIcon priority={priority} size={14} /> {priority}
            </span>
            {comments.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F2F4] px-2.5 py-1 text-xs font-semibold text-[#44546F]">
                <MessageSquare size={13} /> {comments.length}
              </span>
            )}
          </div>

          <section>
            <SectionTitle icon={<AlignLeft size={17} />}>Description</SectionTitle>
            <textarea
              value={description}
              disabled={isLockedForClient}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Add a description — goals, links, acceptance criteria…"
              className={`${boxClass} min-h-28 resize-y [field-sizing:content] leading-relaxed`}
            />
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
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#E9F2FF] px-4 py-2.5">
                  <span className="text-sm font-medium text-[#0055CC]">You have unsaved changes</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={discardChanges}
                      className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold text-[#44546F] transition hover:bg-white/70"
                    >
                      Discard
                    </button>
                    <button
                      type="submit"
                      form={formId}
                      disabled={saving || !title.trim()}
                      className="cursor-pointer rounded-lg bg-[#0C66E4] px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0055CC] disabled:cursor-not-allowed disabled:opacity-50"
                    >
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
              <SectionTitle icon={<History size={17} />} className="mb-0">
                Activity
              </SectionTitle>
              <button
                type="button"
                onClick={() => setNewestFirst((v) => !v)}
                className="cursor-pointer rounded-md px-2 py-1 text-sm font-medium text-[#44546F] transition hover:bg-[#F1F2F4]"
              >
                {newestFirst ? "Newest first ↓" : "Oldest first ↑"}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActivityTab(t.id)}
                  className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors ${
                    activityTab === t.id
                      ? "font-semibold text-[#09090B]"
                      : "bg-[#FAFAFA] font-medium text-[#52525B] hover:bg-[#F4F4F5]"
                  }`}
                >
                  {activityTab === t.id && (
                    <motion.span
                      layoutId={`detail-tab-${card.id}`}
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-[#E4E4E7]"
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
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9F2FF] text-[#0C66E4]">
                  <MessageSquare size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <textarea
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Add a comment…"
                    rows={2}
                    className={`${boxClass} resize-y [field-sizing:content] min-h-[72px]`}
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
                          <button
                            type="submit"
                            disabled={saving}
                            className="cursor-pointer rounded-lg bg-[#0C66E4] px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0055CC] disabled:opacity-50"
                          >
                            {saving ? "Posting…" : "Comment"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCommentBody("")}
                            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold text-[#44546F] transition hover:bg-[#F1F2F4]"
                          >
                            Cancel
                          </button>
                          <span className="ml-auto text-xs text-[#626F86]">Ctrl + Enter to post</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <p className="mt-1.5 text-xs text-[#626F86]">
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
                <div className="flex flex-col items-center py-8 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F1F2F4] text-[#8590A2]">
                    <MessageSquare size={20} />
                  </span>
                  <p className="mt-2 text-sm text-[#626F86]">{emptyText}</p>
                </div>
              ) : (
                <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-px before:bg-[#DCDFE4]">
                  {shownItems.map((item, i) => (
                    <motion.li
                      key={`${activityTab}-${item.id}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 10) * 0.025 }}
                      className="relative flex gap-3"
                    >
                      {item.kind === "comment" ? (
                        <>
                          <Avatar name={item.authorName} size={36} className="relative ring-4 ring-white" />
                          <div className="min-w-0 flex-1">
                            {renderComment(item.comment, false)}
                            {renderThread(item.comment)}
                          </div>
                        </>
                      ) : item.kind === "worklog" ? (
                        <>
                          <TimelineDot color="#1F845A" soft="#DCFFF1">
                            <Timer size={16} />
                          </TimelineDot>
                          <div className="min-w-0 flex-1 pt-1.5 text-sm">
                            <p className="text-[#44546F]">
                              <span className="font-semibold text-[#172B4D]">{item.authorName}</span> logged{" "}
                              <span className="rounded bg-[#DCFFF1] px-1.5 py-0.5 font-semibold text-[#216E4E]">
                                {formatMinutes(item.minutes)}
                              </span>{" "}
                              for {item.workDate}
                            </p>
                            {item.note && <p className="mt-1 text-[#172B4D]">{item.note}</p>}
                            <p className="mt-0.5 text-xs text-[#626F86]">{formatTime(item.timestamp)}</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <TimelineDot color="#626F86" soft="#F1F2F4">
                            <History size={15} />
                          </TimelineDot>
                          <div className="min-w-0 flex-1 pt-1.5 text-sm">
                            <p className="text-[#44546F]">
                              <span className="font-semibold text-[#172B4D]">{item.actorName}</span>{" "}
                              {item.details}
                            </p>
                            <p className="mt-0.5 text-xs text-[#626F86]">{formatTime(item.timestamp)}</p>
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
                className="pointer-events-none absolute top-1/2 left-3 h-2.5 w-2.5 -translate-y-1/2 rounded-full"
                style={{ background: statusTheme.color }}
              />
              <select
                value={list}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={saving || isLockedForClient}
                aria-label="Status"
                className="w-full cursor-pointer appearance-none rounded-lg border-2 py-2 pr-8 pl-8 text-[13px] font-semibold outline-none transition focus:border-[#388BFF] disabled:cursor-not-allowed disabled:opacity-60"
                style={{
                  background: statusTheme.soft,
                  color: statusTheme.text,
                  borderColor: statusTheme.soft,
                }}
              >
                {lists.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <span
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs"
                style={{ color: statusTheme.text }}
              >
                ▼
              </span>
            </div>
            {doneList && !isDone && !isLockedForClient && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={saving}
                onClick={() => handleStatusChange(doneList)}
                title="Move to Done"
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#DCDFE4] px-3 text-sm font-semibold text-[#216E4E] transition hover:border-[#22A06B] hover:bg-[#DCFFF1] disabled:opacity-50"
              >
                <CheckCircle2 size={17} /> Done
              </motion.button>
            )}
          </div>

          {/* Details card */}
          <div className="rounded-xl border border-[#DCDFE4] bg-white">
            <p className="border-b border-[#E4E4E7] px-4 py-3 text-sm font-semibold text-[#09090B]">Details</p>
            <div className="space-y-1 p-2">
              <DetailRow label="Assignee">
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2">
                    {assignee ? (
                      <Avatar name={assignee.name} size={24} />
                    ) : (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-dashed border-[#B3B9C4] text-[#8590A2]">
                        <UserIcon size={12} />
                      </span>
                    )}
                  </span>
                  <select
                    value={assigneeId}
                    disabled={isLockedForClient}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className={`${fieldClass} cursor-pointer pl-10 font-medium`}
                  >
                    <option value="">Unassigned</option>
                    {assignableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role === "admin" ? "Team" : "Client"})
                      </option>
                    ))}
                  </select>
                </div>
                {!isLockedForClient && assignableUsers.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1 px-2.5">
                    {assignableUsers.slice(0, 5).map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setAssigneeId(u.id)}
                        title={`Assign to ${u.name}`}
                        className={`cursor-pointer rounded-full transition hover:-translate-y-0.5 ${
                          assigneeId === u.id ? "ring-2 ring-[#388BFF] ring-offset-1" : ""
                        }`}
                      >
                        <Avatar name={u.name} size={22} />
                      </button>
                    ))}
                  </div>
                )}
              </DetailRow>

              <DetailRow label="Reporter">
                <div className="flex items-center gap-2 px-2.5 py-1.5">
                  <Avatar name={card.createdBy || "?"} size={24} />
                  <span className="truncate text-sm font-medium text-[#172B4D]">{card.createdBy}</span>
                </div>
              </DetailRow>

              <DetailRow label="Priority">
                <div className="grid grid-cols-4 gap-1 px-1">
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
                        className="flex cursor-pointer flex-col items-center gap-0.5 rounded-md border-2 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60"
                        style={
                          active
                            ? { borderColor: meta.color, background: meta.soft, color: meta.color }
                            : { borderColor: "transparent", color: "#626F86" }
                        }
                      >
                        <meta.Icon size={16} strokeWidth={2.75} style={{ color: meta.color }} />
                        {p}
                      </button>
                    );
                  })}
                </div>
              </DetailRow>

              <DetailRow label="Due date">
                <div className="relative">
                  <CalendarDays
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#626F86]"
                  />
                  <input
                    type="date"
                    value={dueDate}
                    disabled={isLockedForClient}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`${fieldClass} pl-9`}
                  />
                </div>
              </DetailRow>

              <DetailRow label="Milestone">
                <div className="relative">
                  <Flag
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#626F86]"
                  />
                  <input
                    type="text"
                    value={dueLabel}
                    disabled={isLockedForClient}
                    onChange={(e) => setDueLabel(e.target.value)}
                    placeholder="None"
                    maxLength={40}
                    className={`${fieldClass} pl-9`}
                  />
                </div>
                {!isLockedForClient && (
                  <div className="mt-1 flex flex-wrap gap-1 px-2.5">
                    {["Milestone", "Review", "UAT", "Launch"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDueLabel(preset)}
                        className={`cursor-pointer rounded-full border px-2 py-0.5 text-xs font-medium transition ${
                          dueLabel === preset
                            ? "border-[#0C66E4] bg-[#E9F2FF] text-[#0055CC]"
                            : "border-[#DCDFE4] text-[#44546F] hover:border-[#B3B9C4] hover:bg-[#F7F8F9]"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                )}
              </DetailRow>

              {userRole === "admin" && (
                <label className="mx-1 mt-2 flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-[#F7F8F9] px-3 py-2.5">
                  <span>
                    <span className="block text-sm font-semibold text-[#172B4D]">Client can edit</span>
                    <span className="block text-xs text-[#626F86]">Off locks this issue for the client</span>
                  </span>
                  <span className="relative inline-flex">
                    <input
                      type="checkbox"
                      checked={clientEditable}
                      onChange={(e) => setClientEditable(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="h-6 w-10 rounded-full bg-[#B3B9C4] transition peer-checked:bg-[#22A06B] peer-focus-visible:ring-2 peer-focus-visible:ring-[#388BFF]" />
                    <span className="absolute top-1 left-1 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
                  </span>
                </label>
              )}
            </div>

            {!isLockedForClient && (
              <div className="border-t border-[#DCDFE4] p-3">
                <button
                  type="submit"
                  disabled={saving || !isDirty || !title.trim()}
                  className="w-full cursor-pointer rounded-lg bg-[#0C66E4] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0055CC] disabled:cursor-not-allowed disabled:bg-[#F1F2F4] disabled:text-[#8590A2] disabled:shadow-none"
                >
                  {saving ? "Saving…" : isDirty ? "Save changes" : "All changes saved"}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1 px-1 text-xs text-[#626F86]">
            <p>Created {formatTime(card.createdAt)}</p>
            <p>Updated {formatTime(card.updatedAt)}</p>
          </div>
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
      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition disabled:opacity-50 ${
        active
          ? "bg-[#DCFFF1] text-[#1F845A]"
          : danger
          ? "text-[#44546F] hover:bg-[#FFECEB] hover:text-[#C9372C]"
          : "text-[#44546F] hover:bg-[#F1F2F4] hover:text-[#172B4D]"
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
    <h3 className={`flex items-center gap-2 text-sm font-semibold text-[#09090B] ${className}`}>
      <span className="text-[#71717A]">{icon}</span>
      {children}
    </h3>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[92px_minmax(0,1fr)] items-start gap-2 rounded-lg px-2 py-1">
      <span className="pt-2 text-xs font-medium text-[#71717A]">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function MiniField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-[#44546F]">{label}</span>
      {children}
    </label>
  );
}

function RoleTag({ role }: { role: string }) {
  const team = role === "admin";
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
        team ? "bg-[#E9F2FF] text-[#0055CC]" : "bg-[#F3F0FF] text-[#5E4DB2]"
      }`}
    >
      {team ? "Team" : "Client"}
    </span>
  );
}

function TimelineDot({ children, color, soft }: { children: ReactNode; color: string; soft: string }) {
  return (
    <span
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-4 ring-white"
      style={{ background: soft, color }}
    >
      {children}
    </span>
  );
}

export function CardDetailModal(props: CardDetailProps) {
  const lenis = useLenis();
  const { onClose } = props;

  useEffect(() => {
    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      lenis?.start();
    };
  }, [lenis]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
