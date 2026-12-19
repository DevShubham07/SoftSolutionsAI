"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { KIND_LABEL, type Stop } from "../voyage/data";
import { Poster } from "../voyage/poster";
import { RollText } from "./roll-text";
import { ScrambleText } from "./scramble-text";
import { useScrollBend } from "./scroll-bend";

const EASE = [0.16, 1, 0.3, 1] as const;

/** The arrow sits outside the title's left edge and slides in as the title steps right (both on card hover). */
function CardTitle({ name }: { name: string }) {
  return (
    <h3 className="relative mt-2 text-[clamp(1.75rem,1.2rem+2.2vw,3rem)] font-medium tracking-[-0.035em] text-ink">
      <span className="inline-flex items-center transition-transform duration-[650ms] ease-out-expo group-hover/card:translate-x-[0.9em] group-focus-visible/card:translate-x-[0.9em]">
        <span
          aria-hidden
          className="absolute -left-[0.9em] text-[0.75em] opacity-0 transition-opacity duration-500 group-hover/card:opacity-100 group-focus-visible/card:opacity-100"
        >
          →
        </span>
        <RollText text={name} className="h-[1.05em] pt-[0.05em]" />
      </span>
    </h3>
  );
}

/** One project: wipes up into view, its image drifts against the scroll, and hover zooms it and rolls the title. */
export function ProjectCard({
  stop,
  index,
  total,
  offset,
  wide,
}: {
  stop: Stop;
  index: number;
  total: number;
  /** Right column: starts lower, for the staggered two-column rhythm. */
  offset?: boolean;
  /** Odd one out: spans both columns as a wider feature. */
  wide?: boolean;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const drift = useTransform(scrollYProgress, [0, 1], ["-7%", "7%"]);
  const href = stop.viewer ?? stop.url;
  const bend = useScrollBend();

  return (
    <motion.a
      ref={ref}
      href={href}
      target="_blank"
      rel="noopener"
      data-cursor="View"
      initial={{ opacity: 0, y: 80 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.1, ease: EASE, delay: offset ? 0.12 : 0 }}
      className={cn(
        "group/card block md:cursor-none focus-visible:outline-offset-8",
        offset && "md:mt-32",
        wide && "md:col-span-2",
      )}
    >
      {/* Leans and squashes with scroll speed, from the top edge, like the image is being dragged. */}
      <motion.div
        style={bend ? { skewY: bend.skew, scaleY: bend.squash } : undefined}
        whileHover={{ y: -6 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="origin-top will-change-transform"
      >
        <motion.div
          initial={{ clipPath: "inset(18% 6% 0% 6% round 18px)" }}
          whileInView={{ clipPath: "inset(0% 0% 0% 0% round 18px)" }}
          viewport={{ once: true, margin: "0px 0px -12% 0px" }}
          transition={{ duration: 1.3, ease: EASE, delay: offset ? 0.12 : 0 }}
          className={cn(
            "relative aspect-[100/65] overflow-hidden rounded-[18px] border border-black/8 bg-stone shadow-xs transition-all duration-500 group-hover/card:border-black/15 group-hover/card:shadow-[0_24px_48px_-14px_rgba(15,23,42,0.2)]",
            wide && "md:aspect-[100/46]",
          )}
        >
          {/* 116% tall so the drift never shows an edge. */}
          <motion.div style={{ y: drift }} className="absolute inset-x-0 -top-[8%] h-[116%]">
            <div className="relative h-full w-full transition-transform duration-[1.2s] ease-out-expo [container-type:size] group-hover/card:scale-[1.06]">
              <Poster stop={stop} sizes={wide ? "(min-width: 768px) 92vw, 100vw" : "(min-width: 768px) 46vw, 100vw"} />
            </div>
          </motion.div>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -left-1/3 z-10 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 transition-all duration-700 ease-out group-hover/card:left-[120%] group-hover/card:opacity-100"
          />
          <span className="absolute top-4 left-4 z-10 rounded-full bg-paper/90 px-3 py-1 font-mono text-[11px] tracking-[0.08em] text-ink backdrop-blur transition-transform duration-300 group-hover/card:scale-105">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
        </motion.div>
      </motion.div>

      <p className="mt-6 font-mono text-[11px] tracking-[0.12em] text-mute uppercase">
        <ScrambleText text={`${stop.category.replace(" · ", " • ")} • ${KIND_LABEL[stop.kind]}`} replayOn={ref} />
      </p>
      <CardTitle name={stop.name} />
      <p className="mt-3 max-w-[48ch] text-[15px] leading-relaxed text-graphite">{stop.line}</p>
      <span className="sr-only">(opens in a new tab)</span>
    </motion.a>
  );
}

/** Stand-in for an industry with nothing to show yet: same shape as a card, pointing at a conversation. */
export function OpenSlotCard({ label, href }: { label: string; href: string }) {
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener"
      data-cursor="Talk"
      initial={{ opacity: 0, y: 80 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.1, ease: EASE }}
      className="group/card block md:col-span-2 md:cursor-none focus-visible:outline-offset-8"
    >
      <div className="relative flex aspect-[100/65] md:aspect-[100/38] flex-col items-center justify-center overflow-hidden rounded-[18px] border border-dashed border-ink/20 bg-stone transition-colors duration-500 group-hover/card:bg-accent-wash">
        <span className="font-mono text-[11px] tracking-[0.12em] text-mute uppercase">Open slot</span>
        <span className="mt-3 text-[clamp(1.5rem,1rem+2vw,2.5rem)] font-medium tracking-[-0.03em] text-ink">
          Yours could be first.
        </span>
      </div>
      <p className="mt-6 font-mono text-[11px] tracking-[0.12em] text-mute uppercase">{label} • Now booking</p>
      <CardTitle name="Start a project" />
      <p className="mt-3 max-w-[48ch] text-[15px] leading-relaxed text-graphite">
        Tell us about the project and an engineer replies with how we&apos;d build it.
      </p>
      <span className="sr-only">(opens in a new tab)</span>
    </motion.a>
  );
}
