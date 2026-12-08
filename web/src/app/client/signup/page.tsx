"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

export default function ClientSignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/login", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated) {
          router.replace(data.user?.role === "admin" ? "/client/admin" : "/client/board");
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!name.trim() || !company.trim() || !email.trim() || !password) {
      setError("Please fill in all required fields.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        setLoading(false);
        return;
      }
      setLoading(false);
      router.push("/client/board");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <section className="shell py-12 md:py-16">
      <div className="mx-auto max-w-md rounded-3xl border border-hair bg-paper p-7 shadow-(--shadow-ring) md:p-9">
        <p className="t-eyebrow text-mute text-center">Client Portal</p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight text-ink md:text-3xl text-center">
          Create your client board
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-graphite text-center">
          Set up a private project board to collaborate directly with the SoftSolutionsAI team.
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
            <label htmlFor="name" className="mb-1.5 block text-xs font-medium text-graphite">
              Your name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="First Name & Last Name "
              autoComplete="name"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <div>
            <label htmlFor="company" className="mb-1.5 block text-xs font-medium text-graphite">
              Company or project name
            </label>
            <input
              id="company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Your Company or Project Name"
              autoComplete="organization"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-graphite">
              Work email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@company.com"
              autoComplete="email"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-graphite">
              Password (minimum 6 characters)
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              autoComplete="new-password"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-xs font-medium text-graphite"
            >
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Please Repeat your password"
              autoComplete="new-password"
              required
              className="w-full rounded-xl border border-hair bg-stone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:bg-paper"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper transition hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating your board..." : "Create account & open board"}
          </button>
        </form>

        <p className="mt-6 border-t border-hair pt-4 text-center text-sm text-graphite">
          Already have an account?{" "}
          <Link href="/client" className="font-medium text-accent-ink hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
