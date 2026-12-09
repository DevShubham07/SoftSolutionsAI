"use client";

import { FolderKanban, LayoutDashboard, ListTodo, SquareKanban, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SidebarHeading, initials } from "@/components/client/board-ui";

export type AdminTab = "dashboard" | "kanban" | "projects" | "tasks" | "teams";

export const ADMIN_TABS: AdminTab[] = ["dashboard", "kanban", "projects", "tasks", "teams"];

export const ADMIN_TAB_META: Record<AdminTab, { label: string; hint: string; icon: ReactNode }> = {
  dashboard: { label: "Dashboard", hint: "What needs you today", icon: <LayoutDashboard size={15} /> },
  kanban: { label: "All boards", hint: "Every client's issues on one board", icon: <SquareKanban size={15} /> },
  projects: { label: "Clients", hint: "Client projects and progress", icon: <FolderKanban size={15} /> },
  tasks: { label: "All issues", hint: "Searchable list across clients", icon: <ListTodo size={15} /> },
  teams: { label: "Team & access", hint: "Users and permissions", icon: <Users size={15} /> },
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

      <SidebarHeading>Client boards</SidebarHeading>
      {boards.length === 0 ? (
        <p className="px-2.5 py-1 text-xs text-[#71717A]">No client boards yet.</p>
      ) : (
        <nav className="space-y-0.5" aria-label="Client boards">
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
            return onSelectBoard ? (
              <button
                key={b.boardId}
                type="button"
                onClick={() => onSelectBoard(b.boardId)}
                className={cls}
              >
                {inner}
              </button>
            ) : (
              <Link key={b.boardId} href={boardHref(b.boardId)} className={cls}>
                {inner}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
