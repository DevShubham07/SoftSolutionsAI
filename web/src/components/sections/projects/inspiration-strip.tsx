"use client";

import { motion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import type { IndustryId } from "../voyage/data";
import { INSPIRATION, type Reference } from "./inspiration";
import { RollText } from "./roll-text";
import { ScrambleText } from "./scramble-text";
import { useScrollBend } from "./scroll-bend";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Same motion as a project card (wipe-in, drift, scroll bend, hover zoom and title roll), linking out to the live site. */
function InspirationCard({ item, offset }: { item: Reference; offset: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const drift = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);
  const bend = useScrollBend();
  let host = item.url;
  try {
    host = new URL(item.url).hostname.replace(/^www\./, "");
  } catch {}

  return (
    <motion.a
      ref={ref}
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      data-cursor="Visit"
      initial={{ opacity: 0, y: 80 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.1, ease: EASE, delay: offset ? 0.12 : 0 }}
      className={cn("group/card block focus-visible:outline-offset-8 md:cursor-none", offset && "md:mt-24")}
    >
      <motion.div
        style={bend ? { skewY: bend.skew, scaleY: bend.squash } : undefined}
        className="origin-top will-change-transform"
      >
        <motion.div
          initial={{ clipPath: "inset(18% 6% 0% 6% round 18px)" }}
          whileInView={{ clipPath: "inset(0% 0% 0% 0% round 18px)" }}
          viewport={{ once: true, margin: "0px 0px -12% 0px" }}
          transition={{ duration: 1.3, ease: EASE, delay: offset ? 0.12 : 0 }}
          className="relative aspect-[100/62] overflow-hidden rounded-[18px] bg-night"
        >
          <motion.div style={{ y: drift }} className="absolute inset-x-0 -top-[7%] h-[114%]">
            <div className="relative h-full w-full transition-transform duration-[1.2s] ease-out-expo group-hover/card:scale-[1.06]">
              {item.image ? (
                <Image
                  src={item.image}
                  alt={`${item.name} homepage`}
                  fill
                  sizes="(min-width: 768px) 46vw, 100vw"
                  className="object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_30%_20%,var(--color-accent)_0%,transparent_55%)] text-paper">
                  <span className="text-[clamp(2rem,1.5rem+2vw,3.5rem)] font-medium tracking-[-0.04em]">
                    {item.name}
                  </span>
                  <span className="font-mono text-[11px] tracking-[0.12em] text-paper/60 uppercase">{host}</span>
                </div>
              )}
            </div>
          </motion.div>
          <span className="absolute top-4 left-4 rounded-full bg-paper/90 px-3 py-1 font-mono text-[11px] tracking-[0.08em] text-ink backdrop-blur">
            Inspiration
          </span>
          <span className="absolute top-4 right-4 rounded-full bg-ink/70 px-3 py-1 font-mono text-[11px] tracking-[0.08em] text-paper backdrop-blur">
            {item.award}
          </span>
        </motion.div>
      </motion.div>

      <p className="mt-5 font-mono text-[11px] tracking-[0.12em] text-mute uppercase">
        <ScrambleText text={`By ${item.studio} • ${host}`} replayOn={ref} />
      </p>
      <h4 className="relative mt-2 text-[clamp(1.5rem,1.1rem+1.6vw,2.25rem)] font-medium tracking-[-0.035em] text-ink">
        <span className="inline-flex items-center transition-transform duration-[650ms] ease-out-expo group-hover/card:translate-x-[0.9em] group-focus-visible/card:translate-x-[0.9em]">
          <span
            aria-hidden
            className="absolute -left-[0.9em] text-[0.75em] opacity-0 transition-opacity duration-500 group-hover/card:opacity-100 group-focus-visible/card:opacity-100"
          >
            ↗
          </span>
          <RollText text={item.name} className="h-[1.05em] pt-[0.05em]" />
        </span>
      </h4>
      <p className="mt-2 max-w-[48ch] text-[15px] leading-relaxed text-graphite">{item.note}</p>
      <span className="sr-only">(opens the live site in a new tab)</span>
    </motion.a>
  );
}

/** Four award sites by other studios, clearly labelled as inspiration, under an industry's own projects. */
export function InspirationStrip({ industry, label }: { industry: IndustryId; label: string }) {
  const items = INSPIRATION[industry];
  if (!items?.length) return null;
  return (
    <aside aria-labelledby={`${industry}-inspo`} className="mt-24 md:mt-36">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-ink pb-3">
        <h3 id={`${industry}-inspo`} className="font-mono text-[12px] tracking-[0.12em] text-ink uppercase">
          Inspiration — {label}
        </h3>
        <p className="text-[13px] text-mute">
          Award-winning sites by other studios that shape how we build. Not our work.
        </p>
      </div>
      <div className="mt-10 grid gap-x-5 gap-y-16 md:mt-14 md:grid-cols-2 md:gap-y-20">
        {items.map((item, k) => (
          <InspirationCard key={item.url} item={item} offset={k % 2 === 1} />
        ))}
      </div>
    </aside>
  );
}
