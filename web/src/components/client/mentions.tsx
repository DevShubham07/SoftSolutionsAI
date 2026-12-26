"use client";

import { SquareKanban } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Avatar } from "@/components/client/board-ui";
import type { IssueRef } from "@/lib/client-storage";
import { roleLabel } from "@/lib/roles";

/*
 * Mentions of people and issues, shared by docs pages and by the comments on issues and docs.
 * Comments are plain text ("@Sam Lee", "NAVI-6"); docs pages hold them as links, see docs/extensions.
 */

export interface MentionPerson {
  id: string;
  name: string;
  role: string;
  email?: string;
}

export type MentionItem = { kind: "user"; user: MentionPerson } | { kind: "issue"; issue: IssueRef };

type MentionData = { people: MentionPerson[]; issues: IssueRef[] };

/* ---------- data ---------- */

const FRESH_MS = 60_000;
let data: MentionData | null = null;
let loadedAt = 0;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setData(next: MentionData | null) {
  data = next;
  loadedAt = next ? Date.now() : 0;
  listeners.forEach((l) => l());
}

/** Fetches who and what can be mentioned, unless that was done a moment ago. */
export function loadMentions(): Promise<void> {
  if (data && Date.now() - loadedAt < FRESH_MS) return Promise.resolve();
  loading ??= (async () => {
    try {
      const res = await fetch("/api/mentions", { credentials: "same-origin" });
      if (res.ok) setData((await res.json()) as MentionData);
    } catch {
      // Offline: names and keys stay plain text until the next try.
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** On sign-out: the next person on this browser has other boards. */
export function clearMentions() {
  setData(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMentions(): MentionData | null {
  useEffect(() => void loadMentions(), []);
  return useSyncExternalStore(
    subscribe,
    () => data,
    () => null
  );
}

/** What to offer after "@": people first, then issues by key or title. */
export function findMentions(query: string, opts: { people?: MentionPerson[]; boardId?: string } = {}): MentionItem[] {
  const q = query.toLowerCase();
  const people = (opts.people ?? data?.people ?? [])
    .filter((u) => u.name.toLowerCase().includes(q) || Boolean(u.email?.toLowerCase().includes(q)))
    .slice(0, 5);
  const issues = (data?.issues ?? []).filter((i) => i.key.toLowerCase().includes(q) || i.title.toLowerCase().includes(q));
  if (opts.boardId) issues.sort((a, b) => Number(b.boardId === opts.boardId) - Number(a.boardId === opts.boardId));
  return [
    ...people.map((user): MentionItem => ({ kind: "user", user })),
    ...issues.slice(0, 6).map((issue): MentionItem => ({ kind: "issue", issue })),
  ];
}

/* ---------- how a mention looks ---------- */

export function PersonChip({ children }: { children: ReactNode }) {
  return <span className="rounded bg-[#EFF6FF] px-1 font-medium text-[#1D4ED8]">{children}</span>;
}

const issueClass =
  "rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1 font-mono text-[0.88em] font-medium whitespace-nowrap text-[#27272A]! no-underline!";

/** An issue's key. It opens the issue in place, see useIssueLinks. */
export function IssueChip({
  label,
  boardId,
  cardId,
  still = false,
}: {
  label: string;
  boardId: string;
  cardId: string;
  /** While editing: a click selects it instead. */
  still?: boolean;
}) {
  const mentions = useMentions();
  const issue = mentions?.issues.find((i) => i.cardId === cardId);
  const title = issue
    ? `${issue.title} (${issue.status}, ${issue.boardName})`
    : mentions
      ? "This issue was deleted, or it is on a board you can't open"
      : undefined;
  if (still || (mentions && !issue)) {
    return (
      <span title={title} className={issueClass}>
        {issue?.key ?? label}
      </span>
    );
  }
  const params = new URLSearchParams({ boardId: issue?.boardId ?? boardId, cardId });
  return (
    <a
      href={`/client/board?${params}`}
      title={title}
      data-issue-board={issue?.boardId ?? boardId}
      data-issue-card={cardId}
      className={`${issueClass} cursor-pointer transition hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]!`}
    >
      {issue?.key ?? label}
    </a>
  );
}

/** Opens clicked issue mentions on this page instead of loading a new one. */
export function useIssueLinks(open: (boardId: string, cardId: string) => void) {
  const onOpen = useEffectEvent(open);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.<HTMLElement>("a[data-issue-card]");
      if (!link) return;
      e.preventDefault();
      onOpen(link.dataset.issueBoard ?? "", link.dataset.issueCard ?? "");
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
}

const URL_RE = /(https?:\/\/[^\s<>]+)/g;
const KEY_RE = /\b([A-Z0-9]{1,4}-\d+)\b/g;

function linkify(text: string, plain: (part: string, key: string) => ReactNode): ReactNode[] {
  return text.split(URL_RE).map((part, i) => {
    if (i % 2 === 0) return plain(part, `t${i}`);
    const [, url = part, trailing = ""] = part.match(/^(.*?)([.,!?;:]+)?$/) ?? [];
    return (
      <span key={`u${i}`}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#2563EB] underline decoration-[#93C5FD] underline-offset-2 transition-colors hover:text-[#1D4ED8]"
        >
          {url}
        </a>
        {trailing}
      </span>
    );
  });
}

/** A comment's text, with its links, "@Name" mentions and issue keys brought to life. */
export function MentionText({ body, names, boardId }: { body: string; names?: string[]; boardId?: string }) {
  const mentions = useMentions();
  const known = [...new Set((names ?? mentions?.people.map((p) => p.name) ?? []).filter(Boolean))].sort((a, b) => b.length - a.length);
  const nameRe = known.length
    ? new RegExp(`(@(?:${known.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}))(?=$|\\s|[.,!?;:)])`, "g")
    : null;

  // Only keys of issues this person can open become links.
  const withKeys = (text: string) =>
    text.split(KEY_RE).map((part, i) => {
      if (i % 2 === 0) return part;
      const same = mentions?.issues.filter((x) => x.key === part) ?? [];
      const issue = same.find((x) => x.boardId === boardId) ?? same[0];
      return issue ? <IssueChip key={i} label={part} boardId={issue.boardId} cardId={issue.cardId} /> : part;
    });

  return (
    <>
      {linkify(body, (text, key) => (
        <span key={key}>
          {(nameRe ? text.split(nameRe) : [text]).map((part, i) =>
            i % 2 === 1 ? <PersonChip key={i}>{part}</PersonChip> : <span key={i}>{withKeys(part)}</span>
          )}
        </span>
      ))}
    </>
  );
}

/* ---------- picking one ---------- */

export function MentionList({ items, index, onPick }: { items: MentionItem[]; index: number; onPick: (item: MentionItem) => void }) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [index]);
  return items.map((item, i) => {
    const first = i === 0 || items[i - 1].kind !== item.kind;
    return (
      <div key={item.kind === "user" ? item.user.id : item.issue.cardId}>
        {first && <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold text-[#71717A]">{item.kind === "user" ? "People" : "Issues"}</p>}
        <button
          ref={i === index ? activeRef : undefined}
          type="button"
          role="option"
          aria-selected={i === index}
          // Keep the caret in the text; a click would blur it and close the list first.
          onMouseDown={(e) => {
            e.preventDefault();
            onPick(item);
          }}
          className={`flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-left text-xs transition-colors ${
            i === index ? "bg-[#EFF6FF] text-[#1D4ED8]" : "text-[#18181B] hover:bg-[#F4F4F5]"
          }`}
        >
          {item.kind === "user" ? (
            <>
              <Avatar name={item.user.name} size={22} />
              <span className="min-w-0 flex-1 truncate font-medium">{item.user.name}</span>
              <span className="shrink-0 text-[11px] text-[#71717A]">{roleLabel(item.user.role)}</span>
            </>
          ) : (
            <>
              <SquareKanban size={15} className="shrink-0 text-[#71717A]" />
              <span className="shrink-0 font-mono text-[11px] font-semibold">{item.issue.key}</span>
              <span className="min-w-0 flex-1 truncate">{item.issue.title}</span>
              <span className="shrink-0 text-[11px] text-[#71717A]">{item.issue.status}</span>
            </>
          )}
        </button>
      </div>
    );
  });
}

/** A comment box where "@" offers people and issues. */
export function MentionTextarea({
  textareaRef,
  value,
  onChange,
  users,
  boardId,
  placeholder,
  rows = 2,
  className,
  onEscape,
}: {
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (next: string) => void;
  /** Who can be mentioned. Without it: the team. */
  users?: MentionPerson[];
  /** This board's issues are offered first. */
  boardId?: string;
  placeholder?: string;
  rows?: number;
  className?: string;
  onEscape?: () => void;
}) {
  useMentions();
  const localRef = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef || localRef;
  const [range, setRange] = useState<{ start: number; end: number; query: string } | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const matches = range ? findMentions(range.query, { people: users, boardId }) : [];

  function detect(text: string, caret: number | null) {
    const match = caret === null ? null : text.slice(0, caret).match(/(^|\s)@([^\s@]*)$/);
    setRange(match && caret !== null ? { start: caret - match[2].length - 1, end: caret, query: match[2] } : null);
    setActiveIdx(0);
  }

  function insert(item: MentionItem) {
    if (!range) return;
    const before = value.slice(0, range.start);
    const inserted = item.kind === "user" ? `@${item.user.name} ` : `${item.issue.key} `;
    const nextPos = before.length + inserted.length;
    // The new text has to be in the box before the caret can move, and the caret before the next key.
    flushSync(() => {
      onChange(`${before}${inserted}${value.slice(range.end)}`);
      setRange(null);
    });
    ref.current?.focus();
    ref.current?.setSelectionRange(nextPos, nextPos);
  }

  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={value}
        aria-label={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          detect(e.target.value, e.target.selectionStart);
        }}
        onClick={(e) => detect(e.currentTarget.value, e.currentTarget.selectionStart)}
        onBlur={() => setRange(null)}
        onKeyDown={(e) => {
          if (matches.length > 0) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIdx((i) => (i + (e.key === "ArrowDown" ? 1 : matches.length - 1)) % matches.length);
              return;
            }
            if ((e.key === "Enter" && !e.ctrlKey && !e.metaKey) || e.key === "Tab") {
              e.preventDefault();
              insert(matches[activeIdx] || matches[0]);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setRange(null);
              return;
            }
          }
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
            return;
          }
          if (e.key === "Escape" && onEscape) {
            e.stopPropagation();
            onEscape();
          }
        }}
        placeholder={placeholder}
        rows={rows}
        className={className}
      />
      {matches.length > 0 && (
        <div
          role="listbox"
          aria-label="Mention a person or an issue"
          data-lenis-prevent
          className="absolute bottom-full left-0 z-30 mb-1.5 max-h-72 w-80 max-w-full overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white py-1 shadow-xl"
        >
          <MentionList items={matches} index={activeIdx} onPick={insert} />
        </div>
      )}
    </div>
  );
}
