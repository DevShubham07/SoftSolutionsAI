"use client";

import { useLenis } from "lenis/react";
import { FormEvent, useEffect, useRef, useState } from "react";
import type {
  AssignableUser,
  BoardCard,
} from "@/lib/client-storage";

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
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || "");
  const [list, setList] = useState(card.list);
  const [dueDate, setDueDate] = useState(card.dueDate || "");
  const [dueLabel, setDueLabel] = useState(card.dueLabel || "");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High" | "Urgent">(
    card.priority || "Medium"
  );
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
  const [workHours, setWorkHours] = useState("0");
  const [workMins, setWorkMins] = useState("30");
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [workNote, setWorkNote] = useState("");

  const comments = card.comments || [];
  const history = card.history || [];
  const worklogs = card.worklogs || [];
  const totalWorkMinutes = worklogs.reduce((acc, w) => acc + (w.timeSpentMinutes || 0), 0);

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

  type UnifiedItem =
    | { kind: "comment"; id: string; timestamp: string; authorName: string; authorRole: string; body: string }
    | { kind: "history"; id: string; timestamp: string; actorName: string; actorRole: string; details: string }
    | { kind: "worklog"; id: string; timestamp: string; authorName: string; minutes: number; workDate: string; note: string };

  const unifiedItems: UnifiedItem[] = [
    ...comments.map((c) => ({
      kind: "comment" as const,
      id: c.id,
      timestamp: c.createdAt,
      authorName: c.authorName,
      authorRole: c.authorRole,
      body: c.body,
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

  const sortedComments = newestFirst ? [...comments].reverse() : comments;
  const sortedHistory = newestFirst ? [...history].reverse() : history;
  const sortedWorklogs = newestFirst ? [...worklogs].reverse() : worklogs;

  return (
    <div>
      {/* Top breadcrumb & optional close */}
      <div className="flex items-start justify-between gap-4 border-b border-hair pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-mute">
            <span>Projects</span>
            <span>/</span>
            <span className="font-medium text-graphite">{clientName}</span>
            <span>/</span>
            <span className="rounded bg-stone px-1.5 py-0.5 font-mono text-[11px] text-ink">
              {ticketKey || card.id.slice(0, 10)}
            </span>
            {card.archived && (
              <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                Archived
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copyShareLink()}
            className="cursor-pointer rounded-full border border-hair bg-stone/50 px-3 py-1 text-xs font-medium text-ink hover:bg-stone"
          >
            {copiedKey === "task" ? "Link copied ✓" : "Share"}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border border-hair px-3 py-1 text-xs font-medium text-graphite hover:bg-stone"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* 2-Column Jira-Style Layout */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* LEFT PANE: Title, Description, Activity Tabs */}
        <div className="space-y-5 lg:col-span-2">
          {isLockedForClient && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              🔒 This task is locked by the team. You can view details and add comments, but editing or changing status is disabled.
            </div>
          )}
          <div>
            <input
              type="text"
              value={title}
              disabled={isLockedForClient}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-transparent bg-transparent px-2 py-1 text-xl font-medium text-ink outline-none transition hover:border-hair focus:border-accent focus:bg-stone/40 disabled:cursor-not-allowed disabled:opacity-75"
            />
            <div className="mt-2">
              <label className="mb-1 block px-2 text-xs font-medium text-mute">Description</label>
              <textarea
                value={description}
                disabled={isLockedForClient}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Add a description..."
                className="w-full rounded-xl border border-hair bg-stone/40 px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:bg-paper disabled:cursor-not-allowed disabled:opacity-75"
              />
            </div>
          </div>

          {/* Activity Section */}
          <div className="border-t border-hair pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-mute">Show:</span>
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "comments", label: `${comments.length} Comments` },
                    { id: "history", label: "History" },
                    { id: "worklog", label: `Work log (${formatMinutes(totalWorkMinutes)})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActivityTab(t.id)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      activityTab === t.id
                        ? "bg-ink text-paper"
                        : "bg-stone/70 text-graphite hover:bg-stone"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setNewestFirst((v) => !v)}
                className="cursor-pointer text-[11px] font-medium text-graphite hover:text-ink"
              >
                {newestFirst ? "Newest first ↓" : "Oldest first ↑"}
              </button>
            </div>

            {(activityTab === "all" || activityTab === "comments") && (
              <form onSubmit={handleCommentSubmit} className="mt-3 space-y-2">
                <textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Add a comment... (comments stay permanently for project history)"
                  rows={2}
                  className="w-full rounded-xl border border-hair bg-stone/40 px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:bg-paper"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !commentBody.trim()}
                    className="cursor-pointer rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-paper hover:bg-ink-hover disabled:opacity-50"
                  >
                    {saving ? "Posting..." : "Comment"}
                  </button>
                </div>
              </form>
            )}

            {activityTab === "worklog" && (
              <form
                onSubmit={handleWorklogSubmit}
                className="mt-3 space-y-2.5 rounded-2xl border border-hair bg-stone/40 p-3"
              >
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-graphite">
                      Hours
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={workHours}
                      onChange={(e) => setWorkHours(e.target.value)}
                      className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-graphite">
                      Minutes
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={workMins}
                      onChange={(e) => setWorkMins(e.target.value)}
                      className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-graphite">
                      Date
                    </label>
                    <input
                      type="date"
                      value={workDate}
                      onChange={(e) => setWorkDate(e.target.value)}
                      className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={workNote}
                  onChange={(e) => setWorkNote(e.target.value)}
                  placeholder="What did you work on?"
                  className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || (Number(workHours) || 0) * 60 + (Number(workMins) || 0) <= 0}
                    className="cursor-pointer rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-paper hover:bg-ink-hover disabled:opacity-50"
                  >
                    Log work
                  </button>
                </div>
              </form>
            )}

            <div data-lenis-prevent className="mt-4 max-h-72 space-y-2.5 overflow-y-auto overscroll-contain pr-1">
              {activityTab === "all" && (
                unifiedItems.length === 0 ? (
                  <p className="text-xs text-mute">No activity yet.</p>
                ) : (
                  unifiedItems.map((item) => {
                    if (item.kind === "comment") {
                      const isHighlighted = highlightCommentId === item.id;
                      return (
                        <div
                          key={item.id}
                          ref={(el) => {
                            commentRefs.current[item.id] = el;
                          }}
                          className={`rounded-xl border p-3 transition ${
                            isHighlighted
                              ? "border-[#0052CC] bg-[#E9F2FF]/60 ring-2 ring-[#4C9AFF]"
                              : "border-hair bg-stone/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-ink">
                              {item.authorName}{" "}
                              <span className="ml-1 rounded-full bg-paper px-2 py-0.5 text-[10px] font-medium text-graphite">
                                {item.authorRole === "admin" ? "Team" : "Client"}
                              </span>
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void copyShareLink(item.id)}
                                className="cursor-pointer text-[11px] font-medium text-[#0052CC] hover:underline"
                              >
                                {copiedKey === item.id ? "Copied ✓" : "Share"}
                              </button>
                              <span className="text-mute">{formatTime(item.timestamp)}</span>
                            </div>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{item.body}</p>
                        </div>
                      );
                    }
                    if (item.kind === "worklog") {
                      return (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-ink">{item.authorName}</span>{" "}
                            <span className="font-medium text-emerald-800">
                              logged {formatMinutes(item.minutes)}
                            </span>{" "}
                            <span className="text-mute">({item.workDate})</span>
                            {item.note && <p className="mt-0.5 text-graphite">{item.note}</p>}
                          </div>
                          <span className="shrink-0 text-mute">{formatTime(item.timestamp)}</span>
                        </div>
                      );
                    }
                    return (
                      <div key={item.id} className="flex items-baseline justify-between gap-2 px-1 text-xs">
                        <span className="text-graphite">
                          <strong className="font-medium text-ink">{item.actorName}</strong>{" "}
                          {item.details}
                        </span>
                        <span className="shrink-0 text-mute">{formatTime(item.timestamp)}</span>
                      </div>
                    );
                  })
                )
              )}

              {activityTab === "comments" && (
                sortedComments.length === 0 ? (
                  <p className="text-xs text-mute">No comments yet.</p>
                ) : (
                  sortedComments.map((c) => {
                    const isHighlighted = highlightCommentId === c.id;
                    return (
                      <div
                        key={c.id}
                        ref={(el) => {
                          commentRefs.current[c.id] = el;
                        }}
                        className={`rounded-xl border p-3 transition ${
                          isHighlighted
                            ? "border-[#0052CC] bg-[#E9F2FF]/60 ring-2 ring-[#4C9AFF]"
                            : "border-hair bg-stone/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-ink">
                            {c.authorName}{" "}
                            <span className="ml-1 rounded-full bg-paper px-2 py-0.5 text-[10px] font-medium text-graphite">
                              {c.authorRole === "admin" ? "Team" : "Client"}
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void copyShareLink(c.id)}
                              className="cursor-pointer text-[11px] font-medium text-[#0052CC] hover:underline"
                            >
                              {copiedKey === c.id ? "Copied ✓" : "Share"}
                            </button>
                            <span className="text-mute">{formatTime(c.createdAt)}</span>
                          </div>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{c.body}</p>
                      </div>
                    );
                  })
                )
              )}

              {activityTab === "history" && (
                sortedHistory.length === 0 ? (
                  <p className="text-xs text-mute">No history recorded yet.</p>
                ) : (
                  sortedHistory.map((h) => (
                    <div key={h.id} className="flex items-baseline justify-between gap-2 border-b border-hair/60 pb-1.5 text-xs">
                      <span className="text-graphite">
                        <strong className="font-medium text-ink">{h.actorName}</strong> {h.details}
                      </span>
                      <span className="shrink-0 text-mute">{formatTime(h.timestamp)}</span>
                    </div>
                  ))
                )
              )}

              {activityTab === "worklog" && (
                sortedWorklogs.length === 0 ? (
                  <p className="text-xs text-mute">No work logged yet.</p>
                ) : (
                  sortedWorklogs.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-hair bg-stone/40 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-ink">{w.authorName}</span>{" "}
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">
                          {formatMinutes(w.timeSpentMinutes)}
                        </span>{" "}
                        <span className="text-mute">on {w.workDate}</span>
                        {w.note && <p className="mt-1 text-graphite">{w.note}</p>}
                      </div>
                      <span className="shrink-0 text-mute">{formatTime(w.createdAt)}</span>
                    </div>
                  ))
                )
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Status & Details */}
        <form onSubmit={handleSaveDetails} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-mute">Status</label>
            <select
              value={list}
              onChange={(e) => handleStatusChange(e.target.value)}
              disabled={saving || isLockedForClient}
              className="w-full cursor-pointer rounded-xl border border-hair bg-stone/70 px-3 py-2 text-sm font-medium text-ink outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-65"
            >
              {lists.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 rounded-2xl border border-hair bg-stone/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-mute">Details</p>

            <div>
              <label className="mb-1 block text-xs text-graphite">Assignee</label>
              <select
                value={assigneeId}
                disabled={isLockedForClient}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-65"
              >
                <option value="">Unassigned</option>
                {assignableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role === "admin" ? "Team" : "Client"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-graphite">Reporter</label>
              <p className="rounded-lg border border-hair/60 bg-paper/60 px-2.5 py-1.5 text-xs text-ink">
                {card.createdBy}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs text-graphite">Priority</label>
              <select
                value={priority}
                disabled={isLockedForClient}
                onChange={(e) =>
                  setPriority(e.target.value as "Low" | "Medium" | "High" | "Urgent")
                }
                className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-65"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-graphite">Due Date</label>
              <input
                type="date"
                value={dueDate}
                disabled={isLockedForClient}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-65"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-graphite">Due Date Name</label>
              <input
                type="text"
                value={dueLabel}
                disabled={isLockedForClient}
                onChange={(e) => setDueLabel(e.target.value)}
                placeholder="e.g. Milestone, UAT, Launch"
                maxLength={40}
                className="w-full rounded-lg border border-hair bg-paper px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-65"
              />
              {!isLockedForClient && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {["Milestone", "Review", "UAT", "Launch"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDueLabel(preset)}
                      className="cursor-pointer rounded border border-hair bg-paper px-2 py-0.5 text-[10px] text-graphite hover:border-ink"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {userRole === "admin" && (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-hair bg-paper px-2.5 py-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={clientEditable}
                  onChange={(e) => setClientEditable(e.target.checked)}
                />
                <span>Allow client to modify</span>
              </label>
            )}

            {!isLockedForClient && (
              <button
                type="submit"
                disabled={saving}
                className="w-full cursor-pointer rounded-full bg-ink px-4 py-2 text-xs font-medium text-paper hover:bg-ink-hover disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save details"}
              </button>
            )}
          </div>

          <div className="space-y-1 px-1 text-[11px] text-mute">
            <p>Created {formatTime(card.createdAt)}</p>
            <p>Updated {formatTime(card.updatedAt)}</p>
          </div>

          {userRole === "admin" && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                onMutate({
                  action: "archive",
                  boardId,
                  cardId: card.id,
                  archived: !card.archived,
                })
              }
              className="w-full cursor-pointer rounded-full border border-hair px-3 py-1.5 text-xs font-medium text-graphite hover:bg-stone"
            >
              {card.archived ? "Restore from archive" : "Archive card"}
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (!window.confirm("Delete this task permanently?")) return;
                await onMutate({
                  action: "delete",
                  boardId,
                  cardId: card.id,
                });
                onClose?.();
              }}
              className="w-full cursor-pointer rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Delete task
            </button>
          )}
        </form>
      </div>
    </div>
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

  return (
    <div
      data-lenis-prevent
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && props.onClose) props.onClose();
      }}
    >
      <div
        data-lenis-prevent
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-t-3xl border border-hair bg-paper p-5 shadow-2xl sm:rounded-3xl sm:p-7"
      >
        <CardDetailPanel {...props} />
      </div>
    </div>
  );
}
