"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

// Token values from docs/DESIGN.md (Mute → Ink); Motion needs literal colours to interpolate.
const MUTE = "#8d8a99";
const INK = "#0f0e17";

/** Words go from pale to Ink as the paragraph scrolls through the viewport. Screen readers get one plain string. */
export function QuoteReveal({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.55"] });
  const words = text.split(" ");

  return (
    <p ref={ref} className="text-[clamp(1.75rem,1.2rem+2.2vw,2.75rem)] leading-[1.18] font-medium tracking-[-0.025em] text-ink">
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} still={reduce}>
            {w}
          </Word>
        ))}
      </span>
    </p>
  );
}

function Word({ progress, range, still, children }: { progress: MotionValue<number>; range: [number, number]; still: boolean; children: string }) {
  const color = useTransform(progress, range, [MUTE, INK]);
  return (
    <>
      <motion.span style={{ color: still ? INK : color }}>{children}</motion.span>{" "}
    </>
  );
}
