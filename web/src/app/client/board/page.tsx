"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";

const DEFAULT_LISTS = ["To do", "In progress", "In review", "Done"] as const;

interface CardComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "admin" | "client";
  body: string;
  createdAt: string;
}

interface CardHistory {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: "admin" | "client";
  action: string;
  details: string;
  timestamp: string;
}

interface BoardCard {
  id: string;
  list: string;
  position: number;
  title: string;
  description: string;
  dueDate: string | null;
  archived: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  comments: CardComment[];
  history: CardHistory[];
}

interface BoardResponse {
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin" | "client";
    boardId: string | null;
  };
  availableBoards: { boardId: string; clientName: string }[];
  board: {
    boardId: string;
    clientName: string;
    updatedAt: string;
    lists: string[];
    cards: BoardCard[];
  };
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
  const [showArchived, setShowArchived] = useState(false);
  const [mobileList, setMobileList] = useState<string>("To do");
  const [addingInList, setAddingInList] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editList, setEditList] = useState("To do");
  const [editDueDate, setEditDueDate] = useState("");

  const loadBoard = useCallback(
    async (boardId?: string) => {
      const query = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
      const res = await fetch(`/api/board${query}`, { credentials: "same-origin" });
      if (res.status === 401) {
        router.replace("/client");
        return;
      }
      if (!res.ok) {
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
    loadBoard();
  }, [loadBoard]);

  // Re-check session on tab focus and every 5 minutes so an idle tab auto-logs out after 12h.
  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/login", { credentials: "same-origin" });
        const json = (await res.json()) as { authenticated?: boolean };
        if (!json.authenticated) {
          router.replace("/client");
        }
      } catch {
        // ignore transient network errors
      }
    };

    const interval = setInterval(checkSession, 5 * 60 * 1000);
    window.addEventListener("focus", checkSession);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkSession);
    };
  }, [router]);

  const selectedCard =
    data?.board.cards.find((c) => c.id === selectedCardId) || null;

  useEffect(() => {
    if (selectedCard) {
      setEditTitle(selectedCard.title);
      setEditDesc(selectedCard.description || "");
      setEditList(selectedCard.list);
      setEditDueDate(selectedCard.dueDate || "");
    }
  }, [selectedCard]);

  async function mutateCard(payload: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        router.replace("/client");
        return false;
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        alert(err.error || "Action failed");
        return false;
      }
      await loadBoard(data?.board.boardId);
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCard(e: FormEvent, listName: string) {
    e.preventDefault();
    if (!newTitle.trim() || !data) return;
    const ok = await mutateCard({
      action: "create",
      boardId: data.board.boardId,
      list: listName,
      title: newTitle.trim(),
      description: newDesc.trim(),
    });
    if (ok) {
      setNewTitle("");
      setNewDesc("");
      setAddingInList(null);
    }
  }

  async function handleCommentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!commentBody.trim() || !selectedCard || !data) return;
    const ok = await mutateCard({
      action: "comment",
      boardId: data.board.boardId,
      cardId: selectedCard.id,
      body: commentBody.trim(),
    });
    if (ok) setCommentBody("");
  }

  async function handleAdminUpdate(e: FormEvent) {
    e.preventDefault();
    if (!selectedCard || !data) return;
    await mutateCard({
      action: "update",
      boardId: data.board.boardId,
      cardId: selectedCard.id,
      title: editTitle.trim(),
      description: editDesc.trim(),
      list: editList,
      dueDate: editDueDate || null,
    });
  }

  async function handleArchiveToggle() {
    if (!selectedCard || !data) return;
    await mutateCard({
      action: "archive",
      boardId: data.board.boardId,
      cardId: selectedCard.id,
      archived: !selectedCard.archived,
    });
  }

  async function handleLogout() {
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    router.push("/client");
  }

  if (loading) {
    return (
      <section className="shell py-16 text-center text-sm text-graphite">
        Loading your project board...
      </section>
    );
  }

  if (!data) {
    return (
      <section className="shell py-16 text-center text-sm text-graphite">
        Unable to load board. Please refresh or sign in again.
      </section>
    );
  }

  const { user, board, availableBoards } = data;
  const isAdmin = user.role === "admin";
  const lists = board.lists?.length ? board.lists : [...DEFAULT_LISTS];

  return (
    <section className="shell py-8 md:py-10">
      {/* Board Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hair pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="t-eyebrow text-mute">Client Board</span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase ${
                isAdmin
                  ? "bg-amber-100 text-amber-800"
                  : "bg-accent-wash text-accent-ink"
              }`}
            >
              {isAdmin ? "Team Admin" : "Client"}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-ink">
            {board.clientName}
          </h1>
          <p className="mt-0.5 font-mono text-xs text-mute">
            Signed in as {user.name} · Updated {formatTime(board.updatedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && availableBoards.length > 0 && (
            <select
              aria-label="Switch client board"
              value={board.boardId}
              onChange={(e) => loadBoard(e.target.value)}
              className="rounded-full border border-hair bg-stone px-3.5 py-2 text-xs font-medium text-ink outline-none focus:border-accent"
            >
              {availableBoards.map((b) => (
                <option key={b.boardId} value={b.boardId}>
                  {b.clientName}
                </option>
              ))}
            </select>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-graphite">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-accent"
            />
            Show archived
          </label>

          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-full border border-hair bg-paper px-4 py-2 text-xs font-medium text-ink transition hover:bg-stone"
          >
            Log out
          </button>
        </div>
      </div>

      {/* Mobile Column Switcher */}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 md:hidden">
        {lists.map((list) => (
          <button
            key={list}
            type="button"
            onClick={() => setMobileList(list)}
            className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              mobileList === list
                ? "bg-ink text-paper"
                : "border border-hair bg-stone text-graphite"
            }`}
          >
            {list}
          </button>
        ))}
      </div>

      {/* 4-Column Kanban Grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-4 md:items-start">
        {lists.map((listName) => {
          const cards = board.cards.filter(
            (c) => c.list === listName && (showArchived || !c.archived)
          );
          const canAddHere = isAdmin || listName === "To do";
          const isMobileVisible = mobileList === listName;

          return (
            <div
              key={listName}
              className={`rounded-2xl border border-hair bg-stone/70 p-3.5 ${
                isMobileVisible ? "block" : "hidden md:block"
              }`}
            >
              <div className="flex items-center justify-between border-b border-hair pb-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-medium text-ink">{listName}</h2>
                  <span className="rounded-full bg-paper px-2 py-0.5 font-mono text-[11px] text-mute">
                    {cards.length}
                  </span>
                </div>
                {canAddHere && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingInList(addingInList === listName ? null : listName);
                      setNewTitle("");
                      setNewDesc("");
                    }}
                    className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium text-accent-ink transition hover:bg-accent-wash"
                  >
                    + Add
                  </button>
                )}
              </div>

              {addingInList === listName && (
                <form
                  onSubmit={(e) => handleCreateCard(e, listName)}
                  className="mt-3 space-y-2 rounded-xl border border-hair bg-paper p-3"
                >
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Request or task title..."
                    required
                    className="w-full rounded-lg border border-hair bg-stone/50 px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent"
                  />
                  <textarea
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Optional details..."
                    rows={2}
                    className="w-full rounded-lg border border-hair bg-stone/50 px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="cursor-pointer rounded-full bg-ink px-3.5 py-1.5 text-xs font-medium text-paper hover:bg-ink-hover disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Add card"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingInList(null)}
                      className="cursor-pointer rounded-full px-3 py-1.5 text-xs text-graphite hover:bg-stone"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-3 space-y-2.5">
                {cards.length === 0 ? (
                  <p className="py-6 text-center text-xs text-mute">No cards in {listName}</p>
                ) : (
                  cards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedCardId(card.id)}
                      className={`w-full cursor-pointer rounded-xl border border-hair bg-paper p-3.5 text-left transition hover:border-accent ${
                        card.archived ? "border-dashed opacity-65" : ""
                      }`}
                    >
                      <p className="text-sm font-medium leading-snug text-ink">{card.title}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-mute">
                        {card.dueDate && (
                          <span className="rounded-md bg-stone px-2 py-0.5 text-graphite">
                            Due {card.dueDate}
                          </span>
                        )}
                        <span className="rounded-md bg-stone px-2 py-0.5 text-graphite">
                          💬 {(card.comments || []).length}
                        </span>
                        {card.archived && (
                          <span className="rounded-md bg-red-50 px-2 py-0.5 text-red-700">
                            Archived
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Card Detail Modal */}
      {selectedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCardId(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-hair bg-paper p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-stone px-2.5 py-1 font-mono text-[11px] text-graphite">
                  {selectedCard.list}
                  {selectedCard.archived ? " · Archived" : ""}
                </span>
                <h2 className="mt-2 text-xl font-medium text-ink">{selectedCard.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCardId(null)}
                className="cursor-pointer rounded-full px-2.5 py-1 text-sm text-graphite hover:bg-stone"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-graphite">
              {selectedCard.description || "No description provided."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px] text-mute">
              <span className="rounded-md bg-stone px-2 py-0.5">
                Created by {selectedCard.createdBy}
              </span>
              {selectedCard.dueDate && (
                <span className="rounded-md bg-stone px-2 py-0.5">
                  Due {selectedCard.dueDate}
                </span>
              )}
            </div>

            {isAdmin && (
              <div className="mt-6 border-t border-hair pt-5">
                <h3 className="t-eyebrow text-mute">Team Admin Controls</h3>
                <form onSubmit={handleAdminUpdate} className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-graphite">Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                      className="w-full rounded-xl border border-hair bg-stone/50 px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-graphite">
                      Description
                    </label>
                    <textarea
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      rows={3}
                      className="w-full rounded-xl border border-hair bg-stone/50 px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-graphite">List</label>
                      <select
                        value={editList}
                        onChange={(e) => setEditList(e.target.value)}
                        className="w-full rounded-xl border border-hair bg-stone/50 px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                      >
                        {lists.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-graphite">
                        Due date
                      </label>
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="w-full rounded-xl border border-hair bg-stone/50 px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="cursor-pointer rounded-full bg-ink px-4 py-2 text-xs font-medium text-paper hover:bg-ink-hover disabled:opacity-50"
                    >
                      Save changes
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleArchiveToggle}
                      className="cursor-pointer rounded-full border border-hair bg-paper px-4 py-2 text-xs font-medium text-ink hover:bg-stone disabled:opacity-50"
                    >
                      {selectedCard.archived ? "Restore from archive" : "Archive card"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Immutable Comments (Oldest First) */}
            <div className="mt-6 border-t border-hair pt-5">
              <h3 className="t-eyebrow text-mute">
                Comments ({(selectedCard.comments || []).length})
              </h3>
              <div className="mt-3 space-y-2.5">
                {(selectedCard.comments || []).length === 0 ? (
                  <p className="text-xs text-mute">No comments yet. Start the discussion below.</p>
                ) : (
                  selectedCard.comments.map((c) => (
                    <div key={c.id} className="rounded-xl border border-hair bg-stone/50 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-graphite">
                        <span>
                          <strong className="text-ink">{c.authorName}</strong> ·{" "}
                          {c.authorRole === "admin" ? "Team" : "Client"}
                        </span>
                        <span className="font-mono text-[11px] text-mute">
                          {formatTime(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{c.body}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleCommentSubmit} className="mt-3 space-y-2">
                <textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a comment... (cannot be deleted once posted)"
                  rows={2}
                  required
                  className="w-full rounded-xl border border-hair bg-stone/50 px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-full bg-ink px-4 py-2 text-xs font-medium text-paper hover:bg-ink-hover disabled:opacity-50"
                >
                  {saving ? "Posting..." : "Add comment"}
                </button>
              </form>
            </div>

            {/* History Timeline */}
            <div className="mt-6 border-t border-hair pt-5">
              <h3 className="t-eyebrow text-mute">Activity History</h3>
              <div className="mt-3 divide-y divide-hair">
                {(selectedCard.history || []).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs text-graphite"
                  >
                    <span>
                      <strong className="text-ink">{h.actorName}</strong>: {h.details}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-mute">
                      {formatTime(h.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
