"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Code2, Copy, ExternalLink, KeyRound, Monitor } from "lucide-react";
import { ClaudeLogo } from "@/components/client/claude-logo";
import {
  CLAUDE_APP_URI,
  buildClaudeChatUrl,
  buildClaudeCodeUrl,
} from "@/lib/claude-prompt";

interface OpenInClaudeMenuProps {
  getPrompt: () => string;
  compact?: boolean;
  label?: string;
  onOpenMcp?: () => void;
}

export function OpenInClaudeMenu({
  getPrompt,
  compact = false,
  label = "Claude",
  onOpenMcp,
}: OpenInClaudeMenuProps) {
  const [open, setOpen] = useState(false);
  const [copiedState, setCopiedState] = useState<"chat" | "md" | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function openClaudeApp() {
    window.location.href = CLAUDE_APP_URI;
    setOpen(false);
  }

  function openClaudeCode() {
    const prompt = getPrompt();
    window.open(buildClaudeCodeUrl(prompt), "_blank", "noopener,noreferrer");
    setOpen(false);
  }

  function openClaudeChat() {
    const prompt = getPrompt();
    window.open(buildClaudeChatUrl(prompt), "_blank", "noopener,noreferrer");
    setOpen(false);
  }

  async function copyMarkdownOnly() {
    const prompt = getPrompt();
    await navigator.clipboard?.writeText(prompt).catch(() => null);
    setCopiedState("md");
    setTimeout(() => setCopiedState(null), 2000);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Claude actions & MCP"
        className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E4E7] bg-white font-medium text-[#09090B] transition hover:bg-[#FAFAFA] ${
          compact ? "h-8 px-2.5 text-xs" : "h-10 px-3 text-sm"
        }`}
      >
        <ClaudeLogo size={compact ? 14 : 15} className="shrink-0" />
        <span className={compact ? "hidden sm:inline" : "hidden lg:inline"}>
          {copiedState === "md" ? "Copied" : label}
        </span>
        <ChevronDown size={13} className="shrink-0 text-[#71717A]" />
      </button>

      {open && (
        <div className="fixed inset-x-3 top-[3.75rem] z-50 rounded-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-1.5 sm:w-68 border border-[#E4E4E7] bg-white p-1.5 shadow-lg">
          <button
            type="button"
            onClick={openClaudeApp}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <Monitor size={14} className="shrink-0 text-[#D97757]" />
            <div className="min-w-0 flex-1">
              <p>Claude Desktop App</p>
              <p className="text-[11px] font-normal text-[#71717A]">Launches app (use MCP to fetch task)</p>
            </div>
            <ExternalLink size={12} className="shrink-0 text-[#A1A1AA]" />
          </button>

          <button
            type="button"
            onClick={openClaudeCode}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <Code2 size={14} className="shrink-0 text-[#52525B]" />
            <div className="min-w-0 flex-1">
              <p>Claude Code (Web)</p>
              <p className="text-[11px] font-normal text-[#71717A]">Prefills prompt on claude.ai/code</p>
            </div>
            <ExternalLink size={12} className="shrink-0 text-[#A1A1AA]" />
          </button>

          <button
            type="button"
            onClick={openClaudeChat}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <ClaudeLogo size={14} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p>Claude.ai (Web)</p>
              <p className="text-[11px] font-normal text-[#71717A]">Opens claude.ai/new?q=…</p>
            </div>
            <ExternalLink size={12} className="shrink-0 text-[#A1A1AA]" />
          </button>

          <button
            type="button"
            onClick={() => void copyMarkdownOnly()}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            {copiedState === "md" ? (
              <Check size={14} className="shrink-0 text-emerald-600" />
            ) : (
              <Copy size={14} className="shrink-0 text-[#52525B]" />
            )}
            <div className="min-w-0 flex-1">
              <p>Copy prompt context</p>
              <p className="text-[11px] font-normal text-[#71717A]">Markdown summary to clipboard</p>
            </div>
          </button>

          {onOpenMcp && (
            <>
              <div className="my-1 border-t border-[#F4F4F5]" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenMcp();
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
              >
                <KeyRound size={14} className="shrink-0 text-[#D97757]" />
                <div className="min-w-0 flex-1">
                  <p>Connect MCP (API Token)</p>
                  <p className="text-[11px] font-normal text-[#71717A]">Setup Claude Desktop &amp; CLI tools</p>
                </div>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
