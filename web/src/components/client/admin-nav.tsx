"use client";

import { BookOpen, ChartColumn, ChevronDown, ChevronRight, FolderKanban, LayoutDashboard, ListTodo, Lock, Plus, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useId, useSyncExternalStore } from "react";
import { SidebarHeading, initials } from "@/components/client/board-ui";
import { preloadDocs } from "@/components/client/docs/lazy";
import { loadDocsTree, useDocsTree } from "@/components/client/docs/store";

export type AdminTab = "dashboard" | "tasks" | "projects" | "reports" | "teams";

export const ADMIN_TABS: AdminTab[] = ["dashboard", "tasks", "projects", "reports", "teams"];

export const ADMIN_TAB_META: Record<AdminTab, { label: string; hint: string; icon: ReactNode }> = {
  dashboard: { label: "Dashboard", hint: "What needs you today", icon: <LayoutDashboard size={15} /> },
  tasks: { label: "All issues", hint: "Combined Kanban board & issue list", icon: <ListTodo size={15} /> },
  projects: { label: "Boards", hint: "Client boards, progress & invites", icon: <FolderKanban size={15} /> },
  reports: { label: "Reports", hint: "Analytics, velocity & exports", icon: <ChartColumn size={15} /> },
  teams: { label: "Team & access", hint: "Users, roles & board permissions", icon: <Users size={15} /> },
};

export function adminTabHref(tab: AdminTab) {
  return tab === "dashboard" ? "/client/admin" : `/client/admin?tab=${tab}`;
}

export function boardHref(boardId: string) {
  return `/client/board?boardId=${encodeURIComponent(boardId)}`;
}

export function isAdminTab(value: string | null): value is AdminTab {
  return Boolean(value && (ADMIN_TABS as string[]).includes(value));
}

interface AdminNavProps {
  activeTab: AdminTab | null;
  activeBoardId: string | null;
  boards: { boardId: string; clientName: string; totalCards?: number }[];
  counts?: Partial<Record<AdminTab, number>>;
  onSelectTab?: (tab: AdminTab) => void;
  onSelectBoard?: (boardId: string) => void;
  onCreateBoard?: () => void;
  onInviteBoard?: (board: { boardId: string; clientName: string }) => void;
  docsActive: boolean;
  onOpenDocs: () => void;
  /** The docs spaces, shown under the boards. */
  docsSection: ReactNode;
}

export const itemClass = (active: boolean) =>
  `flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
    active
      ? "bg-[#F4F4F5] font-semibold text-[#09090B]"
      : "font-medium text-[#52525B] hover:bg-[#F4F4F5]/70 hover:text-[#09090B]"
  }`;

