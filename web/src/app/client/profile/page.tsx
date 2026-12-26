"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Pause,
  Play,
  Send,
  Shield,
  Unlink,
  User as UserIcon,
} from "lucide-react";
import { Avatar, BrandMark } from "@/components/client/board-ui";
import { loginHrefForCurrentPage } from "@/lib/client-links";
import { clearDocsTree } from "@/components/client/docs/store";

interface ProfileData {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member" | "client";
  createdAt: string;
  telegramConnected: boolean;
  telegramUsername: string | null;
  boards?: { boardId: string; clientName: string }[];
}

interface NotificationSettings {
  prefs: { telegram: boolean; email?: boolean };
  telegram: { connected: boolean; username: string | null };
  channels: { telegram: boolean; email?: boolean };
  emailAddress?: string;
}

const ROLE_BADGE: Record<ProfileData["role"], { label: string; cls: string }> = {
  admin: { label: "Administrator", cls: "bg-[#18181B] text-white" },
  member: { label: "Team member", cls: "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]" },
  client: { label: "Client", cls: "bg-[#F4F4F5] text-[#52525B] border border-[#E4E4E7]" },
};

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [notifSettings, setNotifSettings] = useState<NotificationSettings | null>(null);
  const [notifBusy, setNotifBusy] = useState<string | null>(null);
  const [waitingTelegram, setWaitingTelegram] = useState(false);
  const [notifStatus, setNotifStatus] = useState<{
    tone: "ok" | "error";
    text: string;
    previewUrl?: string | null;
  } | null>(null);

  useEffect(() => {
    document.title = "Profile — SoftSolutionsAI";
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/profile", { credentials: "same-origin" });
        if (res.status === 401) {
          router.replace(loginHrefForCurrentPage());
          return;
        }
        const json = (await res.json()) as { profile?: ProfileData; error?: string };
        if (!res.ok || !json.profile) {
          if (active) setErrorMsg(json.error || "Unable to load profile");
          return;
        }
        if (active) {
          setProfile(json.profile);
          setName(json.profile.name);
          setEmail(json.profile.email);
        }
        const nRes = await fetch("/api/notifications", { credentials: "same-origin" });
        if (nRes.ok && active) {
          setNotifSettings((await nRes.json()) as NotificationSettings);
        }
      } catch {
        if (active) setErrorMsg("Unable to load profile");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!waitingTelegram) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch("/api/notifications", { credentials: "same-origin" });
        if (!res.ok) return;
        const json = (await res.json()) as NotificationSettings;
        setNotifSettings(json);
        if (json.telegram.connected) {
          setWaitingTelegram(false);
          setNotifStatus({ tone: "ok", text: "Telegram connected!" });
          setProfile((p) =>
            p ? { ...p, telegramConnected: true, telegramUsername: json.telegram.username } : p
          );
        }
      } catch {
        // ignore transient polling errors
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [waitingTelegram]);

  async function postNotif(action: string, extra?: Record<string, unknown>) {
    setNotifBusy(action);
    setNotifStatus(null);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotifStatus({ tone: "error", text: json.error || "Action failed" });
        return null;
      }
      return json;
    } catch {
      setNotifStatus({ tone: "error", text: "Network error" });
      return null;
    } finally {
      setNotifBusy(null);
    }
  }

  async function handleToggleTelegram() {
    if (!notifSettings) return;
    const next = !notifSettings.prefs.telegram;
    const json = (await postNotif("prefs", { telegram: next })) as NotificationSettings | null;
    if (json) {
      setNotifSettings(json);
      setNotifStatus({
        tone: "ok",
        text: next ? "Telegram notifications resumed." : "Telegram notifications paused.",
      });
    }
  }

  async function handleConnectTelegram() {
    const tab = window.open("about:blank", "_blank");
    const json = (await postNotif("telegram_link")) as { url?: string } | null;
    if (json?.url) {
      if (tab) tab.location.href = json.url;
      else window.location.href = json.url;
      setWaitingTelegram(true);
    } else {
      tab?.close();
    }
  }

  async function handleDisconnectTelegram() {
    const json = (await postNotif("telegram_unlink")) as NotificationSettings | null;
    if (json) {
      setNotifSettings(json);
      setWaitingTelegram(false);
      setProfile((p) => (p ? { ...p, telegramConnected: false, telegramUsername: null } : p));
      setNotifStatus({ tone: "ok", text: "Telegram disconnected." });
    }
  }

  async function handleToggleEmail() {
    if (!notifSettings) return;
    const next = notifSettings.prefs.email === false;
    const json = (await postNotif("prefs", { email: next })) as NotificationSettings | null;
    if (json) {
      setNotifSettings(json);
      setNotifStatus({
        tone: "ok",
        text: next ? "Email notifications resumed." : "Email notifications paused.",
      });
    }
  }

  async function handleTestNotification() {
    const json = (await postNotif("test")) as {
      sent: string[];
      failed: string[];
      emailPreviewUrl?: string | null;
      emailError?: string | null;
    } | null;
    if (!json) return;
    if (json.failed.length > 0) {
      setNotifStatus({
        tone: "error",
        text: `${json.failed.join(" & ")} delivery failed${json.emailError ? `: ${json.emailError}` : "."}`,
      });
    } else {
      const channels = json.sent.filter((c) => c !== "in-app").join(" & ");
      setNotifStatus({
        tone: "ok",
        text: channels
          ? `Test notification sent via ${channels} & in-app bell.`
          : "Test notification sent to in-app bell.",
        previewUrl: json.emailPreviewUrl,
      });
    }
  }

  const workspaceHref = profile?.role === "admin" ? "/client/admin" : "/client/board";

  async function handleLogout() {
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    clearDocsTree();
    router.replace("/client");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setErrorMsg("");
    setSuccessMsg("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedName.length < 2) {
      setErrorMsg("Name must be at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (showPasswordSection && (currentPassword || newPassword || confirmPassword)) {
      if (!currentPassword) {
        setErrorMsg("Enter your current password to set a new password.");
        return;
      }
      if (newPassword.length < 6) {
        setErrorMsg("New password must be at least 6 characters.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg("New passwords do not match.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        name: trimmedName,
        email: trimmedEmail,
      };
      if (showPasswordSection && newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        profile?: ProfileData;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setErrorMsg(json.error || "Failed to update profile");
        return;
      }
      setProfile(json.profile);
      setName(json.profile.name);
      setEmail(json.profile.email);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordSection(false);
      setSuccessMsg("Profile updated successfully.");
    } catch {
      setErrorMsg("Network error while updating profile.");
    } finally {
      setSaving(false);
    }
  }

  const hasChanges =
    Boolean(profile) &&
    (name.trim() !== profile?.name ||
      email.trim().toLowerCase() !== profile?.email.toLowerCase() ||
      (showPasswordSection && Boolean(newPassword || currentPassword)));

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#09090B]">
      {/* Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E4E4E7] bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href={workspaceHref} className="flex items-center gap-2.5 text-sm font-semibold text-[#09090B]">
            <BrandMark area="Profile" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={workspaceHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <ArrowLeft size={15} />
            Back to workspace
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#FFECEB] hover:text-[#C9372C]"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-[#E4E4E7] bg-white p-12 text-sm text-[#71717A]">
            <Loader2 size={18} className="mr-2 animate-spin" />
            Loading profile…
          </div>
        ) : !profile ? (
          <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#B91C1C]">
            {errorMsg || "Profile could not be loaded."}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_1px_3px_rgba(9,9,11,0.04)]">
            {/* Identity banner */}
            <div className="flex flex-wrap items-center gap-4 border-b border-[#E4E4E7] bg-[#FAFAFA]/70 px-6 py-6">
              <Avatar name={name.trim() || profile.name} size={56} className="ring-4 ring-white shadow-sm" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-lg font-semibold text-[#09090B]">
                    {name.trim() || profile.name}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      ROLE_BADGE[profile.role].cls
                    }`}
                  >
                    <Shield size={11} />
                    {ROLE_BADGE[profile.role].label}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm text-[#71717A]">{profile.email}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#71717A]">
                  <span>
                    Member since{" "}
                    {new Date(profile.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                  {profile.telegramConnected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F6FD] px-2 py-0.5 font-medium text-[#0284C7]">
                      <Send size={11} />
                      Telegram connected{profile.telegramUsername ? ` (${profile.telegramUsername})` : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5 px-6 py-6">
              {errorMsg && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm font-medium text-[#15803D]">
                  <Check size={16} />
                  {successMsg}
                </div>
              )}

              <div>
                <label htmlFor="profile-name" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#18181B]">
                  <UserIcon size={14} className="text-[#71717A]" />
                  Full name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSuccessMsg("");
                  }}
                  placeholder="Your full name"
                  className="h-10 w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 text-sm text-[#09090B] outline-none transition focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/10"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[#18181B]">
                  <Mail size={14} className="text-[#71717A]" />
                  Email address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSuccessMsg("");
                  }}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-xl border border-[#E4E4E7] bg-white px-3.5 text-sm text-[#09090B] outline-none transition focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/10"
                />
                <p className="mt-1.5 text-xs text-[#71717A]">
                  Used to sign in to your workspace.
                </p>
              </div>

              {/* Password section */}
              <div className="border-t border-[#F4F4F5] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordSection((v) => !v);
                    setErrorMsg("");
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#18181B] transition hover:text-[#2563EB]"
                >
                  <KeyRound size={15} className="text-[#71717A]" />
                  {showPasswordSection ? "Cancel password change" : "Change password"}
                </button>

                {showPasswordSection && (
                  <div className="mt-4 space-y-3.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
                    <div>
                      <label htmlFor="current-pw" className="mb-1 block text-xs font-medium text-[#52525B]">
                        Current password
                      </label>
                      <div className="relative">
                        <input
                          id="current-pw"
                          type={showCurrentPw ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white pr-10 pl-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPw((v) => !v)}
                          aria-label={showCurrentPw ? "Hide password" : "Show password"}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#71717A] hover:text-[#09090B]"
                        >
                          {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="new-pw" className="mb-1 block text-xs font-medium text-[#52525B]">
                          New password
                        </label>
                        <div className="relative">
                          <input
                            id="new-pw"
                            type={showNewPw ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="At least 6 characters"
                            className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white pr-10 pl-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPw((v) => !v)}
                            aria-label={showNewPw ? "Hide password" : "Show password"}
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#71717A] hover:text-[#09090B]"
                          >
                            {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label htmlFor="confirm-pw" className="mb-1 block text-xs font-medium text-[#52525B]">
                          Confirm new password
                        </label>
                        <input
                          id="confirm-pw"
                          type={showNewPw ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className="h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] outline-none focus:border-[#18181B]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#F4F4F5] pt-4">
                <Link
                  href={workspaceHref}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={saving || !hasChanges}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        )}

        {!loading && profile && (
          <div className="mt-6 space-y-6">
            {/* Notifications */}
            <section className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_1px_3px_rgba(9,9,11,0.04)]">
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <Bell size={16} className="text-[#71717A]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#09090B]">Notifications</h2>
                    <p className="text-xs text-[#71717A]">
                      Manage how you receive board updates, assignments, and comment alerts.
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[#F4F4F5] px-6">
                {/* Telegram */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F6FD] text-[#229ED9]">
                      <Send size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#09090B]">Telegram</p>
                        {notifSettings?.telegram.connected ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              notifSettings.prefs.telegram
                                ? "bg-[#F0FDF4] text-[#15803D]"
                                : "bg-[#FFFBEB] text-[#B45309]"
                            }`}
                          >
                            {notifSettings.prefs.telegram ? "Active" : "Paused"}
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
                            Not connected
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#71717A]">
                        {!notifSettings
                          ? "Loading Telegram status…"
                          : !notifSettings.channels.telegram
                            ? "Telegram bot is not configured on the server."
                            : notifSettings.telegram.connected
                              ? notifSettings.prefs.telegram
                                ? `Receiving alerts${notifSettings.telegram.username ? ` as ${notifSettings.telegram.username}` : ""}`
                                : "Notifications are paused — resume anytime"
                              : waitingTelegram
                                ? "Press Start in Telegram to complete linking…"
                                : "Connect Telegram to get instant mobile alerts"}
                      </p>
                    </div>
                  </div>

                  {notifSettings?.channels.telegram && (
                    <div className="flex flex-wrap items-center gap-2">
                      {notifSettings.telegram.connected ? (
                        <>
                          <button
                            type="button"
                            onClick={handleToggleTelegram}
                            disabled={notifBusy !== null}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#18181B] transition hover:bg-[#F4F4F5] disabled:opacity-50"
                          >
                            {notifBusy === "prefs" ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : notifSettings.prefs.telegram ? (
                              <Pause size={13} />
                            ) : (
                              <Play size={13} />
                            )}
                            {notifSettings.prefs.telegram ? "Pause" : "Resume"}
                          </button>
                          <button
                            type="button"
                            onClick={handleTestNotification}
                            disabled={notifBusy !== null}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#18181B] transition hover:bg-[#F4F4F5] disabled:opacity-50"
                          >
                            {notifBusy === "test" && <Loader2 size={13} className="animate-spin" />}
                            Send test
                          </button>
                          <button
                            type="button"
                            onClick={handleDisconnectTelegram}
                            disabled={notifBusy !== null}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 text-xs font-medium text-[#DC2626] transition hover:bg-[#FEF2F2] disabled:opacity-50"
                          >
                            {notifBusy === "telegram_unlink" ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Unlink size={13} />
                            )}
                            Disconnect
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={handleConnectTelegram}
                          disabled={notifBusy !== null}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#229ED9] px-3 text-xs font-semibold text-white transition hover:bg-[#1B8BC0] disabled:opacity-50"
                        >
                          {notifBusy === "telegram_link" || waitingTelegram ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Send size={13} />
                          )}
                          {waitingTelegram ? "Waiting…" : "Connect Telegram"}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Email */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
                      <Mail size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#09090B]">Email</p>
                        {!notifSettings?.channels.email ? (
                          <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
                            Not configured
                          </span>
                        ) : notifSettings.prefs.email !== false ? (
                          <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                            Paused
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#71717A]">
                        {!notifSettings?.channels.email
                          ? "Email delivery is not set up on the server yet."
                          : notifSettings.prefs.email !== false
                            ? `Delivering updates to ${profile.email}`
                            : "Email notifications are paused — resume anytime."}
                      </p>
                    </div>
                  </div>
                  {notifSettings?.channels.email && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleEmail}
                        disabled={notifBusy !== null}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#18181B] transition hover:bg-[#F4F4F5] disabled:opacity-50"
                      >
                        {notifBusy === "prefs" ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : notifSettings.prefs.email !== false ? (
                          <Pause size={13} />
                        ) : (
                          <Play size={13} />
                        )}
                        {notifSettings.prefs.email !== false ? "Pause" : "Resume"}
                      </button>
                      <button
                        type="button"
                        onClick={handleTestNotification}
                        disabled={notifBusy !== null}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs font-medium text-[#18181B] transition hover:bg-[#F4F4F5] disabled:opacity-50"
                      >
                        {notifBusy === "test" && <Loader2 size={13} className="animate-spin" />}
                        Send test
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {notifStatus && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-t px-6 py-3 text-xs font-medium ${
                    notifStatus.tone === "error"
                      ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                      : "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                  }`}
                >
                  <span>{notifStatus.text}</span>
                  {notifStatus.previewUrl && (
                    <a
                      href={notifStatus.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline hover:opacity-80"
                    >
                      Open Ethereal email preview
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
            </section>

            {/* Workspace boards */}
            <section className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_1px_3px_rgba(9,9,11,0.04)]">
              <div className="flex items-center gap-2.5 border-b border-[#E4E4E7] px-6 py-4">
                <FolderKanban size={16} className="text-[#71717A]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#09090B]">Workspace access</h2>
                  <p className="text-xs text-[#71717A]">
                    Boards assigned to your account.
                  </p>
                </div>
              </div>
              <div className="px-6 py-4">
                {!profile.boards || profile.boards.length === 0 ? (
                  <p className="text-xs text-[#71717A]">No boards assigned yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {profile.boards.map((b) => (
                      <Link
                        key={b.boardId}
                        href={
                          profile.role === "admin"
                            ? `/client/admin?tab=board&boardId=${encodeURIComponent(b.boardId)}`
                            : `/client/board?boardId=${encodeURIComponent(b.boardId)}`
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#18181B] transition hover:border-[#A1A1AA] hover:bg-white"
                      >
                        <span>{b.clientName}</span>
                        <ExternalLink size={12} className="text-[#71717A]" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
