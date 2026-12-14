"use client";

import { ReactLenis } from "lenis/react";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Lenis smooth scroll (honours prefers-reduced-motion by default) + Motion honouring it too.
 *  anchors: true, no offset: Lenis already subtracts the global [id] scroll-margin-top (80px), which clears the header.
 *  allowNestedScroll: an inner scroller (without data-lenis-prevent) scrolls natively while it can, and the
 *  page takes over once it reaches its top/bottom. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.12, anchors: true, allowNestedScroll: true }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ReactLenis>
  );
}
