"use client";

import { useEffect, useRef } from "react";
import { animate, useInView } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

/**
 * Counts to `to` once, at ~40% in view. Handles a prefix, decimals and a suffix ("₹", 1.25, " Cr"), which
 * proof/count-up.tsx cannot. An invisible copy of the final text holds the width, so nothing shifts while counting.
 * The server HTML and reduced motion both carry the final value.
 */
export function Count({ to, prefix = "", suffix = "", decimals = 0 }: { to: number; prefix?: string; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotionSafe();
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const done = useRef(false);
  const fmt = (v: number) => `${prefix}${v.toFixed(decimals)}${suffix}`;
  const final = fmt(to);

  useEffect(() => {
    const el = ref.current;
    if (!el || done.current) return;
    if (reduce) {
      el.textContent = final;
      return;
    }
    if (!inView) {
      el.textContent = fmt(0);
      return;
    }
    done.current = true;
    const c = animate(0, to, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = fmt(v)),
      onComplete: () => (el.textContent = final),
    });
    return () => {
      c.complete();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduce, to, final]);

  return (
    <span className="relative inline-block tabular-nums">
      <span aria-hidden className="invisible">
        {final}
      </span>
      <span ref={ref} aria-hidden className="absolute inset-0">
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
