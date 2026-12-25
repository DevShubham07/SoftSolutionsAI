"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const CHECK_MS = 4_000;
/** Slower checks for a tab that is on screen but that nobody has touched for a while. */
const IDLE_CHECK_MS = 15_000;
const IDLE_AFTER_MS = 5 * 60_000;

/**
 * Keeps a background refresh from overwriting a newer load. `start` is called when a load begins
 * (with `canApply` for a background one) and returns a check to make once the data has arrived.
 */
export function createLoadGuard() {
  let count = 0;
  return {
    start(canApply?: () => boolean): () => boolean {
      if (!canApply) {
        count++;
        return () => true;
      }
      const mine = count;
      return () => mine === count && canApply();
    },
  };
}

/**
 * Keeps a page in step with what other people do: asks the server for the current stamp every few
 * seconds and calls `reload` when it differs from the one the page was drawn with.
 * Waits while the tab is hidden, while this person is saving, and during a drag.
 */
export function useLiveChanges(options: {
  /** One board, or null for every board (admin console). */
  boardId: string | null;
  /** The stamp that came with the data on screen; undefined until it has loaded. */
  stamp: string | undefined;
  busy: boolean;
  /** Load the new data; only show it if `canApply()` is still true once it has arrived. */
  reload: (canApply: () => boolean) => Promise<unknown>;
}) {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    let stopped = false;
    let checking = false;
    let dragging = false;
    let lastCheck = 0;
    let lastInput = Date.now();

    const canApply = () => !stopped && !dragging && !latest.current.busy;

    const check = async () => {
      const { boardId, stamp } = latest.current;
      if (checking || stamp === undefined || document.visibilityState !== "visible" || !canApply()) return;
      checking = true;
      lastCheck = Date.now();
      try {
        const query = boardId ? `?boardId=${encodeURIComponent(boardId)}` : "";
        const res = await fetch(`/api/board/changes${query}`, { credentials: "same-origin", cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { stamp?: string };
        if (!json.stamp || json.stamp === stamp) return;
        // The page may load newer data or switch board while we wait: then this refresh is out of date.
        const stillSame = () =>
          canApply() && latest.current.boardId === boardId && latest.current.stamp === stamp;
        if (stillSame()) await latest.current.reload(stillSame);
      } catch {
        // Offline or server restarting: the next check will catch up.
      } finally {
        checking = false;
      }
    };

    const tick = () => {
      const idle = Date.now() - lastInput > IDLE_AFTER_MS;
      if (!idle || Date.now() - lastCheck >= IDLE_CHECK_MS) void check();
    };
    const onInput = () => {
      lastInput = Date.now();
    };
    const onReturn = () => {
      onInput();
      void check();
    };
    const onDragStart = () => {
      dragging = true;
    };
    const onDragEnd = () => {
      dragging = false;
    };

    const timer = window.setInterval(tick, CHECK_MS);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    window.addEventListener("pointermove", onInput, { passive: true });
    window.addEventListener("keydown", onInput);
    window.addEventListener("dragstart", onDragStart, true);
    window.addEventListener("dragend", onDragEnd, true);
    window.addEventListener("drop", onDragEnd, true);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("pointermove", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("dragstart", onDragStart, true);
      window.removeEventListener("dragend", onDragEnd, true);
      window.removeEventListener("drop", onDragEnd, true);
    };
  }, []);
}