export function AdminNav({
  activeTab,
  activeBoardId,
  boards,
  counts,
  onSelectTab,
  onSelectBoard,
  onCreateBoard,
  onInviteBoard,
  docsActive,
  onOpenDocs,
  docsSection,
}: AdminNavProps) {
  return (
    <>
      <SidebarHeading>Menu</SidebarHeading>
      <nav className="space-y-0.5" aria-label="Admin console">
        {ADMIN_TABS.map((tab) => {
          const meta = ADMIN_TAB_META[tab];
          const active = activeTab === tab;
          const count = counts?.[tab];
          const inner = (
            <>
              <span className={active ? "text-[#09090B]" : "text-[#71717A]"}>{meta.icon}</span>
              <span className="flex-1 truncate">{meta.label}</span>
              {count !== undefined && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                    active ? "bg-[#E4E4E7] text-[#09090B]" : "text-[#71717A]"
                  }`}
                >
                  {count}
                </span>
              )}
            </>
          );
          return onSelectTab ? (
            <button
              key={tab}
              type="button"
              title={meta.hint}
              aria-current={active ? "page" : undefined}
              onClick={() => onSelectTab(tab)}
              className={itemClass(active)}
            >
              {inner}
            </button>
          ) : (
            <Link key={tab} href={adminTabHref(tab)} title={meta.hint} className={itemClass(active)}>
              {inner}
            </Link>
          );
        })}
        <DocsNavButton active={docsActive} onClick={onOpenDocs} />
      </nav>

      <div className="mt-5 mb-1.5 flex items-center justify-between px-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
          Boards
        </span>
        {onCreateBoard && (
          <button
            type="button"
            onClick={onCreateBoard}
            title="Create new board"
            className="cursor-pointer rounded p-0.5 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            <Plus size={13} />
          </button>
        )}
      </div>
      {boards.length === 0 ? (
        <p className="px-2.5 py-1 text-xs text-[#71717A]">No boards yet.</p>
      ) : (
        <nav className="space-y-0.5" aria-label="Boards">
          {boards.map((b) => {
            const active = activeBoardId === b.boardId;
            const cls = itemClass(active);
            const inner = (
              <>
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold ${
                    active ? "bg-[#18181B] text-white" : "border border-[#E4E4E7] bg-white text-[#52525B]"
                  }`}
                >
                  {initials(b.clientName)}
                </span>
                <span className="flex-1 truncate">{b.clientName}</span>
                {b.totalCards !== undefined && (
                  <span className="text-[11px] tabular-nums text-[#71717A]">{b.totalCards}</span>
                )}
              </>
            );
            return (
              <div key={b.boardId} className="group/board flex items-center gap-0.5">
                {onSelectBoard ? (
                  <button
                    type="button"
                    onClick={() => onSelectBoard(b.boardId)}
                    className={`${cls} min-w-0 flex-1`}
                  >
                    {inner}
                  </button>
                ) : (
                  <Link href={boardHref(b.boardId)} className={`${cls} min-w-0 flex-1`}>
                    {inner}
                  </Link>
                )}
                {onInviteBoard && (
                  <button
                    type="button"
                    onClick={() => onInviteBoard(b)}
                    title={`Invite people to ${b.clientName}`}
                    className="hidden h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B] group-hover/board:flex"
                  >
                    <UserPlus size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </nav>
      )}

      {docsSection}
    </>
  );
}

/** Opens the team docs (wiki) in place. Shown to staff only: admins here, team members on the board page. */
export function DocsNavButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="SOPs, specs and handovers"
      aria-current={active ? "page" : undefined}
      className={itemClass(active)}
    >
      <span className={active ? "text-[#09090B]" : "text-[#71717A]"}>
        <BookOpen size={15} />
      </span>
      <span className="flex-1 truncate">Docs</span>
    </button>
  );
}

const SPACE_COLORS = ["#18181B", "#2563EB", "#DB2777", "#059669", "#D97706", "#7C3AED", "#0891B2", "#DC2626"];

export function SpaceBadge({ space, size = 20 }: { space: { spaceId: string; name: string }; size?: number }) {
  const sum = [...space.spaceId].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded font-semibold text-white"
      style={{ background: SPACE_COLORS[sum % SPACE_COLORS.length], width: size, height: size, fontSize: size * 0.48 }}
    >
      {space.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Marks a space that only the people on one board can see. */
export function SpaceLock({ space, boards }: { space: { boardId?: string | null }; boards: { boardId: string; clientName: string }[] }) {
  if (!space.boardId) return null;
  const board = boards.find((b) => b.boardId === space.boardId);
  const label = board ? `Only people on the ${board.clientName} board` : "Admins only: its board is archived or deleted";
  return (
    <span role="img" aria-label={label} title={label} className="shrink-0 text-[#71717A]">
      <Lock size={12} />
    </span>
  );
}

const SPACES_KEY = "docs-spaces-open";
const spacesListeners = new Set<() => void>();
// Used on its own when the browser blocks storage.
let spacesOpen: boolean | null = null;

function readSpacesOpen() {
  if (spacesOpen === null) {
    try {
      spacesOpen = localStorage.getItem(SPACES_KEY) !== "0";
    } catch {
      spacesOpen = true;
    }
  }
  return spacesOpen;
}

/** Opens or closes the "Docs spaces" menu in the sidebar, and remembers it in this browser. */
export function setDocsSpacesOpen(open: boolean) {
  spacesOpen = open;
  try {
    localStorage.setItem(SPACES_KEY, open ? "1" : "0");
  } catch {
    // Remembered until the page is reloaded.
  }
  spacesListeners.forEach((l) => l());
}

function subscribeSpaces(listener: () => void) {
  spacesListeners.add(listener);
  return () => {
    spacesListeners.delete(listener);
  };
}

/** The "Docs spaces" section of the sidebar. Its heading shows or hides the list. */
export function DocsSpacesMenu({ count, action, children }: { count: number; action?: ReactNode; children: ReactNode }) {
  const open = useSyncExternalStore(subscribeSpaces, readSpacesOpen, () => true);
  const listId = useId();
  return (
    <div className="mt-5">
      <div className="mb-1.5 flex min-h-7 items-center gap-1 pr-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setDocsSpacesOpen(!open)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-left text-[#71717A] transition hover:bg-[#F4F4F5]/70 hover:text-[#09090B]"
        >
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider">Docs spaces</span>
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span className="ml-auto text-[11px] tabular-nums">{count}</span>
        </button>
        {action}
      </div>
      <div id={listId} hidden={!open} className="space-y-0.5">
        {children}
      </div>
    </div>
  );
}

/** Docs spaces under the boards, while another screen is open. Staff only: the API refuses clients. */
export function DocsSpacesNav({ onOpen }: { onOpen: (spaceId?: string) => void }) {
  const tree = useDocsTree();
  useEffect(() => {
    // Get Docs ready, so the first click opens it at once.
    preloadDocs();
    loadDocsTree().catch(() => {});
  }, []);
  if (!tree) return null;
  return (
    <DocsSpacesMenu count={tree.spaces.length}>
      {tree.spaces.map((s) => (
        <button key={s.spaceId} type="button" onClick={() => onOpen(s.spaceId)} className={itemClass(false)}>
          <SpaceBadge space={s} />
          <span className="flex-1 truncate">{s.name}</span>
          <SpaceLock space={s} boards={tree.boards} />
        </button>
      ))}
      {tree.spaces.length === 0 && (
        <button type="button" onClick={() => onOpen()} className={itemClass(false)}>
          <Plus size={15} className="text-[#71717A]" />
          <span className="flex-1 truncate">Create a space</span>
        </button>
      )}
    </DocsSpacesMenu>
  );
}
