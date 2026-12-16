"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * Desktop sidebar the user can drag to resize and collapse to a slim rail.
 * Width and collapsed state are remembered per browser (localStorage), shared by every page that uses it.
 */

const STORAGE_KEY = "ssai.sidebar";
export const SIDEBAR_DEFAULT_WIDTH = 256;
const MIN_WIDTH = 208;
const MAX_WIDTH = 420;
const KEY_STEP = 16;

type SidebarPrefs = { width: number; collapsed: boolean };

const DEFAULT_PREFS: SidebarPrefs = { width: SIDEBAR_DEFAULT_WIDTH, collapsed: false };

function clampWidth(w: number): number {
  if (!Number.isFinite(w)) return SIDEBAR_DEFAULT_WIDTH;
  return Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, w)));
}

// Small external store so the saved value is read without setState-in-effect and stays in sync across tabs.
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedPrefs: SidebarPrefs = DEFAULT_PREFS;

function readPrefs(): SidebarPrefs {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cachedPrefs;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<SidebarPrefs>) : {};
    cachedPrefs = {
      width: clampWidth(Number(parsed.width ?? SIDEBAR_DEFAULT_WIDTH)),
      collapsed: parsed.collapsed === true,
    };
  } catch {
    cachedPrefs = DEFAULT_PREFS;
  }
  return cachedPrefs;
}

function writePrefs(next: SidebarPrefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (private mode): the change still applies until reload via the cache below.
    cachedRaw = undefined;
    cachedPrefs = next;
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function useSidebarPrefs(): SidebarPrefs {
  return useSyncExternalStore(subscribe, readPrefs, () => DEFAULT_PREFS);
}

export function ResizableSidebar({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefs = useSidebarPrefs();
  // Live width while dragging; committed to storage on release so we don't write on every pixel.
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const dragStart = useRef<{ x: number; width: number } | null>(null);

  const width = dragWidth ?? prefs.width;
  const collapsed = prefs.collapsed;

  const setCollapsed = useCallback(
    (value: boolean) => writePrefs({ width: prefs.width, collapsed: value }),
    [prefs.width]
  );
  const setWidth = useCallback((value: number) => writePrefs({ width: clampWidth(value), collapsed: false }), []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = { x: e.clientX, width: prefs.width };
    setDragWidth(prefs.width);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    setDragWidth(clampWidth(dragStart.current.width + (e.clientX - dragStart.current.x)));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    const finalWidth = clampWidth(dragStart.current.width + (e.clientX - dragStart.current.x));
    dragStart.current = null;
    setDragWidth(null);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setWidth(finalWidth);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setWidth(prefs.width - KEY_STEP);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setWidth(prefs.width + KEY_STEP);
    } else if (e.key === "Home") {
      e.preventDefault();
      setWidth(MIN_WIDTH);
    } else if (e.key === "End") {
      e.preventDefault();
      setWidth(MAX_WIDTH);
    } else if (e.key === "Enter") {
      e.preventDefault();
      setCollapsed(true);
    }
  };

  if (collapsed) {
    return (
      <aside
        className={`hidden w-12 shrink-0 flex-col items-center border-r border-[#E4E4E7] bg-white py-3 lg:sticky lg:top-14 lg:flex lg:h-[calc(100vh-3.5rem)] ${className}`}
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
        >
          <PanelLeftOpen size={17} />
        </button>
      </aside>
    );
  }

  return (
    <aside
      style={{ width }}
      className={`relative hidden shrink-0 flex-col border-r border-[#E4E4E7] bg-white lg:sticky lg:top-14 lg:flex lg:h-[calc(100vh-3.5rem)] ${className}`}
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
        {children}
      </div>

      <div className="flex shrink-0 items-center justify-end border-t border-[#F4F4F5] px-2 py-1.5">
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#F4F4F5] hover:text-[#09090B]"
        >
          <PanelLeftClose size={17} />
        </button>
      </div>

      {/* Drag handle on the right edge. Double-click resets the width. */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        title="Drag to resize · double-click to reset"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => setWidth(SIDEBAR_DEFAULT_WIDTH)}
        onKeyDown={onKeyDown}
        className={`group absolute inset-y-0 -right-1.5 z-10 w-3 cursor-col-resize touch-none outline-none`}
      >
        <span
          className={`pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 transition-colors group-hover:bg-[#A1A1AA] group-focus-visible:bg-[#2563EB] ${
            dragWidth !== null ? "bg-[#2563EB]" : "bg-transparent"
          }`}
        />
      </div>
    </aside>
  );
}
