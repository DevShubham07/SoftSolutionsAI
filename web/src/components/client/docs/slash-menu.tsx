"use client";

import {
  CircleAlert,
  CircleCheck,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Info,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  NotebookPen,
  Quote,
  Table2,
  TriangleAlert,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import { ClaudeLogo } from "@/components/client/claude-logo";
import type { SlashItem } from "./extensions";

/* The "/" menu. The editor plugin drives a small store; the React menu below only draws it. */

interface SlashState {
  items: SlashItem[];
  index: number;
  rect: DOMRect | null;
}

const CLOSED: SlashState = { items: [], index: 0, rect: null };

export class SlashController {
  private state: SlashState = CLOSED;
  private listeners = new Set<() => void>();
  private command: ((item: SlashItem) => void) | null = null;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  get = () => this.state;

  private set(next: SlashState) {
    this.state = next;
    this.listeners.forEach((fn) => fn());
  }
  show(items: SlashItem[], rect: DOMRect | null, command: (item: SlashItem) => void) {
    const same = items.length === this.state.items.length && items.every((it, i) => it === this.state.items[i]);
    this.command = command;
    this.set({ items, rect, index: same ? this.state.index : 0 });
  }
  hide() {
    this.command = null;
    this.set(CLOSED);
  }
  pick(index: number) {
    const item = this.state.items[index];
    if (item) this.command?.(item);
  }
  key(e: KeyboardEvent): boolean {
    const n = this.state.items.length;
    if (!n) return false;
    if (e.key === "ArrowDown") this.set({ ...this.state, index: (this.state.index + 1) % n });
    else if (e.key === "ArrowUp") this.set({ ...this.state, index: (this.state.index + n - 1) % n });
    else if (e.key === "Enter" || e.key === "Tab") this.pick(this.state.index);
    else return false;
    return true;
  }
}

const ICONS: Record<string, ReactNode> = {
  h1: <Heading1 size={16} />,
  h2: <Heading2 size={16} />,
  h3: <Heading3 size={16} />,
  bullet: <List size={16} />,
  number: <ListOrdered size={16} />,
  check: <ListChecks size={16} />,
  table: <Table2 size={16} />,
  info: <Info size={16} className="text-[#2563EB]" />,
  note: <NotebookPen size={16} className="text-[#7C3AED]" />,
  success: <CircleCheck size={16} className="text-[#059669]" />,
  warning: <TriangleAlert size={16} className="text-[#D97706]" />,
  error: <CircleAlert size={16} className="text-[#DC2626]" />,
  image: <ImageIcon size={16} />,
  artifact: <ClaudeLogo size={16} />,
  quote: <Quote size={16} />,
  code: <Code2 size={16} />,
  divider: <Minus size={16} />,
};

const MENU_HEIGHT = 320;

export function SlashMenu({ controller }: { controller: SlashController }) {
  const { items, index, rect } = useSyncExternalStore(controller.subscribe, controller.get, () => CLOSED);
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!rect || items.length === 0) return null;
  const above = rect.bottom + MENU_HEIGHT > window.innerHeight && rect.top > MENU_HEIGHT;
  return (
    <div
      role="listbox"
      aria-label="Insert"
      data-lenis-prevent
      className="fixed z-50 w-72 overflow-y-auto rounded-lg border border-[#E4E4E7] bg-white p-1 shadow-xl"
      style={{
        maxHeight: MENU_HEIGHT,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 296)),
        ...(above ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      }}
    >
      {items.map((item, i) => (
        <button
          key={item.id}
          ref={i === index ? activeRef : undefined}
          type="button"
          role="option"
          aria-selected={i === index}
          // Keep the caret in the editor; a click would blur it and close the menu first.
          onMouseDown={(e) => {
            e.preventDefault();
            controller.pick(i);
          }}
          className={`flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-left ${
            i === index ? "bg-[#F4F4F5]" : "hover:bg-[#FAFAFA]"
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-white text-[#52525B]">
            {ICONS[item.id]}
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-[#09090B]">{item.label}</span>
            <span className="block truncate text-[12px] text-[#71717A]">{item.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
