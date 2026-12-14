"use client";

import { useLenis } from "lenis/react";
import { motion } from "motion/react";
import { useEffect, useState, type MouseEvent } from "react";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { INDUSTRIES, STOPS, stopsIn } from "../voyage/data";
import { ProjectCursor } from "./cursor";
import { InspirationStrip } from "./inspiration-strip";
import { OpenSlotCard, ProjectCard } from "./project-card";
import { ScrollBendProvider } from "./scroll-bend";

const EASE = [0.16, 1, 0.3, 1] as const;
const pad = (n: number) => String(n).padStart(2, "0");

/** Text that slides up out of a mask when it scrolls into view. */
function MaskUp({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    // The observer sits on the unclipped wrapper: the moving text starts clipped out, so it can never "enter view" itself.
    <motion.span
      className={cn("block overflow-hidden pb-[0.08em]", className)}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
    >
      <motion.span
        className="block"
        variants={{ hidden: { y: "110%" }, shown: { y: "0%" } }}
        transition={{ duration: 1, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </motion.span>
  );
}

/** The /samples work list: one chapter per industry, a sticky industry index, and a pointer-following "View" cursor. */
export function Projects() {
  const [active, setActive] = useState<string>(INDUSTRIES[0].id);
  const lenis = useLenis();

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.industry!);
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    document.querySelectorAll<HTMLElement>("[data-industry]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (!lenis) return;
    e.preventDefault();
    lenis.scrollTo(`#${id}`, { offset: -40 });
  };

  let n = 0; // running project number across chapters
  return (
    <ScrollBendProvider>
      <section aria-label="Projects by industry" className="relative z-10 bg-paper pb-12 md:pb-[72px]">
        <ProjectCursor />

        <nav aria-label="Industries" className="sticky top-16 z-30 py-3">
          <div className="shell">
            <ol className="[scrollbar-width:none] mx-auto flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-hair bg-paper/80 p-1 shadow-ring backdrop-blur-md">
              {INDUSTRIES.map((ind, i) => (
                <li key={ind.id} className="shrink-0">
                  <a
                    href={`#${ind.id}`}
                    onClick={(e) => jump(e, ind.id)}
                    aria-current={active === ind.id ? "location" : undefined}
                    className="relative flex min-h-10 items-center gap-2 rounded-full px-4 text-[14px] text-graphite transition-colors aria-[current]:text-paper"
                  >
                    {active === ind.id && (
                      <motion.span
                        layoutId="industry-pill"
                        transition={{ duration: 0.5, ease: EASE }}
                        className="absolute inset-0 rounded-full bg-ink"
                      />
                    )}
                    <span className="relative font-mono text-[11px] opacity-70">{pad(i + 1)}</span>
                    <span className="relative">{ind.label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <div className="shell mt-10 flex flex-col gap-32 md:mt-16 md:gap-48">
          {INDUSTRIES.map((ind, i) => {
            const stops = stopsIn(ind.id);
            return (
              <section key={ind.id} id={ind.id} data-industry={ind.id} aria-labelledby={`${ind.id}-title`}>
                <header className="grid gap-6 border-t border-hair pt-8 md:grid-cols-12 md:items-end md:pt-10">
                  <div className="md:col-span-8">
                    <p className="font-mono text-[12px] tracking-[0.12em] text-mute uppercase">
                      <MaskUp>
                        {pad(i + 1)} / {pad(INDUSTRIES.length)} —{" "}
                        {stops.length
                          ? `${pad(stops.length)} ${stops.length === 1 ? "project" : "projects"}`
                          : "Now booking"}
                      </MaskUp>
                    </p>
                    <h2
                      id={`${ind.id}-title`}
                      className="mt-3 text-[clamp(3rem,1.5rem+7vw,7.5rem)] leading-[0.92] font-medium tracking-[-0.055em] text-ink"
                    >
                      <MaskUp delay={0.05}>{ind.label}</MaskUp>
                    </h2>
                  </div>
                  <p className="t-body max-w-[38ch] text-graphite md:col-span-4 md:pb-3">
                    <MaskUp delay={0.15}>{ind.blurb}</MaskUp>
                  </p>
                </header>

                <div className="mt-12 grid gap-x-5 gap-y-20 md:mt-16 md:grid-cols-2 md:gap-y-28">
                  {stops.length ? (
                    stops.map((s, k) => {
                      const wide = k === stops.length - 1 && k % 2 === 0;
                      return (
                        <ProjectCard
                          key={s.slug}
                          stop={s}
                          index={n++}
                          total={STOPS.length}
                          offset={k % 2 === 1}
                          wide={wide}
                        />
                      );
                    })
                  ) : (
                    <OpenSlotCard label={ind.label} href={SITE.whatsapp} />
                  )}
                </div>

                <InspirationStrip industry={ind.id} label={ind.label} />
              </section>
            );
          })}
        </div>
      </section>
    </ScrollBendProvider>
  );
}
