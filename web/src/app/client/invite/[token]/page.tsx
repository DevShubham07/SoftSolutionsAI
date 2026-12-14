"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Users } from "lucide-react";

interface InviteInfo {
  boardId: string;
  boardName: string;
  email: string | null;
  invitedByName: string;
  expiresAt: string;
}

interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member" | "client";
}

export default function BoardInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-sm text-slate-500">
          Loading invite…
        </div>
      }
    >
      <BoardInviteContent />
    </Suspense>
  );
}

function BoardInviteContent() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token || "";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [mode, setMode] = useState<"signup" | "login">("signup");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!token) return;
    fetch(`/api/invite/${encodeURIComponent(token)}`, { credentials: "same-origin" })
      .then(async (res) => {
        const data = (await res.json()) as {
          error?: string;
          invite?: InviteInfo;
          currentUser?: CurrentUser | null;
        };
        if (!res.ok || !data.invite) {
          setLoadError(data.error || "This invite link is invalid or has expired.");
        } else {
          setInvite(data.invite);
          setCurrentUser(data.currentUser || null);
          if (data.invite.email) setEmail(data.invite.email);
        }
      })
      .catch(() => setLoadError("Could not verify this invite link."))
      .finally(() => setLoading(false));
  }, [token]);

  async function acceptLoggedIn() {
    if (!invite) return;
    setFormError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invite/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ mode: "accept" }),
      });
      const data = (await res.json()) as { error?: string; boardId?: string };
      if (!res.ok) {
        setFormError(data.error || "Could not join board.");
        setSubmitting(false);
        return;
      }
      const dest =
        currentUser?.role === "admin"
          ? `/client/admin?boardId=${encodeURIComponent(data.boardId || invite.boardId)}`
          : `/client/board?boardId=${encodeURIComponent(data.boardId || invite.boardId)}`;
      router.replace(dest);
    } catch {
      setFormError("Network error while joining board.");
      setSubmitting(false);
    }
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!invite) return;
    setFormError("");

    if (mode === "signup" && !name.trim()) {
      setFormError("Please enter your name.");
      return;
    }
    if (!email.trim() || !password) {
      setFormError("Email and password are required.");
      return;
    }
    if (mode === "signup" && password.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/invite/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          mode,
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json()) as { error?: string; boardId?: string; role?: "admin" | "member" | "client" };
      if (!res.ok) {
        setFormError(data.error || "Could not join board.");
        setSubmitting(false);
        return;
      }
      const dest =
        data.role === "admin"
          ? `/client/admin?boardId=${encodeURIComponent(data.boardId || invite.boardId)}`
          : `/client/board?boardId=${encodeURIComponent(data.boardId || invite.boardId)}`;
      router.replace(dest);
    } catch {
      setFormError("Network error while joining board.");
      setSubmitting(false);
    }
  }

  async function switchAccount() {
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" }).catch(() => null);
    setCurrentUser(null);
    setFormError("");
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center px-4 py-12 text-[#0f172a]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-7">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-8 h-8 rounded-lg bg-[#0f172a] text-white flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">SoftSolutionsAI · Board Invite</p>
            <h1 className="text-base font-semibold text-slate-900">
              {loading ? "Checking invite…" : invite ? invite.boardName : "Invite unavailable"}
            </h1>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Validating invite link…
          </div>
        ) : loadError || !invite ? (
          <div className="space-y-4">
            <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
              {loadError || "Invite not found."}
            </p>
            <Link
              href="/client"
              className="inline-flex items-center justify-center w-full h-10 rounded-lg bg-[#0f172a] text-white text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              Go to Client Portal
            </Link>
          </div>
        ) : currentUser ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-1">
              <p className="text-slate-600">
                <span className="font-medium text-slate-900">{invite.invitedByName}</span> invited you to join{" "}
                <span className="font-medium text-slate-900">{invite.boardName}</span> as a member.
              </p>
              <p className="text-xs text-slate-500 pt-1">
                Signed in as <span className="font-medium text-slate-700">{currentUser.name}</span> ({currentUser.email})
              </p>
            </div>

            {formError && (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <button
              type="button"
              onClick={acceptLoggedIn}
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-[#0f172a] text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Joining board…
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Accept & Open Board
                </>
              )}
            </button>

            <button
              type="button"
              onClick={switchAccount}
              className="w-full text-xs text-slate-500 hover:text-slate-800 py-1 transition-colors"
            >
              Use a different account
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              <span className="font-medium text-slate-900">{invite.invitedByName}</span> invited you to join{" "}
              <span className="font-medium text-slate-900">{invite.boardName}</span>.
            </p>

            <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setFormError("");
                }}
                className={`py-1.5 rounded-md transition-colors ${
                  mode === "signup" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setFormError("");
                }}
                className={`py-1.5 rounded-md transition-colors ${
                  mode === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign in
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={Boolean(invite.email)}
                  placeholder="you@company.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 6 characters" : "Enter your password"}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  required
                />
              </div>

              {formError && (
                <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-lg bg-[#0f172a] text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Joining…
                  </>
                ) : (
                  <>
                    {mode === "signup" ? "Create account & Join" : "Sign in & Join"}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
