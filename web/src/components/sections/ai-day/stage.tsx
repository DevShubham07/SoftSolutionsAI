"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { Phone } from "@/components/ui/phone";
import { cn } from "@/lib/utils";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { SCREENS } from "./screens";

/** One illustrative Tuesday. Product names match the AI tools on the current site. */
const EVENTS = [
  { time: "09:02", min: 542, title: "Inbox triaged", product: "AI email management",
    detail: "142 overnight emails sorted. Nine need you; three replies are already drafted." },
  { time: "10:30", min: 630, title: "Receptionist books a table", product: "AI receptionist",
    detail: "A table for four at 8 pm, booked on WhatsApp, with a note for the kitchen." },
  { time: "12:15", min: 735, title: "Invoice fields extracted", product: "AI document extractor",
    detail: "GSTIN, amount and due date read from a supplier PDF and queued for Tally." },
  { time: "14:40", min: 880, title: "Gift picker suggests a hamper", product: "AI gift picker",
    detail: "Three picks under ₹1,500 for a customer’s mother. The recommender adds a card." },
  { time: "16:05", min: 965, title: "Review answered", product: "AI review responder",
    detail: "A calm reply to a 3-star review, drafted in seconds and posted after your tap." },
  { time: "18:00", min: 1080, title: "Daily report on WhatsApp", product: "Plain-English AI dashboards",
    detail: "Sales, orders, bookings and two things to check tomorrow, in one message." },
];

// Clock keyframes: each event owns 1/6 of the scroll; the clock rolls to its time early in that slice, then holds.
// The active event is derived from the clock (below), so the two always agree.
const CLOCK_IN: number[] = [0];
const CLOCK_OUT: number[] = [520]; // 08:40
EVENTS.forEach((e, i) => {
  CLOCK_IN.push(i / 6 + (i ? 0.06 : 0.03), (i + 1) / 6);
  CLOCK_OUT.push(e.min, e.min);
});

const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

const HEADER = 64;
const SKIP_PILL =
  "inline-flex items-center gap-2 rounded-full border border-hair px-3 py-1 font-mono text-[11px] tracking-[0.08em] whitespace-nowrap text-ink uppercase transition-colors duration-200 hover:bg-stone-2";

/** Scroll progress (0..1) in the middle of an event's hold window: after the clock has rolled to its time, before the next roll. */
const holdMid = (i: number) => (i / 6 + (i ? 0.06 : 0.03) + (i + 1) / 6) / 2;

