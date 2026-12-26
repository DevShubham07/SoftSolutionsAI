"use client";

import { History, MessageSquare, Trash2, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Avatar } from "@/components/client/board-ui";
import type { DocHeading } from "./doc-editor";
import { type Me, type Page, type VersionMeta, ago, api, btnPrimary, iconBtn } from "./shared";

/** "On this page": jumps to a heading of the page shown in `.doc-prose`. */
export function OnThisPage({ headings }: { headings: DocHeading[] }) {
  if (headings.length < 2) return null;
  const jump = (index: number) => {
    const el = document.querySelectorAll(".doc-prose :is(h1, h2, h3)")[index];
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <nav aria-label="On this page" className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto" data-lenis-prevent>
      <p className="mb-2 text-[12px] font-semibold text-[#52525B]">On this page</p>
      <ul className="border-l border-[#E4E4E7]">
        {headings.map((h, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => jump(i)}
              className="block w-full cursor-pointer truncate border-l-2 border-transparent py-1 pr-2 text-left text-[13px] text-[#52525B] hover:border-[#2563EB] hover:text-[#1D4ED8]"
              style={{ paddingLeft: 12 + (h.level - 1) * 12 }}
            >
              {h.text || "Untitled section"}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function HistoryPanel({
  versions,
  currentVersion,
  viewing,
  onShow,
  onClose,
}: {
  versions: VersionMeta[];
  currentVersion: number;
  viewing: number | null;
  onShow: (v: VersionMeta) => void;
  onClose: () => void;
}) {
  return (
    <aside
      aria-label="Page history"
      className="fixed top-14 right-0 bottom-0 z-40 flex w-[min(20rem,100vw)] flex-col border-l border-[#E4E4E7] bg-white shadow-xl"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E4E4E7] px-4">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">
          <History size={15} className="text-[#71717A]" /> Page history
        </h2>
        <button type="button" onClick={onClose} aria-label="Close history" className={iconBtn}>
          <X size={16} />
        </button>
      </div>
      <ol className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-2" data-lenis-prevent>
        {versions.map((v) => {
          const isCurrent = v.version === currentVersion;
          const active = viewing === null ? isCurrent : viewing === v.version;
          return (
            <li key={v.version}>
              <button
                type="button"
                onClick={() => onShow(v)}
                aria-current={active || undefined}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left ${
                  active ? "bg-[#EFF6FF]" : "hover:bg-[#F4F4F5]"
                }`}
              >
                <Avatar name={v.editedBy.name} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-[#09090B]">
                    {isCurrent ? "Current version" : `Version ${v.version}`}
                    {v.restoredFrom ? ` (restored from ${v.restoredFrom})` : ""}
                  </span>
                  <span className="block truncate text-[12px] text-[#71717A]">
                    {v.editedBy.name} · {ago(v.editedAt)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

export function CommentsPanel({
  page,
  me,
  onChange,
  flash,
}: {
  page: Page;
  me: Me | null;
  onChange: () => void;
  flash: (msg: string) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await api({ method: "POST", body: { action: "addComment", pageId: page.pageId, body: text } });
      setText("");
      onChange();
    } catch (err) {
      flash((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border-t border-[#E4E4E7] pt-6">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#09090B]">
        <MessageSquare size={16} className="text-[#71717A]" /> Comments
        <span className="font-normal text-[#71717A]">· {page.comments.length}</span>
      </h2>
      <ul className="mt-4 space-y-4">
        {page.comments.map((c) => (
          <li key={c.id} className="group/c flex gap-2.5">
            <Avatar name={c.author.name} size={28} />
            <div className="min-w-0 flex-1">
              <p className="text-[12px]">
                <span className="font-semibold text-[#09090B]">{c.author.name}</span>
                <span className="ml-1.5 text-[#71717A]">{ago(c.createdAt)}</span>
              </p>
              <p className="mt-0.5 text-[14px] whitespace-pre-wrap break-words text-[#27272A]">{c.body}</p>
            </div>
            {(me?.role === "admin" || me?.id === c.author.id) && (
              <button
                type="button"
                title="Delete comment"
                aria-label="Delete comment"
                className={`${iconBtn} opacity-0 group-hover/c:opacity-100 focus:opacity-100`}
                onClick={async () => {
                  try {
                    await api({ method: "POST", body: { action: "deleteComment", pageId: page.pageId, commentId: c.id } });
                    onChange();
                  } catch (err) {
                    flash((err as Error).message);
                  }
                }}
              >
                <Trash2 size={12} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="mt-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void submit(e);
          }}
          placeholder="Add a comment…"
          aria-label="Add a comment"
          rows={2}
          className="w-full resize-y rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[16px] text-[#09090B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:bg-white sm:text-[13px]"
        />
        <button type="submit" className={`${btnPrimary} mt-2`} disabled={!text.trim() || busy}>
          {busy ? "Posting…" : "Comment"}
        </button>
      </form>
    </section>
  );
}
