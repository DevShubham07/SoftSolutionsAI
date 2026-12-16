"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Info, KeyRound, Loader2, Plus, Terminal, Trash2, X } from "lucide-react";
import { ClaudeLogo } from "@/components/client/claude-logo";

interface ApiTokenItem {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string | null;
}

interface ClaudeMcpModalProps {
  onClose: () => void;
}

export function ClaudeMcpModal({ onClose }: ClaudeMcpModalProps) {
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("Claude Desktop / Code");
  const [mcpUrl, setMcpUrl] = useState("");
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [newRawToken, setNewRawToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadTokens = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/mcp/tokens", { credentials: "same-origin" });
      const data = (await res.json()) as { mcpUrl?: string; tokens?: ApiTokenItem[]; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not load API tokens.");
      } else {
        setMcpUrl(data.mcpUrl || `${window.location.origin}/api/mcp`);
        setTokens(data.tokens || []);
      }
    } catch {
      setError("Network error while loading MCP settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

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

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/mcp/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ label }),
      });
      const data = (await res.json()) as {
        token?: string;
        mcpUrl?: string;
        record?: ApiTokenItem;
        error?: string;
      };
      if (!res.ok || !data.token || !data.record) {
        setError(data.error || "Could not generate token.");
      } else {
        setNewRawToken(data.token);
        if (data.mcpUrl) setMcpUrl(data.mcpUrl);
        setTokens((prev) => [data.record!, ...prev]);
      }
    } catch {
      setError("Network error while generating token.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    setError("");
    const res = await fetch("/api/mcp/tokens", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== id));
    }
  }

  const displayToken = newRawToken || "<YOUR_API_TOKEN>";
  const claudeCodeCmd = `claude mcp add --transport http softsolutionsai "${mcpUrl}" --header "Authorization: Bearer ${displayToken}"`;
  // Claude Desktop's config file only starts local programs, so the `mcp-remote` bridge
  // connects it to this HTTP server and adds the token header.
  const isPlainHttp = mcpUrl.startsWith("http://");
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(mcpUrl);
  const desktopConfig = JSON.stringify(
    {
      mcpServers: {
        softsolutionsai: {
          command: "npx",
          args: [
            "-y",
            "mcp-remote",
            mcpUrl,
            "--header",
            "Authorization:${AUTH_HEADER}",
            ...(isPlainHttp && !isLocal ? ["--allow-http"] : []),
          ],
          env: { AUTH_HEADER: `Bearer ${displayToken}` },
        },
      },
    },
    null,
    2
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[#E4E4E7] bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF9F5] border border-[#E4E4E7]">
              <ClaudeLogo size={17} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#09090B]">Connect Claude</h2>
              <p className="text-xs text-[#71717A]">Ask Claude about your boards and let it work on issues</p>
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

        {/* data-lenis-prevent: the page's smooth-scroll library otherwise swallows the mouse wheel here. */}
        <div data-lenis-prevent className="max-h-[78vh] overflow-y-auto overscroll-contain p-5 space-y-5">
          {/* What it does */}
          <div className="space-y-2">
            <p className="text-[13px] leading-relaxed text-[#52525B]">
              Connect Claude once, then talk to it about your boards in plain language. Claude reads the live data,
              so answers are always up to date.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-[#EDEDF0] p-3">
                <p className="text-xs font-semibold text-[#18181B]">Ask about the dashboard</p>
                <p className="mt-1 text-[11.5px] italic text-[#71717A]">
                  &ldquo;Give me a status report on the SoftSolutionsAI dashboard&rdquo;
                </p>
                <p className="mt-0.5 text-[11.5px] italic text-[#71717A]">&ldquo;What&apos;s overdue this week?&rdquo;</p>
              </div>
              <div className="rounded-xl border border-[#EDEDF0] p-3">
                <p className="text-xs font-semibold text-[#18181B]">Work on an issue</p>
                <p className="mt-1 text-[11.5px] italic text-[#71717A]">&ldquo;Work on SOFT-2&rdquo;</p>
                <p className="mt-0.5 text-[11.5px] text-[#A1A1AA]">
                  Claude loads the issue, explains it, suggests a plan and starts.
                </p>
              </div>
            </div>
          </div>

          {/* Generate token */}
          <form onSubmit={handleGenerate} className="space-y-2">
            <label className="block text-xs font-semibold text-[#09090B]">1. Create your personal token</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Token label (e.g. Manager Claude Desktop)"
                  maxLength={50}
                  className="h-9 w-full rounded-lg border border-[#E4E4E7] pl-8 pr-3 text-sm text-[#09090B] focus:border-[#18181B] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-sm font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
              >
                {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Generate token
              </button>
            </div>
          </form>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          )}

          {newRawToken && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-emerald-900">
                Copy your token now — it won&apos;t be shown again:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-md bg-white px-2.5 py-1.5 text-xs font-mono text-emerald-950 border border-emerald-200">
                  {newRawToken}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(newRawToken, "raw-token")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
                >
                  {copiedKey === "raw-token" ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === "raw-token" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          {/* Claude Desktop / JSON config */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#09090B]">2. Connect the Claude Desktop app</span>
              <button
                type="button"
                onClick={() => copyText(desktopConfig, "json-cfg")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] px-2 py-1 text-[11px] font-medium text-[#09090B] hover:bg-[#F4F4F5]"
              >
                {copiedKey === "json-cfg" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                {copiedKey === "json-cfg" ? "Copied" : "Copy JSON"}
              </button>
            </div>
            <ol className="list-decimal space-y-1 pl-4 text-[11.5px] leading-relaxed text-[#52525B]">
              <li>
                Install <span className="font-medium text-[#18181B]">Node.js</span> (LTS) if it isn&apos;t
                installed. The bridge runs with <code className="font-mono">npx</code>.
              </li>
              <li>
                In Claude Desktop open <span className="font-medium text-[#18181B]">Settings → Developer → Edit Config</span>.
                That opens <code className="font-mono">claude_desktop_config.json</code>.
              </li>
              <li>
                Paste the JSON below. If the file already has <code className="font-mono">mcpServers</code>, add
                only the <code className="font-mono">softsolutionsai</code> entry inside it.
              </li>
              <li>Quit Claude Desktop completely (also from the tray / menu bar) and open it again.</li>
              <li>
                Start a new chat and try one of the examples above. The first time, Claude asks permission to use
                the SoftSolutionsAI tools: allow it.
              </li>
            </ol>
            <pre className="overflow-x-auto rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-[11px] font-mono text-[#27272A]">
              {desktopConfig}
            </pre>
            {isLocal && (
              <p className="text-[11px] text-[#A1A1AA]">
                This address only works on this computer while the app is running. Use the live site&apos;s
                address once it&apos;s deployed.
              </p>
            )}
          </div>

          {/* Claude Code CLI */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B]">
                <Terminal size={13} /> 3. Claude Code (optional, for developers)
              </span>
              <button
                type="button"
                onClick={() => copyText(claudeCodeCmd, "cli-cmd")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] px-2 py-1 text-[11px] font-medium text-[#09090B] hover:bg-[#F4F4F5]"
              >
                {copiedKey === "cli-cmd" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                {copiedKey === "cli-cmd" ? "Copied" : "Copy command"}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-[11px] font-mono text-[#27272A]">
              {claudeCodeCmd}
            </pre>
          </div>

          {/* Good to know */}
          <div className="space-y-2 rounded-xl border border-[#EDEDF0] bg-[#FAFAFA] p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
              <Info size={13} className="text-[#71717A]" /> Good to know
            </p>
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[#52525B]">
              <li>
                <span className="font-medium text-[#18181B]">Claude → Ask Claude</span> on an issue opens Claude in your
                browser with the issue already written in. It can&apos;t open the desktop app directly: there, just type
                &ldquo;Work on SOFT-2&rdquo; (or use <span className="font-medium text-[#18181B]">Copy context</span> and
                paste).
              </li>
              <li>
                Claude is told to explain its plan and ask you before it moves an issue or posts a comment. Read
                what it proposes before you say yes.
              </li>
              <li>
                Create the token on the same site address you&apos;ll connect to. Claude can only reach that address
                if your computer can open it in a browser.
              </li>
              <li>
                The token works like a password for your account. Don&apos;t share it. If it&apos;s lost, delete it
                below and create a new one.
              </li>
              <li>Admins and team members can connect Claude. Team members only reach the boards they&apos;re on.</li>
            </ul>
          </div>

          {/* Active tokens */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#71717A]">
              Active API tokens ({tokens.length})
            </p>
            {loading ? (
              <div className="flex items-center gap-2 py-3 text-xs text-[#71717A]">
                <Loader2 size={14} className="animate-spin" /> Loading tokens…
              </div>
            ) : tokens.length === 0 ? (
              <p className="text-xs text-[#71717A]">No API tokens generated yet.</p>
            ) : (
              <div className="divide-y divide-[#F4F4F5] rounded-xl border border-[#E4E4E7]">
                {tokens.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#09090B]">{t.label}</p>
                      <p className="text-[11px] text-[#71717A] font-mono">
                        {t.prefix}… · created {new Date(t.createdAt).toLocaleDateString()}
                        {t.lastUsedAt ? ` · last used ${new Date(t.lastUsedAt).toLocaleDateString()}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevoke(t.id)}
                      title="Revoke token"
                      className="cursor-pointer rounded-md p-1.5 text-[#71717A] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
