"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { safeNextPath } from "@/lib/client-links";

/** Where to go after sign-in: the page that sent the user here (e.g. a shared issue link). */
function nextPath(): string | null {
  return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}

export default function ClientLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/login", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated) {
          router.replace(nextPath() ?? (data.user?.role === "admin" ? "/client/admin" : "/client/board"));
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { role?: string };
      };
      if (!res.ok) {
        setError(data.error || "Sign in failed. Please check your credentials.");
        setLoading(false);
        return;
      }
      setLoading(false);
      router.replace(nextPath() ?? (data.user?.role === "admin" ? "/client/admin" : "/client/board"));
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <section className="shell py-14 md:py-20">
      <div className="mx-auto max-w-md rounded-3xl border border-hair bg-paper p-7 shadow-(--shadow-ring) md:p-9">
        <p className="t-eyebrow text-mute text-center">Client Portal</p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight text-ink md:text-3xl text-center">
          Sign in to your board
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-graphite text-center">
          Track live progress, add requests to To do, and review every discussion in one place.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-graphite">
              Email address
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-graphite">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper transition hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 border-t border-hair pt-4 text-center text-xs text-graphite">
          Accounts and board access are managed by your administrator.
        </p>
      </div>
    </section>
  );
}
