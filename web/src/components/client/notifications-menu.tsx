"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRightLeft,
  Bell,
  BellRing,
  BookOpen,
  Check,
  CheckCheck,
  Loader2,
  Mail,
  MessageSquare,
  PlusCircle,
  Send,
  UserPlus,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { clsx } from "clsx";

interface Settings {
  prefs: { telegram: boolean; email?: boolean };
  telegram: { connected: boolean; username: string | null };
  channels: { telegram: boolean; email?: boolean };
  emailAddress?: string;
}

export interface FeedNotification {
  id: string;
  kind: "created" | "assigned" | "moved" | "comment" | "doc" | "test";
  pageId?: string;
  boardId: string | null;
  cardId: string | null;
  commentId: string | null;
  issueKey: string | null;
  cardTitle: string | null;
  boardName: string | null;
  headline: string;
  quote: string | null;
  actorName: string | null;
  createdAt: string;
  read: boolean;
}

interface Feed {
  items: FeedNotification[];
  unread: number;
}

/** How often the bell checks for new notifications while the tab is visible. */
const POLL_MS = 8000;

const KIND_STYLE: Record<FeedNotification["kind"], { icon: ReactNode; color: string; soft: string }> = {
  created: { icon: <PlusCircle size={15} />, color: "#7C3AED", soft: "#F5F3FF" },
  assigned: { icon: <UserPlus size={15} />, color: "#2563EB", soft: "#EFF6FF" },
  moved: { icon: <ArrowRightLeft size={15} />, color: "#D97706", soft: "#FFFBEB" },
  comment: { icon: <MessageSquare size={15} />, color: "#16A34A", soft: "#F0FDF4" },
  doc: { icon: <BookOpen size={15} />, color: "#0891B2", soft: "#ECFEFF" },
  test: { icon: <BellRing size={15} />, color: "#52525B", soft: "#F4F4F5" },
};

