"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * Step index for a mock's little story. Runs 0..count-1 while `live` (looping, or stopping on the
 * last step). Idle mocks sit on step 0; reduced motion shows the settled last step.
 */
export function useSteps(count: number, live: boolean, { loop = true, ms = 1400 } = {}) {
  const reduce = useReducedMotionSafe();
  const run = live && !reduce;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => setTick((t) => (loop ? t + 1 : Math.min(t + 1, count - 1))), ms);
    return () => clearInterval(id);
  }, [run, loop, count, ms]);
  if (reduce) return count - 1;
  return run ? tick % count : 0;
}

export type MockProps = { live: boolean; loop?: boolean };

/** Paper sub-card inside a Stone tile. */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-panel border border-ui-line bg-paper", className)}>{children}</div>;
}

export function Meta({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("font-mono text-[9.5px] leading-none tracking-[0.1em] text-ui-ink-2 uppercase", className)}>
      {children}
    </span>
  );
}

const tones = {
  ok: "bg-ui-ok-bg text-ui-ok",
  warn: "bg-ui-warn-bg text-ui-warn",
  bad: "bg-ui-bad-bg text-ui-bad",
  accent: "bg-accent-wash text-accent-ink",
  mute: "bg-ui-panel text-ui-ink-2",
} as const;
export type Tone = keyof typeof tones;

export function Chip({ tone, className, children }: { tone: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-1.5 py-[3px] font-mono text-[9px] leading-none tracking-[0.06em] whitespace-nowrap uppercase transition-colors duration-500",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Small pulsing "live" dot (static under reduced motion via the global CSS rule). */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex size-1.5", className)}>
      <span className="absolute inset-0 animate-ping rounded-full bg-ui-ok/60" />
      <span className="relative size-1.5 rounded-full bg-ui-ok" />
    </span>
  );
}
