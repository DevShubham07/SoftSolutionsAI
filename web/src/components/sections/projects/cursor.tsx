"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useState } from "react";

/**
 * A round "View" label that trails the pointer while it is over a `[data-cursor]` element (mouse only).
 * The label text comes from the element's data-cursor value.
 */
export function ProjectCursor() {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 380, damping: 32, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 380, damping: 32, mass: 0.6 });
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const move = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      const hit = (e.target as Element | null)?.closest<HTMLElement>("[data-cursor]");
      setLabel(hit?.dataset.cursor ?? null);
    };
    const leave = () => setLabel(null);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [x, y]);

  return (
    <motion.div
      aria-hidden
      style={{ x: sx, y: sy }}
      className="pointer-events-none fixed top-0 left-0 z-50 hidden [@media(hover:hover)_and_(pointer:fine)]:block"
    >
      <motion.div
        initial={false}
        animate={{ scale: label ? 1 : 0, opacity: label ? 1 : 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="-translate-x-1/2 -translate-y-1/2"
      >
        <div className="flex size-24 items-center justify-center rounded-full bg-ink font-mono text-[11px] tracking-[0.12em] text-paper uppercase">
          {label ?? ""} <span className="ml-1">↗</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
