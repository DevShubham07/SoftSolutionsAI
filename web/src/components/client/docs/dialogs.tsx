"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { DOC_TEMPLATES, type DocTemplate } from "./templates";
import { type Board, type Page, type PageSummary, type Space, btn, btnPrimary, iconBtn, input } from "./shared";

export function Modal({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#09090B]/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} data-lenis-prevent className={`relative max-h-[90vh] w-full ${wide ? "max-w-2xl" : "max-w-md"} overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-2xl`}>
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={iconBtn}>
            <X size={16} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export type SpaceFields = { name: string; description: string; boardId: string | null };

/** Makes a space, or changes `space`. */
export function SpaceDialog({
  space,
  boards,
  onClose,
  onSave,
}: {
  space?: Space;
  /** The boards this person is on. */
  boards: Board[];
  onClose: () => void;
  onSave: (fields: SpaceFields) => Promise<void>;
}) {
  const [name, setName] = useState(space?.name ?? "");
  const [description, setDescription] = useState(space?.description ?? "");
  const [boardId, setBoardId] = useState(space?.boardId ?? "");
  const [saving, setSaving] = useState(false);
  const board = boards.find((b) => b.boardId === boardId);
  const label = "mb-1.5 block text-xs font-medium text-[#52525B]";
  return (
    <Modal title={space ? "Edit space" : "New space"} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || saving) return;
          setSaving(true);
          await onSave({ name: name.trim(), description: description.trim(), boardId: boardId || null });
          setSaving(false);
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className={label}>Name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Team SOPs, Client: Uptownie" className={input} />
        </label>
        <label className="block">
          <span className={label}>What goes here (optional)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="Processes everyone on the team follows" className={input} />
        </label>
        <div>
          <label className="block">
            <span className={label}>Who can see it</span>
            <select value={boardId} onChange={(e) => setBoardId(e.target.value)} className={input}>
              <option value="">Everyone on the team</option>
              {boards.length > 0 && (
                <optgroup label="Only people on a board">
                  {boards.map((b) => (
                    <option key={b.boardId} value={b.boardId}>
                      {b.clientName}
                    </option>
                  ))}
                </optgroup>
              )}
              {boardId && !board && <option value={boardId}>Admins only (its board is archived or deleted)</option>}
            </select>
          </label>
          <p className="mt-1.5 text-[12px] text-[#71717A]">
            {board
              ? `Only team members on the ${board.clientName} board, and admins, can see this space and its pages. Clients never see Docs.`
              : boardId
                ? "Pick a board or the whole team to open it up again."
                : space?.boardId
                  ? "Every team member will be able to read all the pages in this space."
                  : "Link it to a board to show it only to the people on that board."}
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btnPrimary} disabled={!name.trim() || saving}>
            {space ? "Save" : "Create space"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function MoveDialog({
  page,
  pages,
  onClose,
  onMove,
}: {
  page: Page;
  pages: PageSummary[];
  onClose: () => void;
  onMove: (parentId: string | null) => void;
}) {
  // Same space only, and never into itself or anything under it.
  const blocked = new Set([page.pageId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of pages) {
      if (p.parentId && blocked.has(p.parentId) && !blocked.has(p.pageId)) {
        blocked.add(p.pageId);
        grew = true;
      }
    }
  }
  const options = pages.filter((p) => p.spaceId === page.spaceId && !blocked.has(p.pageId));
  const [target, setTarget] = useState(page.parentId ?? "");
  return (
    <Modal title={`Move “${page.title}”`} onClose={onClose}>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-[#52525B]">Put it inside</span>
        <select value={target} onChange={(e) => setTarget(e.target.value)} className={input}>
          <option value="">Top of the space</option>
          {options.map((p) => (
            <option key={p.pageId} value={p.pageId}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btn} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={btnPrimary} onClick={() => onMove(target || null)}>
          Move
        </button>
      </div>
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  text,
  confirm,
  typeName,
  onClose,
  onConfirm,
}: {
  title: string;
  text: string;
  confirm: string;
  /** Ask the person to type this before the button works. */
  typeName?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  // A keyboard has no long dash or curly quotes: the plain ones count as the same.
  const plain = (v: string) =>
    v.replace(/[\u2010-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ").trim();
  const locked = typeName !== undefined && plain(typed) !== plain(typeName);
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-[13px] text-[#52525B]">{text}</p>
      {typeName !== undefined && (
        <label className="mt-4 block">
          <span className="mb-1.5 block text-xs font-medium text-[#52525B]">
            Type <b className="text-[#09090B]">{typeName}</b> to confirm
          </span>
          <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className={input} />
        </label>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={btn} onClick={onClose}>
          Cancel
        </button>
        <button type="button" disabled={locked} className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-[#DC2626] px-3.5 text-[13px] font-medium text-white hover:bg-[#B91C1C] disabled:cursor-default disabled:opacity-40" onClick={onConfirm}>
          {confirm}
        </button>
      </div>
    </Modal>
  );
}

/** "Create": where the page goes and what it starts from. */
export function CreateDialog({
  spaces,
  pages,
  spaceId,
  parentId,
  onClose,
  onCreate,
}: {
  spaces: Space[];
  pages: PageSummary[];
  spaceId: string;
  parentId: string | null;
  onClose: () => void;
  onCreate: (spaceId: string, parentId: string | null, template: DocTemplate) => void;
}) {
  const [space, setSpace] = useState(spaceId);
  const [parent, setParent] = useState(parentId ?? "");
  return (
    <Modal title="Create a page" onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#52525B]">Space</span>
          <select
            value={space}
            onChange={(e) => {
              setSpace(e.target.value);
              setParent("");
            }}
            className={input}
          >
            {spaces.map((s) => (
              <option key={s.spaceId} value={s.spaceId}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#52525B]">Inside page</span>
          <select value={parent} onChange={(e) => setParent(e.target.value)} className={input}>
            <option value="">Top of the space</option>
            {pages
              .filter((p) => p.spaceId === space)
              .map((p) => (
                <option key={p.pageId} value={p.pageId}>
                  {p.title || "Untitled"}
                </option>
              ))}
          </select>
        </label>
      </div>
      <p className="mt-5 mb-2 text-xs font-medium text-[#52525B]">Start from</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {DOC_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onCreate(space, parent || null, t)}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#E4E4E7] p-3 text-left transition hover:border-[#18181B] hover:bg-[#FAFAFA]"
          >
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#F4F4F5] text-[#52525B]">
              <t.icon size={18} />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold">{t.name}</span>
              <span className="block text-[12px] text-[#71717A]">{t.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
