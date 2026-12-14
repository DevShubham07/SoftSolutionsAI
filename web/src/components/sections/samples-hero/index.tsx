"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useCallback, useState } from "react";
import { INDUSTRIES, STOPS } from "@/components/sections/voyage/data";
import { Preloader } from "@/components/sections/projects/preloader";

const EASE = [0.16, 1, 0.3, 1] as const;
const WORD = "Work";

/**
 * S1: the /samples h1. After the preloader wipes away, the letters rise in leaning back and straighten as they land;
 * the count and a ↘ arrow follow. On scroll the title drifts down and shrinks, so the cards slide up over it.
 */
export function SamplesHero() {
  const [ready, setReady] = useState(false);
  const done = useCallback(() => setReady(true), []);
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 700], [0, 220]);
  const scale = useTransform(scrollY, [0, 700], [1, 0.88]);
  const fade = useTransform(scrollY, [0, 500], [1, 0.25]);

  const state = ready ? "shown" : "hidden";
  return (
    <section className="shell pt-28 pb-10 md:pt-36 md:pb-14">
      <Preloader onDone={done} />
      <motion.div style={{ y, scale, opacity: fade }} className="relative w-fit origin-bottom-left">
        <h1 className="flex text-[clamp(6rem,24vw,22rem)] leading-[0.82] font-medium tracking-[-0.07em] text-ink">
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

      <motion.div
        initial="hidden"
        animate={state}
        variants={{ hidden: { opacity: 0, y: 20 }, shown: { opacity: 1, y: 0 } }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.45 }}
        className="relative z-10 mt-10 grid gap-6 border-t border-hair bg-paper pt-6 md:grid-cols-12"
      >
        <p className="t-body max-w-[46ch] text-graphite md:col-span-6">
          Sites and software we&apos;ve shipped for restaurants, schools, brands and growing companies. Uptownie, DhanBoost and
          Swashaa run live for their businesses; the rest we built in-house. Every one is a real build you can open.
        </p>
        <p className="font-mono text-[11px] leading-6 tracking-[0.12em] text-mute uppercase md:col-span-5 md:col-start-8">
          {INDUSTRIES.map((x) => x.label).join(" • ")}
        </p>
      </motion.div>
    </section>
  );
}
