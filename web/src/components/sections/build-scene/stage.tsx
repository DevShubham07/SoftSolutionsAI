"use client";

import { useCallback, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { AnimatePresence, motion, transform, useMotionValueEvent, useScroll } from "motion/react";
import {
  BellRing,
  CalendarCheck,
  Check,
  CloudUpload,
  FileCheck2,
  FilePlus2,
  GitBranch,
  IndianRupee,
  MessageCircle,
  MessageCircleWarning,
  MousePointerClick,
  Phone,
  Rocket,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ErpApp } from "./erp-app";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

const WEEKS = 8;

/** Six stages; widths on the rail are proportional to weeks, so Build reads as the longest stretch. */
const STAGES = [
  { name: "Understand", weeks: 1, out: "A spec you’d approve, in plain language." },
  { name: "Design", weeks: 1, out: "A clickable prototype you sign off on." },
  { name: "Build", weeks: 3, out: "Working software, demoed every Friday." },
  { name: "Ship", weeks: 1, out: "Your users on the real thing." },
  { name: "Support", weeks: 1, out: "Uptime, and the team that built it." },
  { name: "Evolve", weeks: 1, out: "Software that keeps growing with you." },
] as const;

const STARTS = STAGES.reduce<number[]>((acc, s, i) => [...acc, i ? acc[i - 1] + STAGES[i - 1].weeks : 0], []);

/** The project log. `t` is the week (float) at which each entry appears. Illustrative. */
const LOG: { t: number; icon: LucideIcon; title: string; meta: string; done?: boolean }[] = [
  { t: 0, icon: MessageCircle, title: "WhatsApp from the principal", meta: "WK 01 · MON 09:10" },
  { t: 0.35, icon: Phone, title: "Requirements call with the office", meta: "WK 01 · TUE 11:00" },
  { t: 0.75, icon: FileCheck2, title: "Spec approved", meta: "WK 01 · FRI 17:30", done: true },
  { t: 1.4, icon: MousePointerClick, title: "Prototype shared for review", meta: "WK 02 · WED 12:00" },
  { t: 1.8, icon: FileCheck2, title: "Prototype signed off", meta: "WK 02 · FRI 16:40", done: true },
  { t: 2.3, icon: GitBranch, title: "Repo created in your GitHub", meta: "WK 03 · MON 10:05" },
  { t: 3.2, icon: CloudUpload, title: "Deployed to staging", meta: "WK 04 · THU 18:20" },
  { t: 4.5, icon: CalendarCheck, title: "Friday demo booked", meta: "WK 05 · FRI 16:00" },
  { t: 5.25, icon: Rocket, title: "Live for parents", meta: "WK 06 · MON 08:00", done: true },
  { t: 5.6, icon: IndianRupee, title: "First UPI fee received", meta: "WK 06 · MON 10:42" },
  { t: 6.25, icon: MessageCircleWarning, title: "WhatsApp: receipts not sending", meta: "WK 07 · TUE 09:15" },
  { t: 6.6, icon: Wrench, title: "Fixed and deployed in 22 min", meta: "WK 07 · TUE 09:37", done: true },
  { t: 7.25, icon: FilePlus2, title: "Report cards added", meta: "WK 08 · WED 15:00" },
  { t: 7.65, icon: BellRing, title: "Fee reminders now on WhatsApp", meta: "WK 08 · FRI 11:30", done: true },
];

/** Sample project record: what the counter card tallies by week. */
const RECORD = {
  weeks: [0, 2, 5, 5.25, 6.6, 7.25, 8],
  features: [0, 0, 12, 12, 12, 14, 15],
  tests: [0, 0, 180, 186, 192, 214, 231],
  deploys: [0, 0, 18, 19, 21, 25, 28],
};

const HEADER = 64;
const SKIP_PILL =
  "inline-flex items-center gap-2 rounded-full border border-night-line px-3 py-1 font-mono text-[11px] tracking-[0.08em] whitespace-nowrap text-paper uppercase transition-colors duration-200 hover:bg-night-2";

export function BuildStage() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionSafe();
  const lenis = useLenis();
  const scrollTo = useCallback(
    (y: number) => {
      if (lenis) lenis.scrollTo(y, { immediate: reduce });
      else window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    },
    [lenis, reduce],
  );
  /** Page-Y of the stage top (minus the header) and its scrollable range, matching useScroll's offset below. */
  const metrics = () => {
    const r = ref.current!.getBoundingClientRect();
    const top = r.top + window.scrollY - HEADER;
    return { top, range: r.height - (window.innerHeight - HEADER), end: r.top + window.scrollY + r.height - HEADER };
  };
  const jumpToWeek = (w: number) => {
    const { top, range } = metrics();
    scrollTo(top + (w / WEEKS) * range);
  };
  const skip = () => scrollTo(metrics().end);
  // 0 when the stage pins under the 64px header, 1 when it un-pins.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 64px", "end end"] });
  const [scrubbed, setScrubbed] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setScrubbed(Math.round(v * WEEKS * 20) / 20));

  const t = reduce ? WEEKS : scrubbed;
  const week = Math.min(WEEKS, Math.floor(t) + 1);
  const stage = STARTS.findLastIndex((s) => t >= s);
  const fill = Math.min(1, (t - STARTS[stage]) / STAGES[stage].weeks);
  const log = LOG.filter((n) => t >= n.t).slice(-3).reverse();
  const record = (k: "features" | "tests" | "deploys") => Math.round(transform(t, RECORD.weeks, RECORD[k]));

  return (
    <div ref={ref} className="relative motion-safe:h-[250vh] motion-safe:md:h-[260vh]">
      <div className="top-16 overflow-hidden bg-night text-night-mute motion-safe:sticky motion-safe:h-[calc(100svh-4rem)]">
        <div className="shell flex h-full flex-col gap-4 py-5 md:gap-6 md:py-8">
          {/* Skip link: pinned scene only. On phones it floats in the eyebrow row; from md it gets its own row. */}
          {!reduce && (
            <div className="relative z-10 flex justify-end max-md:-mb-4 max-md:h-0 md:-mb-2">
              <button type="button" onClick={skip} className={cn(SKIP_PILL, "max-md:absolute max-md:top-[1.875rem] max-md:px-2.5 max-md:text-[10px] max-md:tracking-[0.04em]")}>
                Skip this scene <span aria-hidden>↓</span>
              </button>
            </div>
          )}
          <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:grid-rows-[auto_minmax(0,1fr)_auto] md:gap-4 lg:grid-cols-[13rem_minmax(0,1fr)_15rem] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-8 xl:grid-cols-[15rem_minmax(0,1fr)_18rem] xl:gap-x-10">
            {/* Where we are */}
            <div className="md:col-start-1 md:row-start-1">
              <p className="t-eyebrow">Sample project · School ERP</p>
              <p className="mt-3 font-mono text-[26px] leading-none tracking-[0.04em] whitespace-nowrap text-paper md:mt-4 md:text-[30px] lg:text-[26px] xl:text-[30px]">
                WEEK {String(week).padStart(2, "0")}
                <span className="text-night-mute"> / {String(WEEKS).padStart(2, "0")}</span>
              </p>
              <p className="t-eyebrow mt-2.5 text-paper">
                Stage {stage + 1} of 6 · {STAGES[stage].name}
              </p>
              <p className="mt-2 hidden max-w-[15rem] text-[15px] leading-snug md:block">{STAGES[stage].out}</p>
            </div>

            {/* The product itself */}
            <div
              role="img"
              aria-label={`Sample School ERP fee tracker at week ${week}: ${STAGES[stage].out}`}
              className="flex min-h-0 items-center md:col-span-2 md:row-start-2 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1"
            >
              <ErpApp t={t} className="max-h-full w-full" />
            </div>

            {/* Project log */}
            <ul className="flex min-w-0 flex-col gap-2.5 md:col-span-2 md:row-start-3 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1" aria-label="Project log">
              <AnimatePresence initial={false} mode="popLayout">
                {log.map((n, i) => (
                  <motion.li
                    key={n.title}
                    layout
                    initial={{ opacity: 0, y: -14 }}
                    animate={{ opacity: i === 0 ? 1 : i === 1 ? 0.62 : 0.36, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className={cn("flex items-center gap-3 rounded-panel border border-night-line bg-night-2 px-3.5 py-3", i > 0 && "max-lg:hidden")}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-night-line text-paper">
                      <n.icon className="size-4" strokeWidth={1.75} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-1.5 text-[14px] leading-snug text-paper">
                        <span className="[text-wrap:balance]">{n.title}</span>
                        {n.done && <Check className="mt-[3px] size-3.5 shrink-0" strokeWidth={2.25} aria-label="done" />}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] tracking-[0.06em]">{n.meta}</span>
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            {/* Project record (sample) */}
            <div className="flex items-center justify-between gap-4 rounded-panel bg-accent px-3.5 py-3 text-night md:col-start-2 md:row-start-1 md:block md:min-w-[18rem] md:self-end md:p-4 lg:col-start-1 lg:row-start-2 lg:min-w-0">
              <div className="flex flex-col items-start gap-1.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-3">
                <p className="t-eyebrow">Project record</p>
                <span className="rounded-full border border-night/30 px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] uppercase">Sample</span>
              </div>
              <dl className="grid grid-cols-3 gap-4 md:mt-4 md:gap-2">
                {(["features", "tests", "deploys"] as const).map((k) => (
                  <div key={k} className="flex flex-col-reverse">
                    <dt className="mt-1.5 font-mono text-[9px] tracking-[0.08em] uppercase md:text-[10px] md:tracking-[0.1em] lg:text-[9px] lg:tracking-[0.06em] xl:text-[10px] xl:tracking-[0.1em]">{k}</dt>
                    <dd className="text-[20px] leading-none font-medium tracking-[-0.03em] tabular-nums md:text-[30px] lg:text-[24px] xl:text-[30px]">{record(k)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Stage rail */}
          <ol className="flex gap-1.5" aria-label="Project stages">
            {STAGES.map((s, i) => (
              <li
                key={s.name}
                aria-current={i === stage ? "step" : undefined}
                className="min-w-0 basis-0"
                style={{ flexGrow: s.weeks }}
              >
                <Rail
                  interactive={!reduce}
                  onClick={() => jumpToWeek(STARTS[i] + 0.05)}
                >
                <span className={cn("block h-1 overflow-hidden rounded-full", i === stage ? "bg-signal/25" : "bg-night-line")}>
                  <span
                    className={cn("block h-full origin-left rounded-full transition-transform duration-300", i < stage ? "bg-accent" : "bg-signal")}
                    style={{ transform: `scaleX(${i < stage ? 1 : i === stage ? Math.max(0.06, fill) : 0})` }}
                  />
                </span>
                <span className={cn("mt-2 hidden truncate font-mono text-[11px] tracking-[0.08em] uppercase md:block", i === stage && "text-paper")}>
                  {String(i + 1).padStart(2, "0")}
                  <span className={cn(i !== stage && "max-xl:sr-only")}> {s.name}</span>
                </span>
                <span className="sr-only md:hidden">{s.name}</span>
                </Rail>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** Rail item body. A button when the scene is pinned (44px tall hit area on phones, visual bar unchanged). */
function Rail({ interactive, onClick, children }: { interactive: boolean; onClick: () => void; children: React.ReactNode }) {
  if (!interactive) return <>{children}</>;
  return (
    <button type="button" onClick={onClick} className="block w-full cursor-pointer text-left max-md:-my-5 max-md:py-5 md:rounded-sm">
      {children}
    </button>
  );
}
