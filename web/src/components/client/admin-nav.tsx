"use client";

import { ChartColumn, FolderKanban, LayoutDashboard, ListTodo, Plus, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SidebarHeading, initials } from "@/components/client/board-ui";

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
}

const itemClass = (active: boolean) =>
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
    </>
  );
}
