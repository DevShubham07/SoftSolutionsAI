"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { motion, useScroll, useTransform, type MotionStyle } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

type ScrollOffset = NonNullable<Parameters<typeof useScroll>[0]>["offset"];

function useMedia(query?: string) {
  return useSyncExternalStore(
    (onChange) => {
      if (!query) return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => (query ? window.matchMedia(query).matches : true),
    () => false, // server and hydration render still
  );
}

/**
 * Calm scroll parallax: moves its children along Y (and optionally fades them) while the element crosses the
 * viewport. Transform and opacity only, so it stays on the compositor. Still under reduced motion, and outside
 * `media` when given (e.g. desktop-only).
 *
 * `y` is [start, end] in px or %, mapped across `offset` (default: from entering the bottom to leaving the top).
 */
export function Parallax({
  children,
  y = [0, 0],
  opacity,
  offset = ["start end", "end start"],
  media,
  className,
}: {
  children: ReactNode;
  y?: [number | string, number | string];
  opacity?: [number, number];
  offset?: ScrollOffset;
  media?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionSafe();
  const on = useMedia(media) && !reduce;
  const { scrollYProgress } = useScroll({ target: ref, offset });
  const ty = useTransform(scrollYProgress, [0, 1], y);
  const o = useTransform(scrollYProgress, [0, 1], opacity ?? [1, 1]);

  // Explicit rest values when off, so a style set before reduced motion or the media query resolved is cleared.
  const style: MotionStyle = on ? { y: ty, ...(opacity && { opacity: o }) } : { y: 0, opacity: 1 };
  return (
    <motion.div ref={ref} style={style} className={cn(on && "will-change-transform", className)}>
      {children}
    </motion.div>
  );
}
