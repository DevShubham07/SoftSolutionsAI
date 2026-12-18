"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { STOPS } from "@/components/sections/voyage/data";

const EASE = [0.16, 1, 0.3, 1] as const;
const WORD = "Work";

/**
 * S1: the /samples h1. After the preloader wipes away, the letters rise in leaning back and straighten as they land;
 * the count and a ↘ arrow follow. On scroll the title drifts down and shrinks, so the cards slide up over it.
 */
export function SamplesHero() {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 700], [0, 220]);
  const scale = useTransform(scrollY, [0, 700], [1, 0.88]);
  const fade = useTransform(scrollY, [0, 500], [1, 0.25]);

  const state = "shown";
  return (
    <section className="flex min-h-[calc(100svh-5rem)] w-full flex-col justify-center px-6 pt-24 pb-12 md:px-12 lg:px-16">
      <motion.div style={{ y, scale, opacity: fade }} className="relative w-fit origin-bottom-left">
        <h1 className="flex text-[clamp(6.5rem,27vw,26rem)] leading-[0.82] font-medium tracking-[-0.07em] text-ink">
          <span className="sr-only">Our work</span>
          {[...WORD].map((ch, i) => (
            <span key={i} aria-hidden className="block overflow-hidden pb-[0.06em]">
              <motion.span
                className="block origin-bottom-left"
                initial="hidden"
                animate={state}
                variants={{ hidden: { y: "105%", skewY: 12, rotate: 4 }, shown: { y: "0%", skewY: 0, rotate: 0 } }}
                transition={{ duration: 1.3, ease: EASE, delay: 0.05 + i * 0.07 }}
              >
                {ch}
              </motion.span>
            </span>
          ))}
        </h1>
        <motion.span
          aria-hidden
          initial="hidden"
          animate={state}
          variants={{ hidden: { opacity: 0, y: 12 }, shown: { opacity: 1, y: 0 } }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
          className="absolute top-[0.6em] -right-[1.6em] flex flex-col items-center gap-[0.6em] font-mono text-[clamp(1rem,3vw,2.5rem)] leading-none text-mute"
        >
          {String(STOPS.length).padStart(2, "0")}
          <span className="text-[1.3em] text-ink">↘</span>
        </motion.span>
      </motion.div>
    </section>
  );
}
