"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { createRef, Fragment, useState, type RefObject } from "react";
import { host, KIND_LABEL, STOPS, type Stop } from "./data";
import { Poster } from "./poster";

const TOP = 84; // just under the fixed header
const STEP = 5; // each card pins a little lower, so the edges of the ones behind show

/** Phone/tablet: poster cards pin and stack; the one behind scales to 95% and dims as the next slides over it. */
export function VoyageStack() {
  const [refs] = useState(() => STOPS.map(() => createRef<HTMLElement>()));
  return (
    // Cards must be siblings in one container: a sticky element only sticks within its parent.
    <div>
      {STOPS.map((s, i) => (
        <Fragment key={s.slug}>
          <StackCard stop={s} i={i} self={refs[i]} next={refs[i + 1]} />
          {i < STOPS.length - 1 && <div aria-hidden className="h-[14svh]" />}
        </Fragment>
      ))}
    </div>
  );
}

function StackCard({ stop, i, self, next }: { stop: Stop; i: number; self: RefObject<HTMLElement | null>; next?: RefObject<HTMLElement | null> }) {
  const reduce = useReducedMotionSafe();
  // Progress of the *next* card from entering the viewport to pinning over this one.
  const { scrollYProgress } = useScroll({ target: next ?? self, offset: ["start end", `start ${TOP + (i + 1) * STEP}px`] });
  // Same markup on server and client (reduced motion is only known on the client): collapse the ranges instead.
  const still = reduce || !next;
  const scale = useTransform(scrollYProgress, [0, 1], [1, still ? 1 : 0.95]);
  const dim = useTransform(scrollYProgress, [0, 1], [0, still ? 0 : 0.22]);

  return (
    <article ref={self} aria-labelledby={`${stop.slug}-card`} className="sticky mx-auto max-w-xl" style={{ top: TOP + i * STEP }}>
      <motion.a
        href={stop.viewer ?? stop.url}
        target="_blank"
        rel="noopener"
        style={{ scale }}
        className="relative block origin-top rounded-tile bg-stone p-2"
      >
        <div className="flex h-9 items-center justify-between gap-3 px-2">
          <span className="truncate font-mono text-[11px] text-graphite">{host(stop.url)}</span>
          <span className="shrink-0 font-mono text-[11px] text-mute">
            {String(i + 1).padStart(2, "0")} / {String(STOPS.length).padStart(2, "0")}
          </span>
        </div>
        <div className="relative aspect-[16/10] overflow-hidden rounded-panel bg-paper [container-type:size]">
          <Poster stop={stop} sizes="(min-width: 640px) 576px, 100vw" />
        </div>
        <div className="flex h-[200px] flex-col px-3 pt-4 pb-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="rounded-full border border-hair px-2.5 py-0.5 text-[12px] text-graphite">{stop.category}</span>
            <span className="t-eyebrow text-[10px] text-mute">{KIND_LABEL[stop.kind]}</span>
          </div>
          <h3 id={`${stop.slug}-card`} className="t-h3 mt-3">
            {stop.name}
          </h3>
          <p className="mt-1 line-clamp-3 text-[14px] leading-snug text-graphite">{stop.line}</p>
          <span className="mt-auto inline-flex items-center gap-1.5 self-start pt-2 text-[14px] font-medium text-ink">
            {stop.viewer ? "Try it full screen" : "Open full site"} <span aria-hidden>↗</span>
            <span className="sr-only">(opens in a new tab)</span>
          </span>
        </div>
        <motion.span aria-hidden style={{ opacity: dim }} className="pointer-events-none absolute inset-0 rounded-tile bg-ink" />
      </motion.a>
    </article>
  );
}
