"use client";

import { useScroll, useSpring, useTransform, useVelocity, type MotionValue } from "motion/react";
import { createContext, useContext, type ReactNode } from "react";

type Bend = { skew: MotionValue<number>; squash: MotionValue<number> };
const Ctx = createContext<Bend | null>(null);

/**
 * Scroll speed as two springy motion values every project image reads: a skew (leans against the scroll direction)
 * and a vertical squash. Both settle back to rest when scrolling stops. Approximates a WebGL bend with CSS only.
 */
export function ScrollBendProvider({ children }: { children: ReactNode }) {
  const { scrollY } = useScroll();
  const v = useVelocity(scrollY);
  const smooth = useSpring(v, { stiffness: 160, damping: 30, mass: 0.4 });
  const skew = useTransform(smooth, [-3000, 0, 3000], [3.5, 0, -3.5], {
    clamp: true,
  });
  const squash = useTransform(smooth, [-3000, 0, 3000], [0.94, 1, 0.94], {
    clamp: true,
  });
  return <Ctx.Provider value={{ skew, squash }}>{children}</Ctx.Provider>;
}

export const useScrollBend = () => useContext(Ctx);
