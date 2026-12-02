"use client";

import { useEffect, useRef } from "react";
import { animate, useInView } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

/** Server HTML carries the real number; on the client it counts up once at ~40% in view (static under reduced motion). */
export function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotionSafe();
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const done = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || done.current) return;
    if (reduce) {
      el.textContent = String(to);
      return;
    }
    if (!inView) {
      el.textContent = "0";
      return;
    }
    done.current = true;
    const c = animate(0, to, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = String(Math.round(v))),
    });
    return () => c.complete();
  }, [inView, reduce, to]);

  return <span ref={ref}>{to}</span>;
}
