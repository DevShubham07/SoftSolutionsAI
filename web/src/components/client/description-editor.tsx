"use client";

import { Bold, Heading2, List, ListChecks, ListOrdered, PencilLine } from "lucide-react";
import { KeyboardEvent, ReactNode, useRef, useState } from "react";

/*
 * Lightweight formatting for issue descriptions. The text is stored as plain Markdown-style text
 * (so it stays readable in emails, Telegram and Claude prompts) and rendered here without HTML
 * injection: every piece becomes a React element.
 *
 * Supported: "# / ## / ###" headings, "- " or "* " bullets, "1. " numbered lists, "- [ ] / - [x]"
 * checklists, indentation by two spaces, "---" dividers, **bold**, *italic*, `code`, [text](url)
 * and bare http(s) links.
 */

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

const LIST_RE = /^(\s*)([-*•]|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/;
const HEADING_RE = /^(#{1,3})\s+(.*)$/;

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "hr" }
  | { kind: "para"; lines: string[] }
  | {
      kind: "list";
      items: { level: number; marker: string; ordered: boolean; checked: boolean | null; text: string }[];
    };

function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of src.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const last = blocks[blocks.length - 1];
    if (!line.trim()) {
      blocks.push({ kind: "para", lines: [] }); // paragraph break marker, dropped when empty
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push({ kind: "hr" });
      continue;
    }
    const h = line.match(HEADING_RE);
    if (h) {
      blocks.push({ kind: "heading", level: h[1].length, text: h[2] });
      continue;
    }
    const li = line.match(LIST_RE);
    if (li) {
      const item = {
        level: Math.min(4, Math.floor(li[1].replace(/\t/g, "  ").length / 2)),
        marker: li[2],
        ordered: /\d/.test(li[2]),
        checked: li[3] === undefined ? null : li[3].toLowerCase() === "x",
        text: li[4],
      };
      if (last?.kind === "list") last.items.push(item);
      else blocks.push({ kind: "list", items: [item] });
      continue;
    }
    if (last?.kind === "para" && last.lines.length > 0) last.lines.push(line.trim());
    else blocks.push({ kind: "para", lines: [line.trim()] });
  }
  return blocks.filter((b) => !(b.kind === "para" && b.lines.length === 0));
}

