"use client";

import { useInView } from "motion/react";
import { useRef, type ReactNode } from "react";

/** Sets data-in once the row is well inside the viewport; CSS on the children does the rest. */
export function InViewRow({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -25% 0px" });
  return (
    <li ref={ref} data-in={inView || undefined} className={className}>
      {children}
    </li>
  );
}
