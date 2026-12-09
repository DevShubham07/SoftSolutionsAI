"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, Loader2, Mail, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { clsx } from "clsx";

interface Settings {
  email: string;
  prefs: { email: boolean; telegram: boolean };
  telegram: { connected: boolean; username: string | null };
  channels: { email: boolean; telegram: boolean };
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
        checked ? "bg-[#0C66E4]" : "bg-[#C1C7D0]"
      )}
    >
      <span
        className={clsx(
          "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [waitingForTelegram, setWaitingForTelegram] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as Settings;
      setSettings(json);
      return json;
    }
    return null;
  }, []);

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
      const next = await load();
      if (next?.telegram.connected) {
        setWaitingForTelegram(false);
        setMessage({ tone: "ok", text: "Telegram connected." });
      } else if (Date.now() - started > 3 * 60 * 1000) {
        setWaitingForTelegram(false);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [waitingForTelegram, load]);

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

  async function togglePref(key: "email" | "telegram", value: boolean) {
    if (!settings) return;
    setSettings({ ...settings, prefs: { ...settings.prefs, [key]: value } });
    const json = await post("prefs", { [key]: value });
    if (json) setSettings(json as Settings);
    else void load();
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
    const json = (await post("test")) as { sent: string[]; failed: string[] } | null;
    if (!json) return;
    if (json.failed.length > 0) {
      setMessage({ tone: "error", text: `Couldn't deliver to ${json.failed.join(" and ")}. Check the server settings.` });
    } else if (json.sent.length === 0) {
      setMessage({ tone: "error", text: "Nothing to send to: turn on a channel first." });
    } else {
      setMessage({ tone: "ok", text: `Test sent by ${json.sent.join(" and ")}.` });
    }
  }

  const s = settings;
  const nothingConfigured = s && !s.channels.email && !s.channels.telegram;
  const anyActive =
    s && ((s.channels.email && s.prefs.email) || (s.channels.telegram && s.prefs.telegram && s.telegram.connected));

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void load();
        }}
        title="Notifications"
        aria-label="Notification settings"
        aria-expanded={open}
        className={clsx(
          "flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg transition",
          open ? "bg-[#E9F2FF] text-[#0C66E4]" : "text-[#44546F] hover:bg-[#F1F2F4]"
        )}
      >
        <Bell size={18} />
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
            className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] origin-top-right rounded-lg border border-[#DCDFE4] bg-white text-left shadow-xl shadow-[#091E42]/15"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#DCDFE4] px-4 py-3">
              <div>
                <p className="text-[15px] font-semibold text-[#172B4D]">Notifications</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#626F86]">
                  You&apos;re told when an issue is assigned to you, someone comments or replies, or an issue you
                  follow changes status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="-mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-[#626F86] hover:bg-[#F1F2F4]"
              >
                <X size={16} />
              </button>
            </div>

            {!s ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-[#626F86]">
                <Loader2 size={16} className="animate-spin" /> Loading…
              </div>
            ) : (
              <div className="divide-y divide-[#F1F2F4]">
                {/* Email */}
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#E9F2FF] text-[#0C66E4]">
                    <Mail size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#172B4D]">Email</p>
                    <p className="truncate text-xs text-[#626F86]">
                      {s.channels.email ? s.email : "Not set up on the server yet"}
                    </p>
                  </div>
                  <Switch
                    label="Email notifications"
                    checked={s.channels.email && s.prefs.email}
                    disabled={!s.channels.email || busy === "prefs"}
                    onChange={(v) => togglePref("email", v)}
                  />
                </div>

                {/* Telegram */}
                <div className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#E6F6FD] text-[#229ED9]">
                      <Send size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#172B4D]">Telegram</p>
                      <p className="truncate text-xs text-[#626F86]">
                        {!s.channels.telegram
                          ? "Not set up on the server yet"
                          : s.telegram.connected
                            ? `Connected${s.telegram.username ? ` as ${s.telegram.username}` : ""}`
                            : waitingForTelegram
                              ? "Press Start in Telegram to finish…"
                              : "Not connected"}
                      </p>
                    </div>
                    {s.channels.telegram && s.telegram.connected && (
                      <Switch
                        label="Telegram notifications"
                        checked={s.prefs.telegram}
                        disabled={busy === "prefs"}
                        onChange={(v) => togglePref("telegram", v)}
                      />
                    )}
                  </div>

                  {s.channels.telegram && (
                    <div className="mt-2.5 flex items-center gap-2 pl-12">
                      {s.telegram.connected ? (
                        <button
                          type="button"
                          onClick={disconnectTelegram}
                          disabled={busy !== null}
                          className="cursor-pointer text-xs font-semibold text-[#626F86] hover:text-[#C9372C] disabled:opacity-50"
                        >
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={connectTelegram}
                          disabled={busy !== null}
                          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-[#229ED9] px-3 text-xs font-semibold text-white transition hover:bg-[#1B8BC0] disabled:opacity-60"
                        >
                          {busy === "telegram_link" || waitingForTelegram ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Send size={13} />
                          )}
                          {waitingForTelegram ? "Waiting for Telegram…" : "Connect Telegram"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {s && (
              <div className="flex items-center justify-between gap-3 rounded-b-lg border-t border-[#DCDFE4] bg-[#F7F8F9] px-4 py-2.5">
                <p
                  className={clsx(
                    "min-w-0 flex-1 text-xs",
                    !message ? "text-[#626F86]" : message.tone === "error" ? "text-[#AE2E24]" : "text-[#216E4E]"
                  )}
                  aria-live="polite"
                >
                  {message ? (
                    <span className="inline-flex items-center gap-1">
                      {message.tone === "ok" && <Check size={13} />}
                      {message.text}
                    </span>
                  ) : nothingConfigured ? (
                    "Ask your admin to set up email or Telegram."
                  ) : anyActive ? (
                    "Notifications are on."
                  ) : (
                    "All notifications are off."
                  )}
                </p>
                <button
                  type="button"
                  onClick={sendTest}
                  disabled={!anyActive || busy !== null}
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#DCDFE4] bg-white px-2.5 text-xs font-semibold text-[#44546F] transition hover:bg-[#F1F2F4] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "test" && <Loader2 size={13} className="animate-spin" />}
                  Send test
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
