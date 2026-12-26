"use client";

import { BookOpen, FileText, Pencil, Plus, Star, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { SpaceBadge, SpaceLock } from "@/components/client/admin-nav";
import { Avatar } from "@/components/client/board-ui";
import {
  type Board,
  type PageSummary,
  STARTER_SPACES,
  type SearchHit,
  type Space,
  ago,
  btn,
  btnPrimary,
} from "./shared";

export function PageIcon({ size = 14 }: { size?: number }) {
  return <FileText size={size} className="shrink-0 text-[#A1A1AA]" />;
}

/** A page as a picture tile: its first uploaded image, or else a small sheet with the start of its text. */
function PageTile({ page, space, onOpen }: { page: PageSummary; space?: Space; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group/tile flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white text-left transition hover:border-[#A1A1AA] hover:shadow-[0_6px_20px_-10px_rgba(9,9,11,0.35)]"
    >
      <span className="relative block h-32 w-full overflow-hidden border-b border-[#E4E4E7] bg-[#F4F4F5]">
        {page.cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked image; next/image can't proxy it
          <img
            src={`/api/docs?asset=${encodeURIComponent(page.cover)}`}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <span className="absolute inset-x-5 top-4 -bottom-2 overflow-hidden rounded-t-md bg-white px-3.5 pt-3 shadow-sm ring-1 ring-[#E4E4E7]">
            <span className="block truncate text-[11px] font-semibold text-[#18181B]">{page.title || "Untitled"}</span>
            <span className="mt-1 line-clamp-5 block text-[10px] leading-[1.5] text-[#71717A]">
              {page.excerpt || "Empty page"}
            </span>
          </span>
        )}
      </span>
      <span className="flex w-full flex-1 flex-col gap-2 px-3.5 py-3">
        <span className="flex items-center gap-2">
          <PageIcon size={15} />
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#09090B]">{page.title || "Untitled"}</span>
          {page.starred && <Star size={13} className="shrink-0 fill-[#F59E0B] text-[#F59E0B]" aria-label="Starred" />}
        </span>
        <span className="flex items-center gap-1.5 text-[12px] text-[#71717A]">
          <Avatar name={page.updatedBy.name} size={18} />
          <span className="truncate">
            {space ? `${space.name} · ` : ""}
            {ago(page.updatedAt)}
          </span>
        </span>
      </span>
    </button>
  );
}

function Tiles({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

const byRecent = (a: PageSummary, b: PageSummary) => b.updatedAt.localeCompare(a.updatedAt);

export function DocsHome({
  spaces,
  boards,
  pages,
  onOpen,
  onOpenSpace,
  onNewSpace,
  onQuickSpace,
}: {
  spaces: Space[];
  boards: Board[];
  pages: PageSummary[];
  onOpen: (id: string) => void;
  onOpenSpace: (id: string) => void;
  onNewSpace: () => void;
  onQuickSpace: (name: string) => void;
}) {
  if (spaces.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white">
          <BookOpen size={20} className="text-[#52525B]" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Create your first space</h1>
        <p className="mt-2 text-[14px] text-[#52525B]">
          A space holds related pages, such as team processes or one client&apos;s documents. Only admins and team members
          can see Docs.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {STARTER_SPACES.map((name) => (
            <button key={name} type="button" className={btn} onClick={() => onQuickSpace(name)}>
              <Plus size={14} /> {name}
            </button>
          ))}
          <button type="button" className={btnPrimary} onClick={onNewSpace}>
            <Plus size={14} /> Other space
          </button>
        </div>
      </div>
    );
  }

  const spaceOf = (p: PageSummary) => spaces.find((s) => s.spaceId === p.spaceId);
  const recent = [...pages].sort(byRecent).slice(0, 8);
  const starred = pages.filter((p) => p.starred).sort(byRecent);
  const tile = (p: PageSummary) => <PageTile key={p.pageId} page={p} space={spaceOf(p)} onOpen={() => onOpen(p.pageId)} />;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <section>
        <h1 className="mb-4 text-[20px] font-semibold tracking-tight">Pick up where the team left off</h1>
        {recent.length ? (
          <Tiles>{recent.map(tile)}</Tiles>
        ) : (
          <p className="text-[14px] text-[#52525B]">No pages yet. Use New page at the top to write the first one.</p>
        )}
      </section>

      {starred.length > 0 && (
        <section>
          <h2 className="mb-4 text-[16px] font-semibold">Starred by you</h2>
          <Tiles>{starred.map(tile)}</Tiles>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-semibold">Spaces</h2>
          <button type="button" className={btn} onClick={onNewSpace}>
            <Plus size={14} /> New space
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {spaces.map((s) => {
            const count = pages.filter((p) => p.spaceId === s.spaceId).length;
            return (
              <button
                key={s.spaceId}
                type="button"
                onClick={() => onOpenSpace(s.spaceId)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E4E4E7] bg-white p-4 text-left transition hover:border-[#A1A1AA]"
              >
                <SpaceBadge space={s} size={40} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[14px] font-semibold">
                    <span className="truncate">{s.name}</span>
                    <SpaceLock space={s} boards={boards} />
                  </span>
                  <span className="block truncate text-[12px] text-[#71717A]">
                    {s.description || `${count} ${count === 1 ? "page" : "pages"}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function SpaceHome({
  space,
  boards,
  pages,
  onOpen,
  onNewPage,
  onEdit,
  onDelete,
}: {
  space: Space;
  boards: Board[];
  pages: PageSummary[];
  onOpen: (id: string) => void;
  onNewPage: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const inSpace = pages.filter((p) => p.spaceId === space.spaceId).sort(byRecent);
  const board = boards.find((b) => b.boardId === space.boardId);
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center gap-4">
        <SpaceBadge space={space} size={52} />
        <div className="mr-auto min-w-0">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{space.name}</h1>
          <p className="mt-0.5 text-[13px] text-[#52525B]">
            {space.description || `Created by ${space.createdBy.name}`} · {inSpace.length}{" "}
            {inSpace.length === 1 ? "page" : "pages"}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[#71717A]">
            <SpaceLock space={space} boards={boards} />
            {!space.boardId
              ? "Everyone on the team can see this space"
              : board
                ? `Only people on the ${board.clientName} board can see this space`
                : "Only admins can see this space: its board is archived or deleted"}
          </p>
        </div>
        {onEdit && (
          <button type="button" className={btn} onClick={onEdit}>
            <Pencil size={14} /> Edit space
          </button>
        )}
        {onDelete && (
          <button type="button" className={`${btn} hover:text-[#B91C1C]`} onClick={onDelete}>
            <Trash2 size={14} /> Delete space
          </button>
        )}
        <button type="button" className={btnPrimary} onClick={onNewPage}>
          <Plus size={14} /> New page
        </button>
      </div>
      <div className="mt-8">
        {inSpace.length ? (
          <Tiles>
            {inSpace.map((p) => (
              <PageTile key={p.pageId} page={p} onOpen={() => onOpen(p.pageId)} />
            ))}
          </Tiles>
        ) : (
          <p className="text-[14px] text-[#52525B]">This space has no pages yet.</p>
        )}
      </div>
    </div>
  );
}

export function SearchResults({
  query,
  results,
  spaces,
  onOpen,
}: {
  query: string;
  results: SearchHit[] | null;
  spaces: Space[];
  onOpen: (id: string) => void;
}) {
  const parts = (text: string) => {
    const re = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
    return text.split(re).map((part, i) =>
      i % 2 ? (
        <mark key={i} className="rounded-sm bg-[#FEF08A] px-0.5 text-inherit">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[22px] font-semibold tracking-tight">Search</h1>
      <p className="mt-1 text-[13px] text-[#71717A]">
        {results === null ? "Searching…" : `${results.length} ${results.length === 1 ? "page matches" : "pages match"} “${query}”`}
      </p>
      <ul className="mt-4 space-y-2">
        {results?.map((r) => (
          <li key={r.pageId}>
            <button
              type="button"
              onClick={() => onOpen(r.pageId)}
              className="w-full cursor-pointer rounded-xl border border-[#E4E4E7] bg-white p-4 text-left transition hover:border-[#A1A1AA]"
            >
              <span className="block text-[14px] font-semibold">{parts(r.title)}</span>
              <span className="mt-0.5 block text-[12px] text-[#71717A]">
                {spaces.find((s) => s.spaceId === r.spaceId)?.name} · {ago(r.updatedAt)}
              </span>
              {r.snippet && <span className="mt-2 block text-[13px] text-[#3F3F46]">{parts(r.snippet)}…</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
