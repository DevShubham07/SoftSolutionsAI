"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Code2, Copy, ExternalLink, Plug } from "lucide-react";
import { ClaudeLogo } from "@/components/client/claude-logo";
import {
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
    // Capture phase + preventDefault so a surrounding panel doesn't also close on this Escape.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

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
    setTimeout(() => setOpen(false), 600);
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
        <div
          role="menu"
          className="fixed inset-x-3 top-[3.75rem] z-50 rounded-xl border border-[#E4E4E7] bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-1.5 sm:w-64"
        >
          <MenuItem
            icon={<ClaudeLogo size={15} className="shrink-0" />}
            title="Ask Claude"
            hint="New chat with this context"
            external
            onClick={openClaudeChat}
          />
          <MenuItem
            icon={
              copiedState === "md" ? (
                <Check size={15} className="shrink-0 text-[#16A34A]" />
              ) : (
                <Copy size={15} className="shrink-0 text-[#71717A]" />
              )
            }
            title={copiedState === "md" ? "Copied" : "Copy context"}
            hint="Paste into any Claude app"
            onClick={() => void copyMarkdownOnly()}
          />
          {/* Claude Code only makes sense with a repository to work in. */}
          {HAS_CODE_REPO && (
            <MenuItem
              icon={<Code2 size={15} className="shrink-0 text-[#71717A]" />}
              title="Open in Claude Code"
              hint="Work on it in the project repo"
              external
              onClick={openClaudeCode}
            />
          )}

          {onOpenMcp && (
            <>
              <div className="mx-1.5 my-1 border-t border-[#F1F1F4]" />
              <MenuItem
                icon={<Plug size={15} className="shrink-0 text-[#D97757]" />}
                title="Connect Claude"
                hint="Let Claude read and update issues"
                onClick={() => {
                  setOpen(false);
                  onOpenMcp();
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

const HAS_CODE_REPO = Boolean(process.env.NEXT_PUBLIC_CLAUDE_REPO?.trim());

function MenuItem({
  icon,
  title,
  hint,
  external,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  external?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[#F4F4F5]"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#EDEDF0] bg-white">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-[#18181B]">{title}</span>
        <span className="block truncate text-[11.5px] text-[#71717A]">{hint}</span>
      </span>
      {external && (
        <ExternalLink
          size={12}
          className="shrink-0 text-[#C4C4CC] transition-colors group-hover:text-[#71717A]"
          aria-hidden
        />
      )}
    </button>
  );
}