const INLINE_RE =
  /(\*\*[^*\n]+?\*\*)|(`[^`\n]+?`)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])|(\*[^*\s][^*\n]*?\*)|((?<!\w)_[^_\s][^_\n]*?_(?!\w))/g;

function renderInline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  // A fresh regex per call: renderInline recurses (bold text), and a shared global regex's
  // lastIndex would be reset by the inner call, looping forever.
  const re = new RegExp(INLINE_RE.source, "g");
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    const tok = m[0];
    if (m[1]) {
      out.push(
        <strong key={k} className="font-semibold text-[#18181B]">
          {renderInline(tok.slice(2, -2), k)}
        </strong>
      );
    } else if (m[2]) {
      out.push(
        <code key={k} className="rounded bg-[#F4F4F5] px-1 py-px font-mono text-[12.5px] text-[#3F3F46]">
          {tok.slice(1, -1)}
        </code>
      );
    } else if (m[3]) {
      const [, label, href] = tok.match(/^\[([^\]]+)\]\((.+)\)$/) || [];
      out.push(
        <a
          key={k}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-2 hover:decoration-[#2563EB]"
        >
          {label}
        </a>
      );
    } else if (m[4]) {
      out.push(
        <a
          key={k}
          href={tok}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-2 hover:decoration-[#2563EB]"
        >
          {tok}
        </a>
      );
    } else {
      out.push(
        <em key={k} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Renders a description with its formatting. Safe: no raw HTML is ever injected. */
export function RichDescription({ value, className = "" }: { value: string; className?: string }) {
  const blocks = parseBlocks(value);
  return (
    <div className={`space-y-2.5 text-[13.5px] leading-relaxed text-[#27272A] ${className}`}>
      {blocks.map((b, bi) => {
        const k = `b${bi}`;
        if (b.kind === "hr") return <hr key={k} className="border-[#EDEDF0]" />;
        if (b.kind === "heading") {
          const cls =
            b.level === 1
              ? "text-[15px] font-semibold text-[#18181B]"
              : b.level === 2
              ? "text-[14px] font-semibold text-[#18181B]"
              : "text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#71717A]";
          return (
            <p key={k} className={`${cls} pt-1 first:pt-0`}>
              {renderInline(b.text, k)}
            </p>
          );
        }
        if (b.kind === "para") {
          return (
            <p key={k} className="whitespace-pre-wrap break-words">
              {b.lines.map((l, li) => (
                <span key={li}>
                  {li > 0 && <br />}
                  {renderInline(l, `${k}-${li}`)}
                </span>
              ))}
            </p>
          );
        }
        return (
          <ul key={k} className="space-y-1">
            {b.items.map((it, ii) => (
              <li
                key={ii}
                className="flex items-start gap-2 break-words"
                style={{ paddingLeft: it.level * 18 }}
              >
                {it.checked !== null ? (
                  <span
                    aria-hidden
                    className={`mt-[3px] flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[4px] border ${
                      it.checked ? "border-[#16A34A] bg-[#16A34A] text-white" : "border-[#D4D4D8] bg-white"
                    }`}
                  >
                    {it.checked && (
                      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path d="M2.5 6.2 5 8.5l4.5-5" />
                      </svg>
                    )}
                  </span>
                ) : it.ordered ? (
                  <span className="min-w-[1.25rem] shrink-0 text-right tabular-nums text-[#71717A]">
                    {it.marker.replace(")", ".")}
                  </span>
                ) : (
                  <span
                    aria-hidden
                    className={`mt-[8px] h-[5px] w-[5px] shrink-0 rounded-full ${
                      it.level === 0 ? "bg-[#71717A]" : "border border-[#71717A]"
                    }`}
                  />
                )}
                <span className={`min-w-0 ${it.checked ? "text-[#A1A1AA] line-through" : ""}`}>
                  {it.checked !== null && <span className="sr-only">{it.checked ? "Done: " : "To do: "}</span>}
                  {renderInline(it.text, `${k}-${ii}`)}
                </span>
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
}

/** One-line plain text for previews (board cards): formatting marks removed. */
export function descriptionPlainText(value: string): string {
  return value
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(HEADING_RE, "$2")
        .replace(LIST_RE, (_m, _i, _mk, chk, text) => (chk === undefined ? `• ${text}` : `${chk.trim() ? "☑" : "☐"} ${text}`))
        .replace(/^\s*(-{3,}|\*{3,})\s*$/, "")
    )
    .filter((l) => l.trim())
    .join("  ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1");
}

/* ------------------------------------------------------------------ */
/* Editing                                                             */
/* ------------------------------------------------------------------ */

type ListKind = "bullet" | "number" | "check";

function stripMarker(line: string) {
  const m = line.match(LIST_RE);
  return m ? { indent: m[1], text: m[4] } : { indent: line.match(/^\s*/)?.[0] || "", text: line.trimStart() };
}

function lineKind(line: string): ListKind | null {
  const m = line.match(LIST_RE);
  if (!m) return null;
  if (m[3] !== undefined) return "check";
  return /\d/.test(m[2]) ? "number" : "bullet";
}

interface DescriptionEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** "form": Write / Preview tabs (create popups). "panel": shows the formatted text, click to edit. */
  variant?: "form" | "panel";
  minHeightClass?: string;
  autoFocus?: boolean;
}

export function DescriptionEditor({
  value,
  onChange,
  placeholder = "Add more details, links or acceptance criteria…",
  disabled,
  variant = "form",
  minHeightClass = "min-h-28",
  autoFocus,
}: DescriptionEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [editing, setEditing] = useState(false);

  const showPreview =
    variant === "form" ? tab === "preview" : (disabled || !editing) && value.trim().length > 0;

  /** Replace [start, end) and put the caret/selection at [selStart, selEnd] afterwards. */
  function apply(next: string, selStart: number, selEnd = selStart) {
    onChange(next);
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(selStart, selEnd);
    });
  }

  function toggleList(kind: ListKind) {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const start = value.lastIndexOf("\n", s - 1) + 1;
    const endIdx = value.indexOf("\n", Math.max(e - (e > s && value[e - 1] === "\n" ? 1 : 0), s));
    const end = endIdx === -1 ? value.length : endIdx;
    const lines = value.slice(start, end).split("\n");
    const allSame = lines.every((l) => !l.trim() || lineKind(l) === kind);
    let n = 0;
    const nextLines = lines.map((l) => {
      if (!l.trim() && lines.length > 1) return l;
      const { indent, text } = stripMarker(l);
      if (allSame) return `${indent}${text}`;
      n += 1;
      const marker = kind === "bullet" ? "- " : kind === "number" ? `${n}. ` : "- [ ] ";
      return `${indent}${marker}${text}`;
    });
    const block = nextLines.join("\n");
    apply(value.slice(0, start) + block + value.slice(end), start + block.length);
  }

  function toggleHeading() {
    const el = ref.current;
    if (!el) return;
    const s = el.selectionStart;
    const start = value.lastIndexOf("\n", s - 1) + 1;
    const endIdx = value.indexOf("\n", s);
    const end = endIdx === -1 ? value.length : endIdx;
    const line = value.slice(start, end);
    const next = HEADING_RE.test(line) ? line.replace(HEADING_RE, "$2") : `## ${stripMarker(line).text}`;
    apply(value.slice(0, start) + next + value.slice(end), start + next.length);
  }

  function toggleBold() {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e);
    if (sel.startsWith("**") && sel.endsWith("**") && sel.length >= 4) {
      apply(value.slice(0, s) + sel.slice(2, -2) + value.slice(e), s, e - 4);
    } else if (value.slice(s - 2, s) === "**" && value.slice(e, e + 2) === "**") {
      apply(value.slice(0, s - 2) + sel + value.slice(e + 2), s - 2, e - 2);
    } else {
      const inner = sel || "bold text";
      apply(value.slice(0, s) + `**${inner}**` + value.slice(e), s + 2, s + 2 + inner.length);
    }
  }

  function runTool(id: string) {
    if (id === "bold") toggleBold();
    else if (id === "heading") toggleHeading();
    else toggleList(id as ListKind);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    // In the issue panel, Escape leaves the editor (text is kept) instead of closing the panel.
    if (e.key === "Escape" && variant === "panel") {
      e.preventDefault();
      setEditing(false);
      el.blur();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      toggleBold();
      return;
    }
    const s = el.selectionStart;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    const line = value.slice(lineStart, s);
    const m = line.match(LIST_RE);

    // Tab / Shift+Tab indent list items instead of leaving the field.
    if (e.key === "Tab" && m && el.selectionStart === el.selectionEnd) {
      e.preventDefault();
      if (e.shiftKey) {
        const remove = value.slice(lineStart, lineStart + 2) === "  " ? 2 : 0;
        if (remove) apply(value.slice(0, lineStart) + value.slice(lineStart + remove), s - remove);
      } else {
        apply(value.slice(0, lineStart) + "  " + value.slice(lineStart), s + 2);
      }
      return;
    }

    // Enter continues a list; Enter on an empty item ends it.
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && m && el.selectionStart === el.selectionEnd) {
      e.preventDefault();
      const [, indent, marker, check, text] = m;
      if (!text.trim()) {
        apply(value.slice(0, lineStart) + value.slice(s), lineStart);
        return;
      }
      const nextMarker = /\d/.test(marker) ? `${parseInt(marker, 10) + 1}${marker.endsWith(")") ? ")" : "."}` : marker;
      const insert = `\n${indent}${nextMarker} ${check !== undefined ? "[ ] " : ""}`;
      apply(value.slice(0, s) + insert + value.slice(s), s + insert.length);
    }
  }

  const toolbarBtn =
    "flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B] disabled:cursor-not-allowed disabled:opacity-40";

  if (showPreview && variant === "panel") {
    return (
      <div
        role={disabled ? undefined : "button"}
        tabIndex={disabled ? undefined : 0}
        onClick={() => !disabled && setEditing(true)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setEditing(true);
          }
        }}
        title={disabled ? undefined : "Click to edit"}
        className={`group relative rounded-lg border border-transparent px-3 py-2 transition-colors ${
          disabled ? "" : "cursor-text hover:border-[#E4E4E7] hover:bg-[#FAFAFA]"
        }`}
      >
        <RichDescription value={value} />
        {!disabled && (
          <span className="pointer-events-none absolute top-2 right-2 flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[11px] text-[#71717A] opacity-0 shadow-sm ring-1 ring-[#EDEDF0] transition-opacity group-hover:opacity-100">
            <PencilLine size={11} /> Edit
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded-lg border border-[#E4E4E7] bg-white transition-colors focus-within:border-[#93C5FD] focus-within:ring-2 focus-within:ring-[#DBEAFE]"
      onBlur={(e) => {
        if (variant === "panel" && !e.currentTarget.contains(e.relatedTarget as Node | null)) setEditing(false);
      }}
    >
      <div className="flex items-center gap-0.5 border-b border-[#F1F1F4] bg-[#FCFCFD] px-1.5 py-1">
        {variant === "form" && (
          <div className="mr-1.5 flex rounded-md bg-[#F4F4F5] p-0.5 text-xs font-medium">
            {(["write", "preview"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`cursor-pointer rounded px-2 py-0.5 capitalize transition-colors ${
                  tab === t ? "bg-white text-[#18181B] shadow-[0_1px_2px_rgba(16,24,40,0.1)]" : "text-[#71717A] hover:text-[#18181B]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {/* onMouseDown keeps the textarea focused (and its selection) while a button is clicked. */}
        {[
          { id: "bold", label: "Bold (Ctrl+B)", icon: <Bold size={14} /> },
          { id: "heading", label: "Heading", icon: <Heading2 size={14} /> },
          { id: "bullet", label: "Bulleted list", icon: <List size={14} /> },
          { id: "number", label: "Numbered list", icon: <ListOrdered size={14} /> },
          { id: "check", label: "Checklist", icon: <ListChecks size={14} /> },
        ].map((b) => (
          <button
            key={b.label}
            type="button"
            title={b.label}
            aria-label={b.label}
            disabled={disabled || showPreview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runTool(b.id)}
            className={toolbarBtn}
          >
            {b.icon}
          </button>
        ))}
        <span className="ml-auto hidden pr-1 text-[11px] text-[#A1A1AA] sm:inline">
          Start a line with <code className="font-mono">-</code>, <code className="font-mono">1.</code> or{" "}
          <code className="font-mono">[ ]</code>
        </span>
      </div>

      {showPreview ? (
        <div className={`${minHeightClass} px-3 py-2.5`}>
          {value.trim() ? (
            <RichDescription value={value} />
          ) : (
            <p className="text-[13px] text-[#A1A1AA]">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <textarea
          ref={ref}
          value={value}
          disabled={disabled}
          autoFocus={autoFocus || (variant === "panel" && editing)}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={4}
          placeholder={placeholder}
          className={`block w-full resize-y border-0 bg-transparent px-3 py-2.5 text-[13.5px] leading-relaxed text-[#18181B] outline-none [field-sizing:content] placeholder:text-[#A1A1AA] disabled:cursor-not-allowed disabled:opacity-70 ${minHeightClass}`}
        />
      )}
    </div>
  );
}
