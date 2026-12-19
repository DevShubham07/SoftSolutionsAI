"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>[]{}";

/**
 * Decodes from random glyphs to the real text, left to right: once when it scrolls into view, and again each time
 * the nearest `group/card` is hovered (pass `replayOn`, the card element). Spaces and bullets never scramble.
 */
export function ScrambleText({
  text,
  className,
  replayOn,
}: {
  text: string;
  className?: string;
  replayOn?: React.RefObject<HTMLElement | null>;
}) {
  const reduce = useReducedMotionSafe();
  const [out, setOut] = useState(text);
  const el = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);

  useEffect(() => {
    if (reduce) return;
    const run = () => {
      cancelAnimationFrame(raf.current);
      const start = performance.now();
      const dur = 700 + text.length * 12;
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / dur);
        const settled = Math.floor(p * text.length);
        setOut(
          [...text]
            .map((ch, i) =>
              i < settled || ch === " " || ch === "•" ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0],
            )
            .join(""),
        );
        if (p < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          run();
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    if (el.current) io.observe(el.current);
    const host = replayOn?.current;
    host?.addEventListener("pointerenter", run);
    return () => {
      io.disconnect();
      host?.removeEventListener("pointerenter", run);
      cancelAnimationFrame(raf.current);
    };
  }, [text, reduce, replayOn]);

  return (
    <span ref={el} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{out}</span>
    </span>
  );
}
