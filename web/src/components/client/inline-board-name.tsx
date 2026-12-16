"use client";

import { useState, type KeyboardEvent } from "react";

const MAX_LEN = 60;

/**
 * A board name that turns into a text field when clicked (if `canEdit`).
 * Enter or leaving the field saves; Escape cancels. `onRename` returns false to keep the field open.
 */
export function InlineBoardName({
  name,
  canEdit,
  onRename,
  className = "",
  wrap = false,
}: {
  name: string;
  /** Show the whole name on several lines instead of cutting it off with "…". */
  wrap?: boolean;
  canEdit: boolean;
  onRename: (next: string) => Promise<boolean>;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!canEdit) return <span className={`${wrap ? "break-words" : ""} ${className}`}>{name}</span>;

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft(name)}
        title="Click to rename board"
        className={`inline-flex max-w-full cursor-text text-left ${className}`}
      >
        <span className={wrap ? "break-words" : "truncate"}>{name}</span>
      </button>
    );
  }

  const commit = async () => {
    if (busy) return;
    const next = draft.replace(/\s+/g, " ").trim();
    if (!next || next === name) {
      setDraft(null);
      return;
    }
    setBusy(true);
    const ok = await onRename(next);
    setBusy(false);
    if (ok) setDraft(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void commit();
    } else if (e.key === "Escape") {
      // Keep Escape from also closing whatever page-level handler listens for it.
      e.preventDefault();
      e.stopPropagation();
      setDraft(null);
    }
  };

  return (
    <input
      autoFocus
      value={draft}
      maxLength={MAX_LEN}
      disabled={busy}
      aria-label="Board name"
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => void commit()}
      onFocus={(e) => e.currentTarget.select()}
      size={Math.max(8, Math.min(MAX_LEN, draft.length + 1))}
      className={`rounded border border-[#2563EB] bg-white px-1 -mx-1 text-[#09090B] outline-none ring-2 ring-[#2563EB]/20 disabled:opacity-60 ${className}`}
    />
  );
}