export function DayStage() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionSafe();
  const lenis = useLenis();
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const scrollTo = useCallback(
    (y: number) => {
      if (lenis) lenis.scrollTo(y, { immediate: reduce });
      else window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    },
    [lenis, reduce],
  );
  /** Same geometry as useScroll's offset below: progress 0 at stage top under the header, 1 when the stage un-pins. */
  const metrics = () => {
    const r = ref.current!.getBoundingClientRect();
    const top = r.top + window.scrollY - HEADER;
    return { top, range: r.height - (window.innerHeight - HEADER), end: r.top + window.scrollY + r.height - HEADER };
  };
  const jumpToEvent = (i: number) => {
    const { top, range } = metrics();
    scrollTo(top + holdMid(i) * range);
  };
  const skip = () => scrollTo(metrics().end);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 64px", "end end"] });
  const [idx, setIdx] = useState(0);
  const minutes = useTransform(scrollYProgress, CLOCK_IN, CLOCK_OUT);
  const clock = useTransform(minutes, fmt);
  // The highlight follows the clock: an event lights up when the clock reaches its time, never before.
  useMotionValueEvent(minutes, "change", (m) => setIdx(Math.max(0, EVENTS.filter((e) => e.min <= m).length - 1)));

  const active = reduce ? 5 : idx;
  const time = reduce ? EVENTS[5].time : clock;

  return (
    <div ref={ref} className="relative motion-safe:h-[250vh] motion-safe:lg:h-[300vh]">
      <div className="top-16 motion-safe:sticky motion-safe:h-[calc(100svh-4rem)]">
        <div className="shell relative flex h-full flex-col gap-4 py-5 lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-14 lg:py-10">
          {/* Skip link: pinned scene only. Phones: beside the clock; desktop: top-right corner. */}
          {!reduce && (
            <button type="button" onClick={skip} className={cn(SKIP_PILL, "absolute right-5 top-[3.5rem] z-10 lg:top-5 lg:right-12")}>
              Skip this scene <span aria-hidden>↓</span>
            </button>
          )}
          {/* Clock */}
          <div>
            <p className="t-eyebrow text-mute">Tuesday · a bakery-café in Pune</p>
            <p className="mt-2 font-mono text-[56px] leading-none tracking-[-0.02em] text-ink tabular-nums lg:mt-4 lg:text-[clamp(80px,8vw,120px)]">
              <motion.span>{time}</motion.span>
            </p>
            <p className="mt-6 hidden lg:block">
              <span className="rounded-full bg-accent-wash px-3 py-1.5 font-mono text-[11px] tracking-[0.1em] text-accent-ink uppercase">
                {EVENTS[active].product}
              </span>
            </p>
          </div>

          {/* Timeline: every event stays in the DOM for screen readers; phones show only the active one. */}
          <ol className="lg:border-b lg:border-hair">
            {EVENTS.map((e, i) => (
              <li
                key={e.time}
                aria-current={i === active ? "step" : undefined}
                className={cn("relative border-t border-hair py-3 pl-5 lg:py-3.5", i !== active && "max-lg:sr-only")}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-3 bottom-3 left-0 w-[3px] origin-top rounded-full bg-signal transition-transform duration-500 ease-out-expo",
                    i === active ? "scale-y-100" : "scale-y-0",
                  )}
                />
                <RowHead interactive={!reduce} tabbable={wide || i === active} onClick={() => jumpToEvent(i)}>
                  <span className={cn("font-mono text-[12px] transition-colors", i === active ? "text-ink" : "text-mute")}>{e.time}</span>
                  <span
                    className={cn(
                      "text-[17px] leading-snug transition-colors duration-300",
                      i === active ? "text-ink" : i < active ? "text-graphite" : "text-mute",
                    )}
                  >
                    {e.title}
                  </span>
                </RowHead>
                <div className={cn("grid transition-[grid-template-rows] duration-500 ease-out-expo", i === active ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <div className="overflow-hidden">
                    <p className="pt-1.5 pl-[3.25rem] text-[15px] leading-snug text-graphite">{e.detail}</p>
                    <p className="pt-2 pl-[3.25rem] font-mono text-[11px] tracking-[0.1em] text-accent-ink uppercase lg:hidden">{e.product}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {/* Phone */}
          <div className="flex min-h-0 flex-1 justify-center lg:block">
            <PhoneFrame active={active} time={time} />
          </div>

          {/* Day rail (phones) */}
          <ol className="flex gap-1.5 lg:hidden" aria-hidden={reduce || undefined}>
            {EVENTS.map((e, i) => {
              const bar = <span className={cn("block h-1 rounded-full transition-colors", i < active ? "bg-accent" : i === active ? "bg-signal" : "bg-stone-2")} />;
              return (
                <li key={e.time} className="flex-1" aria-current={i === active ? "step" : undefined}>
                  {reduce ? (
                    bar
                  ) : (
                    <button
                      type="button"
                      onClick={() => jumpToEvent(i)}
                      aria-label={`${e.time} ${e.title}`}
                      className="block w-full cursor-pointer -my-5 py-5"
                    >
                      {bar}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** Event row heading: a full-width button when the scene is pinned, a plain line otherwise. */
function RowHead({ interactive, tabbable, onClick, children }: { interactive: boolean; tabbable: boolean; onClick: () => void; children: React.ReactNode }) {
  if (!interactive) return <p className="flex items-baseline gap-3">{children}</p>;
  return (
    <button type="button" onClick={onClick} tabIndex={tabbable ? 0 : -1} className="flex w-full cursor-pointer items-baseline gap-3 text-left">
      {children}
    </button>
  );
}

function PhoneFrame({ active, time }: { active: number; time: string | MotionValue<string> }) {
  return (
    // Pinned, it fills the sticky stage; reduced motion unpins the stage, so the phone then needs its own height.
    <Phone time={time} className="relative aspect-[280/572] h-full max-h-[572px] motion-reduce:h-[min(572px,80svh)] lg:h-[572px]">
      <div className="relative flex-1">
        {SCREENS.map((Screen, i) => (
          <div
            key={i}
            className={cn(
              "absolute inset-0 flex flex-col pt-1 transition-[opacity,transform] duration-500 ease-out-expo",
              i === active ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0",
            )}
          >
            <Screen />
          </div>
        ))}
      </div>
    </Phone>
  );
}