function timeAgo(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function Switch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        checked ? "bg-[#18181B]" : "bg-[#D4D4D8]"
      )}
    >
      <span
        className={clsx(
          "absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

export function NotificationsMenu({
  onOpenNotification,
}: {
  /** Opens the issue in place. Without it, the menu navigates to the issue's URL. */
  onOpenNotification?: (n: FeedNotification) => void | Promise<void>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [filter, setFilter] = useState<"all" | "unread">("unread");
  const [busy, setBusy] = useState<string | null>(null);
  const [waitingForTelegram, setWaitingForTelegram] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  // Newest notification time at first load; anything newer that is unread rings the bell.
  const [baseline, setBaseline] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const rootRef = useRef<HTMLDivElement>(null);

  const loadSettings = useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as Settings;
      setSettings(json);
      return json;
    }
    return null;
  }, []);

  const applyFeed = useCallback((next: Feed) => {
    setBaseline((b) => b ?? next.items[0]?.createdAt ?? "");
    setFeed(next);
    setNow(Date.now());
  }, []);

  const loadFeed = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/feed", { cache: "no-store" });
      if (res.ok) applyFeed((await res.json()) as Feed);
    } catch {
      // Offline or server restarting: the next poll will catch up.
    }
  }, [applyFeed]);

  // Keep the bell live: poll while the tab is visible, and refresh as soon as it comes back.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void loadFeed();
    };
    const first = window.setTimeout(() => void loadFeed(), 0);
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [loadFeed]);

  // Status messages fade out on their own.
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(null), message.tone === "error" ? 6000 : 3000);
    return () => window.clearTimeout(t);
  }, [message]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // After "Connect Telegram", check every few seconds until the bot confirms the link.
  useEffect(() => {
    if (!waitingForTelegram) return;
    const started = Date.now();
    const timer = window.setInterval(async () => {
      const next = await loadSettings();
      if (next?.telegram.connected) {
        setWaitingForTelegram(false);
        setMessage({ tone: "ok", text: "Telegram connected." });
      } else if (Date.now() - started > 3 * 60 * 1000) {
        setWaitingForTelegram(false);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [waitingForTelegram, loadSettings]);

  async function post(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action);
    setMessage(null);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage({ tone: "error", text: json.error || "Something went wrong" });
        return null;
      }
      return json;
    } catch {
      setMessage({ tone: "error", text: "Network error, please try again" });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function markRead(body: { ids: string[] } | { all: true }) {
    // Optimistic: update the badge right away.
    setFeed((f) => {
      if (!f) return f;
      const ids = "all" in body ? null : new Set(body.ids);
      let cleared = 0;
      const items = f.items.map((i) => {
        if (!i.read && (!ids || ids.has(i.id))) {
          cleared++;
          return { ...i, read: true };
        }
        return i;
      });
      return { items, unread: ids ? Math.max(0, f.unread - cleared) : 0 };
    });
    try {
      const res = await fetch("/api/notifications/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) applyFeed((await res.json()) as Feed);
    } catch {
      void loadFeed();
    }
  }

  async function updateFeed(body: Record<string, unknown>, optimistic: (f: Feed) => Feed) {
    setFeed((f) => (f ? optimistic(f) : f));
    try {
      const res = await fetch("/api/notifications/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) applyFeed((await res.json()) as Feed);
    } catch {
      void loadFeed();
    }
  }

  function dismiss(n: FeedNotification) {
    void updateFeed({ dismiss: [n.id] }, (f) => ({
      items: f.items.filter((i) => i.id !== n.id),
      unread: n.read ? f.unread : Math.max(0, f.unread - 1),
    }));
  }

  function clearRead() {
    void updateFeed({ clearRead: true }, (f) => ({ items: f.items.filter((i) => !i.read), unread: f.unread }));
  }

  async function openItem(n: FeedNotification) {
    if (!n.read) void markRead({ ids: [n.id] });
    if (!n.pageId && (!n.boardId || !n.cardId)) return;
    setOpen(false);
    if (onOpenNotification) {
      await onOpenNotification(n);
      return;
    }
    if (n.pageId) {
      window.location.assign(`/client/docs?page=${encodeURIComponent(n.pageId)}`);
      return;
    }
    const params = new URLSearchParams({ boardId: n.boardId ?? "", cardId: n.cardId ?? "" });
    if (n.commentId) params.set("commentId", n.commentId);
    const path = window.location.pathname.startsWith("/client/admin") ? "/client/admin" : "/client/board";
    router.push(`${path}?${params.toString()}`);
  }

  async function togglePref(channel: "telegram" | "email", value: boolean) {
    if (!settings) return;
    setSettings({ ...settings, prefs: { ...settings.prefs, [channel]: value } });
    const json = await post("prefs", { [channel]: value });
    if (json) setSettings(json as Settings);
    else void loadSettings();
  }

  async function connectTelegram() {
    // Open the tab synchronously so popup blockers allow it, then point it at the bot.
    const tab = window.open("about:blank", "_blank");
    const json = await post("telegram_link");
    if (json?.url) {
      if (tab) tab.location.href = json.url;
      else window.location.href = json.url;
      setWaitingForTelegram(true);
    } else {
      tab?.close();
    }
  }

  async function disconnectTelegram() {
    const json = await post("telegram_unlink");
    if (json) setSettings(json as Settings);
  }

  async function sendTest() {
    const json = (await post("test")) as {
      sent: string[];
      failed: string[];
      emailPreviewUrl?: string | null;
      emailError?: string | null;
    } | null;
    if (!json) return;
    void loadFeed();
    if (json.failed.length > 0) {
      const detail = json.emailError ? `: ${json.emailError}` : "";
      setMessage({
        tone: "error",
        text: `${json.failed.join(" & ")} failed${detail}`,
      });
    } else if (json.sent.includes("email") || json.sent.includes("telegram")) {
      const channels = json.sent.filter((c) => c !== "in-app").join(" + ");
      setMessage({
        tone: "ok",
        text: json.emailPreviewUrl ? `Test sent (${channels}) — preview logged` : `Test sent (${channels})`,
      });
    } else {
      setMessage({ tone: "ok", text: "Test sent to the bell" });
    }
  }

  const s = settings;
  const unread = feed?.unread ?? 0;
  const allItems = feed?.items ?? [];
  const unreadItems = allItems.filter((i) => !i.read);
  const readItems = allItems.filter((i) => i.read);
  const sections =
    filter === "unread"
      ? [{ key: "unread", label: null as string | null, items: unreadItems }]
      : [
          { key: "new", label: unreadItems.length > 0 ? "New" : null, items: unreadItems },
          { key: "earlier", label: "Earlier", items: readItems },
        ].filter((sec) => sec.items.length > 0);
  const newestUnread = unreadItems[0]?.createdAt ?? null;
  const ringFor = baseline !== null && newestUnread && newestUnread > baseline ? newestUnread : null;
  const isEmpty = sections.every((sec) => sec.items.length === 0);
  const telegramOn = Boolean(s && s.channels.telegram && s.telegram.connected && s.prefs.telegram);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            void loadFeed();
            void loadSettings();
          }
        }}
        title="Notifications"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className={clsx(
          "relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg transition",
          open ? "bg-[#F4F4F5] text-[#09090B]" : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
        )}
      >
        <motion.span
          key={ringFor ?? "idle"}
          className="flex"
          initial={false}
          animate={ringFor ? { rotate: [0, -16, 14, -10, 8, -4, 0] } : { rotate: 0 }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
        >
          <Bell size={18} />
        </motion.span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white tabular-nums"
            >
              {unread > 99 ? "99+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            role="dialog"
            aria-label="Notifications"
            className="fixed inset-x-3 top-[3.75rem] z-50 flex max-h-[calc(100dvh-4.5rem)] origin-top flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white text-left shadow-xl shadow-black/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:max-h-[min(600px,calc(100dvh-5rem))] sm:w-[380px] sm:origin-top-right"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3">
              <div className="flex items-center gap-2">
                <p className="text-[15px] font-semibold text-[#09090B]">Notifications</p>
                {unread > 0 && (
                  <span className="rounded-full bg-[#FEF2F2] px-1.5 py-0.5 text-[11px] font-semibold text-[#DC2626] tabular-nums">
                    {unread} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => markRead({ all: true })}
                  disabled={unread === 0}
                  title="Mark all as read"
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CheckCheck size={14} />
                  <span className="hidden sm:inline">Mark all read</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Filter */}
            <div className="flex gap-1 border-b border-[#F4F4F5] px-3 py-2">
              {(
                [
                  { id: "unread", label: "Unread", count: unread },
                  { id: "all", label: "All", count: 0 },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={clsx(
                    "flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition",
                    filter === f.id ? "bg-[#18181B] text-white" : "text-[#52525B] hover:bg-[#F4F4F5]"
                  )}
                >
                  {f.label}
                  {f.count > 0 && (
                    <span
                      className={clsx(
                        "rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                        filter === f.id ? "bg-white/20 text-white" : "bg-[#F4F4F5] text-[#52525B]"
                      )}
                    >
                      {f.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Feed */}
            <div className="max-h-[420px] min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
              {!feed ? (
                <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-[#71717A]">
                  <Loader2 size={16} className="animate-spin" /> Loading…
                </div>
              ) : isEmpty ? (
                <div className="flex flex-col items-center gap-1.5 px-6 py-10 text-center">
                  <span className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-[#F0FDF4] text-[#16A34A]">
                    {filter === "unread" ? <CheckCheck size={18} /> : <Bell size={18} />}
                  </span>
                  <p className="text-sm font-medium text-[#09090B]">
                    {filter === "unread" ? "You're all caught up" : "No notifications yet"}
                  </p>
                  <p className="text-xs leading-relaxed text-[#71717A]">
                    {filter === "unread"
                      ? "New activity on your issues will show up here."
                      : "Assignments, comments, replies and status changes on your issues will show up here."}
                  </p>
                  {filter === "unread" && readItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilter("all")}
                      className="mt-2 cursor-pointer text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      View earlier notifications
                    </button>
                  )}
                </div>
              ) : (
                sections.map((sec) => (
                  <section key={sec.key}>
                    {sec.label && (
                      <div className="sticky top-0 z-10 flex items-center justify-between bg-white/95 px-4 pb-1 pt-2.5 backdrop-blur">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                          {sec.label}
                        </span>
                        {sec.key === "earlier" && (
                          <button
                            type="button"
                            onClick={clearRead}
                            className="cursor-pointer text-[11px] font-medium text-[#71717A] transition hover:text-[#DC2626]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    )}
                    <ul>
                      <AnimatePresence initial={false}>
                        {sec.items.map((n) => {
                          const st = KIND_STYLE[n.kind] ?? KIND_STYLE.test;
                          const clickable = Boolean(n.pageId || (n.boardId && n.cardId));
                          return (
                            <motion.li
                              key={n.id}
                              layout
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0, x: 24 }}
                              transition={{ duration: 0.2, ease: "easeOut" }}
                              className="group relative overflow-hidden border-b border-[#F4F4F5] last:border-b-0"
                            >
                              <button
                                type="button"
                                onClick={() => openItem(n)}
                                className={clsx(
                                  "flex w-full gap-3 py-3 pl-4 pr-16 text-left transition",
                                  clickable ? "cursor-pointer hover:bg-[#FAFAFA]" : "cursor-default",
                                  !n.read && "bg-[#F8FAFF] hover:bg-[#F1F5FE]"
                                )}
                              >
                                {!n.read && (
                                  <span className="absolute inset-y-0 left-0 w-0.5 bg-[#2563EB]" aria-hidden />
                                )}
                                <span
                                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                                  style={{ background: st.soft, color: st.color }}
                                >
                                  {st.icon}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span
                                    className={clsx(
                                      "block text-[13px] leading-snug",
                                      n.read ? "text-[#52525B]" : "font-medium text-[#09090B]"
                                    )}
                                  >
                                    {n.headline}
                                  </span>
                                  {n.cardTitle && (
                                    <span className="mt-0.5 block truncate text-xs text-[#09090B]">
                                      {n.issueKey && (
                                        <span className="mr-1 font-mono text-[11px] font-semibold text-[#71717A]">
                                          {n.issueKey}
                                        </span>
                                      )}
                                      {n.cardTitle}
                                    </span>
                                  )}
                                  {n.quote && (
                                    <span className="mt-1 line-clamp-2 border-l-2 border-[#E4E4E7] pl-2 text-xs text-[#52525B]">
                                      {n.quote}
                                    </span>
                                  )}
                                  <span className="mt-1 block text-[11px] text-[#A1A1AA]">
                                    {n.boardName ? `${n.boardName} · ` : ""}
                                    {timeAgo(n.createdAt, now)}
                                  </span>
                                </span>
                              </button>

                              {/* Row actions: always visible on touch, on hover with a mouse */}
                              <div className="absolute right-2 top-2.5 flex items-center gap-0.5 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                                {!n.read && (
                                  <button
                                    type="button"
                                    onClick={() => markRead({ ids: [n.id] })}
                                    title="Mark as read"
                                    aria-label="Mark as read"
                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#71717A] transition hover:bg-white hover:text-[#16A34A] hover:shadow-sm"
                                  >
                                    <Check size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => dismiss(n)}
                                  title="Remove"
                                  aria-label="Remove notification"
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#71717A] transition hover:bg-white hover:text-[#DC2626] hover:shadow-sm"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </motion.li>
                          );
                        })}
                      </AnimatePresence>
                    </ul>
                  </section>
                ))
              )}
            </div>

            {/* Email + Telegram */}
            <div className="space-y-3 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3">
              {!s ? (
                <div className="flex items-center gap-2 text-xs text-[#71717A]">
                  <Loader2 size={13} className="animate-spin" /> Loading notification settings…
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#EEF2FF] text-[#4F46E5]">
                      <Mail size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#09090B]">Email</p>
                      <p className="truncate text-xs text-[#71717A]">
                        {!s.channels.email
                          ? "Not set up on the server yet"
                          : s.emailAddress
                            ? `Sending to ${s.emailAddress}`
                            : "Enabled for board updates"}
                      </p>
                    </div>
                    {s.channels.email && (
                      <Switch
                        label="Email notifications"
                        checked={s.prefs.email !== false}
                        disabled={busy === "prefs"}
                        onChange={(v) => void togglePref("email", v)}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#E6F6FD] text-[#229ED9]">
                      <Send size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#09090B]">Telegram</p>
                      <p className="truncate text-xs text-[#71717A]">
                        {!s.channels.telegram
                          ? "Not set up on the server yet"
                          : s.telegram.connected
                            ? `Connected${s.telegram.username ? ` as ${s.telegram.username}` : ""}`
                            : waitingForTelegram
                              ? "Press Start in Telegram to finish…"
                              : "Also get these on your phone"}
                      </p>
                    </div>
                    {s.channels.telegram && s.telegram.connected ? (
                      <Switch
                        label="Telegram notifications"
                        checked={s.prefs.telegram}
                        disabled={busy === "prefs"}
                        onChange={(v) => void togglePref("telegram", v)}
                      />
                    ) : s.channels.telegram ? (
                      <button
                        type="button"
                        onClick={connectTelegram}
                        disabled={busy !== null}
                        className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#229ED9] px-3 text-xs font-semibold text-white transition hover:bg-[#1B8BC0] disabled:opacity-60"
                      >
                        {busy === "telegram_link" || waitingForTelegram ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Send size={13} />
                        )}
                        {waitingForTelegram ? "Waiting…" : "Connect"}
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    <p
                      className={clsx(
                        "min-w-0 flex-1 text-xs",
                        !message ? "text-[#71717A]" : message.tone === "error" ? "text-[#DC2626]" : "text-[#16A34A]"
                      )}
                      aria-live="polite"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={message ? message.text : telegramOn ? "on" : "off"}
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -3 }}
                          transition={{ duration: 0.15 }}
                          className="inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          {message ? (
                            <>
                              {message.tone === "ok" && <Check size={13} />}
                              {message.text}
                            </>
                          ) : telegramOn ? (
                            "Bell + Telegram on"
                          ) : (
                            "Bell only"
                          )}
                        </motion.span>
                      </AnimatePresence>
                    </p>
                    <div className="flex shrink-0 items-center gap-2">
                      {s.telegram.connected && (
                        <button
                          type="button"
                          onClick={disconnectTelegram}
                          disabled={busy !== null}
                          className="cursor-pointer text-xs font-medium text-[#71717A] transition hover:text-[#DC2626] disabled:opacity-50"
                        >
                          Disconnect
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={sendTest}
                        disabled={busy !== null}
                        className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busy === "test" && <Loader2 size={13} className="animate-spin" />}
                        Send test
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
