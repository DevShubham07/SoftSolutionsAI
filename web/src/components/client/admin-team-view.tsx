"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Edit3,
  FolderKanban,
  KeyRound,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UsersRound,
  Users,
  X,
} from "lucide-react";
import { Avatar, StatCard } from "@/components/client/board-ui";
import { ROLE_LABEL, type UserRole } from "@/lib/roles";

const ROLE_BADGE: Record<UserRole, string> = {
  admin: "bg-[#18181B] text-white",
  member: "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
  client: "border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]",
};

export interface AdminTeamUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
  boardIds?: string[];
  active?: boolean;
  createdAt?: string;
}

export interface AdminTeamBoard {
  boardId: string;
  clientName: string;
}

interface AdminTeamViewProps {
  users: AdminTeamUser[];
  boards: AdminTeamBoard[];
  /** Archived boards: users can still hold access to them, so they're shown (marked Archived) too. */
  archivedBoards?: AdminTeamBoard[];
  currentUserId: string;
  onUsersUpdated: () => Promise<void> | void;
}

export function AdminTeamView({
  users,
  boards,
  archivedBoards = [],
  currentUserId,
  onUsersUpdated,
}: AdminTeamViewProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "member" | "client">("all");
  const [teamPane, setTeamPane] = useState<"all" | "admins" | "team" | "clients" | "active" | null>(null);
  const [paneSearch, setPaneSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminTeamUser | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "client">("client");
  const [active, setActive] = useState(true);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Delete user: a typed-email confirmation shown inside the edit pane.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [showArchivedBoards, setShowArchivedBoards] = useState(false);

  const boardNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of archivedBoards) m.set(b.boardId, b.clientName);
    for (const b of boards) m.set(b.boardId, b.clientName);
    return m;
  }, [boards, archivedBoards]);

  const activeBoardIds = useMemo(() => new Set(boards.map((b) => b.boardId)), [boards]);

  /** The active boards a user can open. Archived or deleted boards are only shown in the edit panel. */
  function activeBoardsOf(u: AdminTeamUser): string[] {
    return Array.from(new Set([...(u.boardIds || []), ...(u.boardId ? [u.boardId] : [])])).filter((id) =>
      activeBoardIds.has(id)
    );
  }

  // Edit panel: archived boards (plus any access to boards that no longer exist) sit in a collapsed dropdown.
  const hiddenBoards = [
    ...archivedBoards,
    ...selectedBoards
      .filter((id) => !boardNameMap.has(id))
      .map((id) => ({ boardId: id, clientName: `${id} (deleted)` })),
  ];
  const hiddenSelected = hiddenBoards.filter((b) => selectedBoards.includes(b.boardId)).length;

  function boardOption(b: AdminTeamBoard) {
    const checked = selectedBoards.includes(b.boardId);
    return (
      <button
        key={b.boardId}
        type="button"
        onClick={() => toggleBoard(b.boardId)}
        className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
          checked ? "bg-[#F4F4F5] font-semibold text-[#09090B]" : "text-[#52525B] hover:bg-[#FAFAFA]"
        }`}
      >
        <span>
          {b.clientName} <span className="font-mono text-[11px] text-[#71717A]">({b.boardId})</span>
        </span>
        <span
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
            checked ? "border-[#18181B] bg-[#18181B] text-white" : "border-[#D4D4D8] bg-white"
          }`}
        >
          {checked && <Check size={11} />}
        </span>
      </button>
    );
  }

  function boardChip(bid: string, extraClass = "") {
    return (
      <span
        key={bid}
        title={boardNameMap.get(bid) || bid}
        className={`inline-flex items-center truncate rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#09090B] ${extraClass}`}
      >
        {boardNameMap.get(bid) || bid}
      </span>
    );
  }


  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q);
    });
  }, [users, search, roleFilter]);

  function openCreate() {
    setEditingUser(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("client");
    setActive(true);
    setSelectedBoards(boards[0] ? [boards[0].boardId] : []);
    setError("");
    setModalOpen(true);
  }

  function openEdit(u: AdminTeamUser) {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setActive(u.active !== false);
    const existing = new Set<string>(u.boardIds || []);
    if (u.boardId) existing.add(u.boardId);
    setSelectedBoards(Array.from(existing));
    setError("");
    setConfirmingDelete(false);
    setDeleteConfirmText("");
    setShowArchivedBoards(false);
    setModalOpen(true);
  }

  // Escape: first leave a focused field (keeps what was typed), otherwise close the pane.
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) {
        el.blur();
        return;
      }
      setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  function toggleBoard(boardId: string) {
    setSelectedBoards((prev) =>
      prev.includes(boardId) ? prev.filter((id) => id !== boardId) : [...prev, boardId]
    );
  }

  async function handleDelete() {
    if (!editingUser || deleting) return;
    setError("");
    setDeleting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ userId: editingUser.id, confirmEmail: deleteConfirmText.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not delete user.");
        return;
      }
      await onUsersUpdated();
      setModalOpen(false);
    } catch {
      setError("Network error while deleting user.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (editingUser) {
        const res = await fetch("/api/admin/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            userId: editingUser.id,
            name: name.trim(),
            role,
            active,
            ...(password ? { password } : {}),
            boardIds: role === "admin" ? [] : selectedBoards,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error || "Could not update user.");
          setSaving(false);
          return;
        }
      } else {
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
            role,
            boardIds: role === "admin" ? [] : selectedBoards,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error || "Could not create user.");
          setSaving(false);
          return;
        }
      }
      await onUsersUpdated();
      setModalOpen(false);
    } catch {
      setError("Network error while saving user.");
    } finally {
      setSaving(false);
    }
  }

  const adminCount = users.filter((u) => u.role === "admin").length;
  const teamCount = users.filter((u) => u.role === "member").length;
  const clientCount = users.filter((u) => u.role === "client").length;
  const activeCount = users.filter((u) => u.active !== false).length;

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          icon={<Users size={16} />}
          label="Total users"
          value={users.length}
          color="#2563EB"
          active={teamPane === "all"}
          onClick={() => {
            setPaneSearch("");
            setTeamPane((p) => (p === "all" ? null : "all"));
          }}
        />
        <StatCard
          icon={<ShieldCheck size={16} />}
          label="Admins"
          value={adminCount}
          color="#7C3AED"
          active={teamPane === "admins"}
          onClick={() => {
            setPaneSearch("");
            setTeamPane((p) => (p === "admins" ? null : "admins"));
          }}
        />
        <StatCard
          icon={<UsersRound size={16} />}
          label="Team members"
          value={teamCount}
          color="#1D4ED8"
          active={teamPane === "team"}
          onClick={() => {
            setPaneSearch("");
            setTeamPane((p) => (p === "team" ? null : "team"));
          }}
        />
        <StatCard
          icon={<UserCheck size={16} />}
          label="Clients"
          value={clientCount}
          color="#D97706"
          active={teamPane === "clients"}
          onClick={() => {
            setPaneSearch("");
            setTeamPane((p) => (p === "clients" ? null : "clients"));
          }}
        />
        <StatCard
          icon={<FolderKanban size={16} />}
          label="Active accounts"
          value={activeCount}
          color="#16A34A"
          active={teamPane === "active"}
          onClick={() => {
            setPaneSearch("");
            setTeamPane((p) => (p === "active" ? null : "active"));
          }}
        />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative flex w-full items-center sm:w-auto">
            <Search size={14} className="pointer-events-none absolute left-3 text-[#71717A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter users by name or email…"
              className="h-9 w-full sm:w-64 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-[13px] text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
            />
          </label>

          <div className="flex w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 text-xs font-medium sm:inline-flex sm:w-auto">
            {(
              [
                { id: "all", label: `All (${users.length})` },
                { id: "admin", label: `Admins (${adminCount})` },
                { id: "member", label: `Team (${teamCount})` },
                { id: "client", label: `Clients (${clientCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`flex-1 cursor-pointer rounded-md px-2.5 py-1 transition sm:flex-none ${
                  roleFilter === f.id
                    ? "bg-white font-semibold text-[#09090B] shadow-2xs"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 sm:w-auto rounded-lg bg-[#18181B] px-3.5 text-[13px] font-medium text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#27272A] hover:shadow-xs active:scale-[0.98]"
        >
          <UserPlus size={14} />
          Create user
        </button>
      </div>

      {/* Users — stacked cards on mobile */}
      <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white md:hidden">
        {filteredUsers.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-[#71717A]">No matching users found.</p>
        ) : (
          <ul className="divide-y divide-[#F4F4F5]">
            {filteredUsers.map((u) => {
              const userBoards = activeBoardsOf(u);
              const isActive = u.active !== false;
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAFAFA] active:bg-[#F4F4F5]"
                  >
                    <Avatar name={u.name} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[14px] font-medium text-[#09090B]">
                            <span className="truncate">{u.name}</span>
                            {u.id === currentUserId && (
                              <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#52525B]">
                                You
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-[#71717A]">{u.email}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE[u.role] ?? ROLE_BADGE.client}`}
                        >
                          {ROLE_LABEL[u.role] ?? u.role}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? "bg-emerald-600" : "bg-rose-600"
                            }`}
                          />
                          {isActive ? "Active" : "Disabled"}
                        </span>
                        {u.role === "admin" ? (
                          <span className="text-[11px] font-medium text-[#71717A]">All boards</span>
                        ) : userBoards.length === 0 ? (
                          <span className="text-[11px] text-amber-700">No boards assigned</span>
                        ) : (
                          userBoards.map((bid) => boardChip(bid, "max-w-[12rem]"))
                        )}
                      </div>
                    </div>
                    <Edit3 size={14} className="mt-1 shrink-0 self-center text-[#A1A1AA]" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Users table — tablet and up */}
      <div className="hidden overflow-x-auto rounded-xl border border-[#E4E4E7] bg-white md:block">
        <table className="w-full text-left">
          <thead className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Board access</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4F4F5] text-[13px]">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#71717A]">
                  No matching users found.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const userBoards = activeBoardsOf(u);
                const isActive = u.active !== false;
                return (
                  <tr
                    key={u.id}
                    onClick={() => openEdit(u)}
                    className="cursor-pointer transition-colors hover:bg-[#FAFAFA]"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.name} size={30} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#09090B]">
                            {u.name}
                            {u.id === currentUserId && (
                              <span className="ml-1.5 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#52525B]">
                                You
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-[#71717A]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE[u.role] ?? ROLE_BADGE.client}`}
                      >
                        {ROLE_LABEL[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {u.role === "admin" ? (
                        <span className="text-xs font-medium text-[#52525B]">
                          All boards (full access)
                        </span>
                      ) : userBoards.length === 0 ? (
                        <span className="text-xs text-amber-700">No boards assigned</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {userBoards.map((bid) => boardChip(bid))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isActive ? "bg-emerald-600" : "bg-rose-600"
                          }`}
                        />
                        {isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(u);
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#FAFAFA]"
                      >
                        <Edit3 size={12} />
                        Manage access
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* KPI Summary Side Pane */}
      <AnimatePresence>
        {teamPane !== null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setTeamPane(null)}
              className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Team summary"
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
            >
              {(() => {
                const paneMeta = {
                  all: {
                    title: "Total users",
                    count: users.length,
                    color: "#2563EB",
                    soft: "#EFF6FF",
                    icon: <Users size={15} />,
                  },
                  admins: {
                    title: "Admins",
                    count: adminCount,
                    color: "#7C3AED",
                    soft: "#F5F3FF",
                    icon: <ShieldCheck size={15} />,
                  },
                  team: {
                    title: "Team members",
                    count: teamCount,
                    color: "#1D4ED8",
                    soft: "#EFF6FF",
                    icon: <UsersRound size={15} />,
                  },
                  clients: {
                    title: "Clients",
                    count: clientCount,
                    color: "#D97706",
                    soft: "#FFFBEB",
                    icon: <UserCheck size={15} />,
                  },
                  active: {
                    title: "Active accounts",
                    count: activeCount,
                    color: "#16A34A",
                    soft: "#F0FDF4",
                    icon: <FolderKanban size={15} />,
                  },
                }[teamPane];

                const pq = paneSearch.trim().toLowerCase();
                const paneUsers = users.filter((u) => {
                  if (teamPane === "admins" && u.role !== "admin") return false;
                  if (teamPane === "team" && u.role !== "member") return false;
                  if (teamPane === "clients" && u.role !== "client") return false;
                  if (teamPane === "active" && u.active === false) return false;
                  if (!pq) return true;
                  return `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(pq);
                });

                return (
                  <>
                    <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ background: paneMeta.soft, color: paneMeta.color }}
                        >
                          {paneMeta.icon}
                        </span>
                        <div className="flex min-w-0 items-center gap-2">
                          <h2 className="truncate text-sm font-semibold text-[#09090B]">
                            {paneMeta.title}
                          </h2>
                          <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold text-[#52525B] tabular-nums">
                            {paneMeta.count}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTeamPane(null)}
                        aria-label="Close detail pane"
                        className="cursor-pointer rounded-lg p-1.5 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="border-b border-[#F4F4F5] px-4 py-2.5">
                      <label className="relative flex items-center">
                        <Search size={13} className="pointer-events-none absolute left-2.5 text-[#71717A]" />
                        <input
                          type="search"
                          value={paneSearch}
                          onChange={(e) => setPaneSearch(e.target.value)}
                          placeholder="Filter users…"
                          className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-xs text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
                        />
                      </label>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
                      {paneUsers.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[#71717A]">No matching users.</p>
                      ) : (
                        <div className="space-y-2">
                          {paneUsers.map((u) => {
                            const userBoards = activeBoardsOf(u);
                            const isActive = u.active !== false;
                            return (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => openEdit(u)}
                                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3 text-left transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <Avatar name={u.name} size={32} />
                                  <div className="min-w-0">
                                    <p className="truncate text-[13px] font-semibold text-[#09090B]">
                                      {u.name}
                                    </p>
                                    <p className="truncate text-[11px] text-[#71717A]">{u.email}</p>
                                    <p className="mt-1 text-[11px] text-[#52525B]">
                                      {u.role === "admin"
                                        ? "All boards"
                                        : userBoards.length === 0
                                          ? "No boards assigned"
                                          : userBoards.map((bid) => boardNameMap.get(bid) || bid).join(", ")}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-1">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ROLE_BADGE[u.role] ?? ROLE_BADGE.client}`}
                                  >
                                    {ROLE_LABEL[u.role] ?? u.role}
                                  </span>
                                  <span
                                    className={`text-[10px] font-medium ${
                                      isActive ? "text-emerald-700" : "text-rose-700"
                                    }`}
                                  >
                                    {isActive ? "Active" : "Disabled"}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Create / Manage User Side Pane */}
      <AnimatePresence>
        {modalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              aria-label={editingUser ? `Manage ${editingUser.name}` : "Create user"}
              className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-lg flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  {editingUser ? (
                    <Avatar name={editingUser.name} size={36} />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#18181B] text-white">
                      <KeyRound size={16} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-[#09090B]">
                      {editingUser ? editingUser.name : "Create user & assign boards"}
                    </h2>
                    <p className="truncate text-xs text-[#71717A]">
                      {editingUser
                        ? `${editingUser.email} · Manage role, status & boards`
                        : "Provision a client, team member or admin account directly"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close user pane"
                  className="cursor-pointer rounded-lg p-1.5 text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5" data-lenis-prevent>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#09090B]">Full name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    required
                    className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#09090B]">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={Boolean(editingUser)}
                    placeholder="alex@company.com"
                    required
                    className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B] disabled:bg-[#FAFAFA] disabled:text-[#71717A]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#09090B]">
                    {editingUser ? "New password (optional)" : "Password"}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingUser ? "Leave blank to keep current" : "At least 6 characters"}
                    required={!editingUser}
                    minLength={6}
                    autoComplete="new-password"
                    title="At least 6 characters"
                    className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#09090B]">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="h-9 w-full cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                  >
                    <option value="client">Client (selected boards)</option>
                    <option value="member">Team member (selected boards)</option>
                    <option value="admin">Admin (all boards + console)</option>
                  </select>
                  <p className="mt-1 text-[11px] leading-snug text-[#71717A]">
                    {role === "admin"
                      ? "Sees every board and manages users & settings."
                      : role === "member"
                        ? "Internal staff (e.g. marketing). Only sees the boards below, and can edit any issue on them."
                        : "A customer. Only sees the boards below, and only issues the team leaves editable."}
                  </p>
                </div>
              </div>

              {editingUser && (
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#09090B]">Account active</p>
                    <p className="text-[#71717A]">Disable to temporarily block sign-in</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="h-4 w-4 accent-[#18181B]"
                  />
                </label>
              )}

              {role !== "admin" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#09090B]">
                      Accessible boards ({selectedBoards.filter((id) => activeBoardIds.has(id)).length} selected)
                    </label>
                    <div className="flex gap-2 text-[11px] font-medium">
                      <button
                        type="button"
                        // Select all / Clear act on active boards; archived access is changed in its own dropdown.
                        onClick={() =>
                          setSelectedBoards((prev) =>
                            Array.from(new Set([...prev, ...boards.map((b) => b.boardId)]))
                          )
                        }
                        className="cursor-pointer text-[#52525B] hover:text-[#09090B]"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedBoards((prev) => prev.filter((id) => !activeBoardIds.has(id)))}
                        className="cursor-pointer text-[#71717A] hover:text-[#09090B]"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-[#E4E4E7] p-2">
                    {boards.length === 0 ? (
                      <p className="py-3 text-center text-xs text-[#71717A]">No active boards.</p>
                    ) : (
                      boards.map((b) => boardOption(b))
                    )}
                  </div>
                  {hiddenBoards.length > 0 && (
                    <div className="rounded-xl border border-[#E4E4E7]">
                      <button
                        type="button"
                        onClick={() => setShowArchivedBoards((v) => !v)}
                        aria-expanded={showArchivedBoards}
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-[#52525B] transition hover:bg-[#FAFAFA]"
                      >
                        <span>
                          Archived boards ({hiddenBoards.length})
                          {hiddenSelected > 0 && (
                            <span className="ml-1.5 font-normal text-[#71717A]">· {hiddenSelected} selected</span>
                          )}
                        </span>
                        <ChevronDown
                          size={14}
                          className={`text-[#71717A] transition-transform ${showArchivedBoards ? "rotate-180" : ""}`}
                        />
                      </button>
                      {showArchivedBoards && (
                        <div className="max-h-44 space-y-1 overflow-y-auto border-t border-[#F4F4F5] p-2">
                          {hiddenBoards.map((b) => boardOption(b))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </p>
              )}

              {editingUser && editingUser.id !== currentUserId && (
                <div className="rounded-lg border border-rose-200 px-3 py-2.5 text-xs">
                  {!confirmingDelete ? (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#09090B]">Delete user</p>
                        <p className="text-[#71717A]">Removes the account for good. This can&apos;t be undone.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingDelete(true);
                          setDeleteConfirmText("");
                        }}
                        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="font-semibold text-rose-700">Delete {editingUser.name}?</p>
                      <p className="leading-snug text-[#52525B]">
                        They are signed out and removed from every board. Issues assigned to them become unassigned.
                        Their comments and history stay. To keep the account but block sign-in, turn off
                        &ldquo;Account active&rdquo; instead.
                      </p>
                      <label className="block text-[#52525B]">
                        Type <span className="font-mono font-semibold text-[#09090B]">{editingUser.email}</span> to
                        confirm
                        <input
                          autoFocus
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          onKeyDown={(e) => {
                            // Enter here shouldn't submit the edit form.
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (deleteConfirmText.trim().toLowerCase() === editingUser.email.toLowerCase()) {
                                void handleDelete();
                              }
                            }
                          }}
                          className="mt-1 h-8 w-full rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs text-[#09090B] outline-none focus:border-rose-400"
                        />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(false)}
                          className="h-8 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 font-medium text-[#52525B] hover:bg-[#FAFAFA]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={
                            deleting ||
                            deleteConfirmText.trim().toLowerCase() !== editingUser.email.toLowerCase()
                          }
                          onClick={() => void handleDelete()}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3 font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                          {deleting ? "Deleting…" : "Delete user"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

                </div>

                <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-9 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-xs font-medium text-[#52525B] hover:bg-[#FAFAFA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <Loader2 size={13} className="animate-spin" /> Saving…
                      </>
                    ) : editingUser ? (
                      "Save changes"
                    ) : (
                      <>
                        <Plus size={13} /> Create user
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
