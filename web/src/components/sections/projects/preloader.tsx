"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

const KEY = "work-preloader-seen";
const EASE = [0.76, 0, 0.24, 1] as const;

/**
 * Night overlay with a centre progress bar and a rolling 000→100 counter, then a curved wipe off the top.
 * Once per browser session, and never with reduced motion. Rendered closed on the server so it never blocks content.
 * `onDone` fires as the wipe starts, or straight away when the preloader is skipped.
 */
export function Preloader({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotionSafe();
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (reduce || sessionStorage.getItem(KEY)) {
      onDone();
      return;
    }
    document.documentElement.style.overflow = "hidden";
    const start = performance.now();
    const DUR = 1600;
    let raf = 0;
    const tick = (now: number) => {
      setOpen(true); // first frame opens it (a no-op after that)
      const p = Math.min(1, (now - start) / DUR);
      setN(Math.round((1 - Math.pow(1 - p, 3)) * 100)); // ease-out: fast start, slow finish
      if (p < 1) raf = requestAnimationFrame(tick);
      else
        setTimeout(() => {
          // Marked seen only on completion, so Strict Mode's mount/unmount/mount still plays it.
          sessionStorage.setItem(KEY, "1");
          setOpen(false);
          onDone();
          document.documentElement.style.overflow = "";
        }, 250);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.style.overflow = "";
    };
  }, [reduce, onDone]);

  // Portalled to <body>: an ancestor's stacking context would otherwise leave the fixed site header above it.
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="preloader"
          aria-hidden
          className="fixed inset-0 z-[200] bg-night"
          initial={{ clipPath: "ellipse(150% 150% at 50% 0%)" }}
          exit={{ clipPath: "ellipse(150% 0% at 50% 0%)" }}
          transition={{ duration: 1.1, ease: EASE }}
        >
          <div className="absolute top-1/2 left-1/2 h-[3px] w-40 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-night-line">
            <div className="h-full origin-left bg-paper" style={{ transform: `scaleX(${n / 100})` }} />
          </div>
          <div className="absolute bottom-4 left-5 flex font-mono text-[clamp(3rem,8vw,7rem)] leading-none text-paper md:left-12">
            {String(n)
              .padStart(3, "0")
              .split("")
              .map((d, i) => (
                <span key={i} className="relative block h-[1em] w-[0.62em] overflow-hidden">
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span
                      key={d}
                      className="absolute inset-0 text-center"
                      initial={{ y: "100%" }}
                      animate={{ y: "0%" }}
                      exit={{ y: "-100%" }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                    >
                      {d}
                    </motion.span>
                  </AnimatePresence>
                </span>
              ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
