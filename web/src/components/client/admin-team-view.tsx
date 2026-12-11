"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Edit3,
  FolderKanban,
  KeyRound,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar, StatCard } from "@/components/client/board-ui";

export interface AdminTeamUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "client";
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
  currentUserId: string;
  onUsersUpdated: () => Promise<void> | void;
}

export function AdminTeamView({
  users,
  boards,
  currentUserId,
  onUsersUpdated,
}: AdminTeamViewProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "client">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminTeamUser | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "client">("client");
  const [active, setActive] = useState(true);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const boardNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of boards) m.set(b.boardId, b.clientName);
    return m;
  }, [boards]);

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
    setModalOpen(true);
  }

  function toggleBoard(boardId: string) {
    setSelectedBoards((prev) =>
      prev.includes(boardId) ? prev.filter((id) => id !== boardId) : [...prev, boardId]
    );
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
  const clientCount = users.filter((u) => u.role !== "admin").length;
  const activeCount = users.filter((u) => u.active !== false).length;

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Users size={16} />} label="Total users" value={users.length} color="#2563EB" />
        <StatCard icon={<ShieldCheck size={16} />} label="Admins" value={adminCount} color="#7C3AED" />
        <StatCard icon={<UserCheck size={16} />} label="Clients" value={clientCount} color="#D97706" />
        <StatCard icon={<FolderKanban size={16} />} label="Active accounts" value={activeCount} color="#16A34A" />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex items-center">
            <Search size={14} className="pointer-events-none absolute left-3 text-[#71717A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter users by name or email…"
              className="h-9 w-64 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] pl-8 pr-3 text-[13px] text-[#09090B] outline-none transition focus:border-[#18181B] focus:bg-white"
            />
          </label>

          <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 text-xs font-medium">
            {(
              [
                { id: "all", label: `All (${users.length})` },
                { id: "admin", label: `Admins (${adminCount})` },
                { id: "client", label: `Clients (${clientCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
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
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-[13px] font-medium text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#27272A] hover:shadow-xs active:scale-[0.98]"
        >
          <UserPlus size={14} />
          Create user
        </button>
      </div>

      {/* Users table */}
      <div className="overflow-x-auto rounded-xl border border-[#E4E4E7] bg-white">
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
                const userBoards = Array.from(
                  new Set([...(u.boardIds || []), ...(u.boardId ? [u.boardId] : [])])
                );
                const isActive = u.active !== false;
                return (
                  <tr key={u.id} className="transition-colors hover:bg-[#FAFAFA]">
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
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          u.role === "admin"
                            ? "bg-[#18181B] text-white"
                            : "border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]"
                        }`}
                      >
                        {u.role === "admin" ? "Admin" : "Client"}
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
                          {userBoards.map((bid) => (
                            <span
                              key={bid}
                              className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#09090B]"
                            >
                              {boardNameMap.get(bid) || bid}
                            </span>
                          ))}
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
                        onClick={() => openEdit(u)}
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

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181B] text-white">
                  <KeyRound size={15} />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#09090B]">
                    {editingUser ? `Manage ${editingUser.name}` : "Create user & assign boards"}
                  </h2>
                  <p className="text-xs text-[#71717A]">
                    {editingUser
                      ? "Update role, status, password, or accessible boards"
                      : "Provision a new client or admin account directly"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-4 overflow-y-auto p-5">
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
                    className="h-9 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#09090B]">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as "admin" | "client")}
                    className="h-9 w-full cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                  >
                    <option value="client">Client (selected boards)</option>
                    <option value="admin">Admin (all boards + console)</option>
                  </select>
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

              {role === "client" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#09090B]">
                      Accessible boards ({selectedBoards.length} selected)
                    </label>
                    <div className="flex gap-2 text-[11px] font-medium">
                      <button
                        type="button"
                        onClick={() => setSelectedBoards(boards.map((b) => b.boardId))}
                        className="cursor-pointer text-[#52525B] hover:text-[#09090B]"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedBoards([])}
                        className="cursor-pointer text-[#71717A] hover:text-[#09090B]"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-[#E4E4E7] p-2">
                    {boards.length === 0 ? (
                      <p className="py-3 text-center text-xs text-[#71717A]">No boards created yet.</p>
                    ) : (
                      boards.map((b) => {
                        const checked = selectedBoards.includes(b.boardId);
                        return (
                          <button
                            key={b.boardId}
                            type="button"
                            onClick={() => toggleBoard(b.boardId)}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                              checked
                                ? "bg-[#F4F4F5] font-semibold text-[#09090B]"
                                : "text-[#52525B] hover:bg-[#FAFAFA]"
                            }`}
                          >
                            <span>
                              {b.clientName}{" "}
                              <span className="font-mono text-[11px] text-[#71717A]">({b.boardId})</span>
                            </span>
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${
                                checked
                                  ? "border-[#18181B] bg-[#18181B] text-white"
                                  : "border-[#D4D4D8] bg-white"
                              }`}
                            >
                              {checked && <Check size={11} />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[#F4F4F5] pt-3">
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
          </div>
        </div>
      )}
    </div>
  );
}
