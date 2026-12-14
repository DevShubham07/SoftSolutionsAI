"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, Mail, RefreshCw, Trash2, UserPlus, Users, X } from "lucide-react";

interface MemberItem {
  userId: string;
  email: string;
  name: string;
  role: "owner" | "member";
  joinedAt: string;
}

interface PendingInvite {
  id: string;
  email: string;
  invitedByName: string;
  expiresAt: string;
  inviteUrl: string;
}

interface ShareLinkInfo {
  id: string;
  token: string;
  expiresAt: string;
  inviteUrl: string;
}

interface BoardShareModalProps {
  boardId: string;
  boardName: string;
  currentUserId: string;
  currentUserRole: "admin" | "member" | "client";
  onClose: () => void;
  onMembersChanged?: () => void;
}

export function BoardShareModal({
  boardId,
  boardName,
  currentUserId,
  currentUserRole,
  onClose,
  onMembersChanged,
}: BoardShareModalProps) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [shareLink, setShareLink] = useState<ShareLinkInfo | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/board/invites?boardId=${encodeURIComponent(boardId)}`, {
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        error?: string;
        members?: MemberItem[];
        invites?: PendingInvite[];
        shareLink?: ShareLinkInfo | null;
      };
      if (!res.ok) {
        setError(data.error || "Could not load board members.");
      } else {
        setMembers(data.members || []);
        setInvites(data.invites || []);
        setShareLink(data.shareLink || null);
      }
    } catch {
      setError("Network error while loading board access.");
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function copyText(text: string, key: string) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    });
  }

  async function handleInviteEmail(e: React.FormEvent) {
    e.preventDefault();
    const email = emailInput.trim();
    if (!email) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/board/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "invite_email", boardId, email }),
      });
      const data = (await res.json()) as {
        error?: string;
        addedDirectly?: boolean;
        message?: string;
        inviteUrl?: string;
        members?: MemberItem[];
        invites?: PendingInvite[];
      };
      if (!res.ok) {
        setError(data.error || "Could not send invite.");
      } else {
        setEmailInput("");
        if (data.members) setMembers(data.members);
        if (data.invites) setInvites(data.invites);
        if (data.addedDirectly) {
          setNotice(data.message || "User added to board.");
          onMembersChanged?.();
        } else {
          if (data.inviteUrl) copyText(data.inviteUrl, "latest-invite");
          setNotice("Invite link created and copied to clipboard.");
        }
      }
    } catch {
      setError("Network error while inviting user.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShareLink(action: "create_share_link" | "rotate_share_link") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/board/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action, boardId }),
      });
      const data = (await res.json()) as { error?: string; shareLink?: ShareLinkInfo };
      if (!res.ok) {
        setError(data.error || "Could not generate share link.");
      } else if (data.shareLink) {
        setShareLink(data.shareLink);
        copyText(data.shareLink.inviteUrl, "share-link");
        setNotice("Board invite link ready and copied.");
      }
    } catch {
      setError("Network error while updating share link.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeShareLink() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/board/invites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "revoke_share_link", boardId }),
      });
      if (res.ok) {
        setShareLink(null);
        setNotice("Shareable link disabled.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/board/invites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "revoke_invite", boardId, inviteId }),
      });
      if (res.ok) {
        setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(userId: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/board/invites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "remove_member", boardId, userId }),
      });
      const data = (await res.json()) as { error?: string; members?: MemberItem[] };
      if (!res.ok) {
        setError(data.error || "Could not remove member.");
      } else if (data.members) {
        setMembers(data.members);
        onMembersChanged?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E4E4E7] bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#18181B] text-white">
              <Users size={15} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-[#09090B]">Share {boardName}</h2>
              <p className="text-xs text-[#71717A]">Invite teammates or clients to collaborate on this board</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-5 space-y-5">
          {/* Invite by email */}
          <form onSubmit={handleInviteEmail} className="space-y-2">
            <label className="block text-xs font-semibold text-[#09090B]">Invite by email</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="teammate@company.com"
                  className="h-9 w-full rounded-lg border border-[#E4E4E7] pl-8 pr-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-sm font-medium text-white transition hover:bg-[#27272A] disabled:opacity-60"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                Invite
              </button>
            </div>
          </form>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          )}
          {notice && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {notice}
            </p>
          )}

          {/* Shareable invite link */}
          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 size={14} className="text-[#52525B]" />
                <div>
                  <p className="text-xs font-semibold text-[#09090B]">Invite with link</p>
                  <p className="text-[11px] text-[#71717A]">Anyone with this link can join as a board member</p>
                </div>
              </div>
              {!shareLink && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleShareLink("create_share_link")}
                  className="cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] disabled:opacity-60"
                >
                  Create link
                </button>
              )}
            </div>

            {shareLink && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareLink.inviteUrl}
                  className="h-8 flex-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs text-[#52525B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => copyText(shareLink.inviteUrl, "share-link")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5]"
                >
                  {copiedKey === "share-link" ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {copiedKey === "share-link" ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  title="Reset link"
                  onClick={() => handleShareLink("rotate_share_link")}
                  disabled={busy}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5]"
                >
                  <RefreshCw size={13} />
                </button>
                <button
                  type="button"
                  title="Disable link"
                  onClick={handleRevokeShareLink}
                  disabled={busy}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>

          {/* Pending email invites */}
          {invites.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#71717A] uppercase tracking-wide">
                Pending invites ({invites.length})
              </p>
              <div className="divide-y divide-[#F4F4F5] rounded-xl border border-[#E4E4E7]">
                {invites.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#09090B]">{inv.email}</p>
                      <p className="text-[11px] text-[#71717A]">
                        Invited by {inv.invitedByName} · expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(inv.inviteUrl, inv.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] px-2 py-1 text-[11px] font-medium text-[#09090B] hover:bg-[#F4F4F5]"
                      >
                        {copiedKey === inv.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        {copiedKey === inv.id ? "Copied" : "Copy link"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevokeInvite(inv.id)}
                        className="cursor-pointer rounded-md p-1 text-[#71717A] hover:bg-rose-50 hover:text-rose-600"
                        title="Revoke invite"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Board members */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#71717A] uppercase tracking-wide">
              Board members ({members.length})
            </p>
            {loading ? (
              <div className="flex items-center gap-2 py-4 text-xs text-[#71717A]">
                <Loader2 size={14} className="animate-spin" /> Loading members…
              </div>
            ) : members.length === 0 ? (
              <p className="text-xs text-[#71717A] py-2">No client members on this board yet.</p>
            ) : (
              <div className="divide-y divide-[#F4F4F5] rounded-xl border border-[#E4E4E7]">
                {members.map((m) => {
                  const canRemove =
                    m.userId !== currentUserId && (currentUserRole === "admin" || m.role !== "owner");
                  return (
                    <div key={m.userId} className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#09090B]">{m.name}</p>
                        <p className="truncate text-xs text-[#71717A]">{m.email}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#52525B] capitalize">
                          {m.role}
                        </span>
                        {canRemove && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.userId)}
                            disabled={busy}
                            className="cursor-pointer rounded-md p-1 text-[#71717A] hover:bg-rose-50 hover:text-rose-600"
                            title="Remove from board"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
