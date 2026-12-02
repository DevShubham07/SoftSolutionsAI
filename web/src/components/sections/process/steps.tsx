"use client";

import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { Phone, STEP_MOCKS } from "./mocks";

// The six phases from the current site, in their real order.
const STEPS = [
  {
    label: "Understand",
    tag: "We ask before we build.",
    we: "Ask hard questions and read your existing code.",
    you: "Tell us what's actually broken.",
    out: "A spec you'd approve, in plain language.",
  },
  {
    label: "Design",
    tag: "You click it before we sign.",
    we: "Architecture, UX and a clickable prototype.",
    you: "One review call. Break whatever feels wrong.",
    out: "A clickable prototype you sign off on.",
  },
  {
    label: "Build",
    tag: "Friday demos, every Friday.",
    we: "Ship in pairs, demo on Friday, deploy when tests are green.",
    you: "Come to the Friday demo and redirect when needed.",
    out: "Working software in production.",
  },
  {
    label: "Ship",
    tag: "We go live together.",
    we: "Production deploy, monitoring, a rollback ready.",
    you: "Pick the go-live moment.",
    out: "Your users on the real thing.",
  },
  {
    label: "Support",
    tag: "Same engineer, long after launch.",
    we: "On-call and maintenance by the engineers who built it.",
    you: "WhatsApp us when something breaks.",
    out: "Uptime, and the team that built it.",
  },
  {
    label: "Evolve",
    tag: "It doesn't stop at launch.",
    we: "New features and improvements, by the same hands.",
    you: "Tell us what's next on WhatsApp.",
    out: "Software that keeps growing with you.",
  },
];

const num = (k: number) => String(k + 1).padStart(2, "0");
const STEP_MS = 6000;

export function ProcessSteps() {
  return (
    <>
      <Tabs />
      <Accordion />
    </>
  );
}

/* ---------------- ≥ 768px: auto-advancing tabs ---------------- */

function Tabs() {
  const reduce = useReducedMotionSafe();
  const rootRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const fillRef = useRef<HTMLSpanElement>(null);
  const animRef = useRef<Animation | null>(null);
  const inView = useInView(rootRef, { amount: 0.35 }); // never true while display:none on phones
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const paused = hover || focus || !inView;

  // Progress fill runs 6 s on the active tab, then advances. Web Animations so it can pause mid-way.
  useEffect(() => {
    const el = fillRef.current;
    if (!el || reduce) return;
    const a = el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: STEP_MS,
      easing: "linear",
      fill: "forwards",
    });
    a.onfinish = () => setI((k) => (k + 1) % STEPS.length);
    animRef.current = a;
    return () => a.cancel();
  }, [i, reduce]);

  useEffect(() => {
    const a = animRef.current;
    if (!a || a.playState === "finished") return;
    if (paused) a.pause();
    else a.play();
  }, [paused, i]);

  const go = (k: number) => {
    setI(k);
    tabRefs.current[k]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const last = STEPS.length - 1;
    const next = ({ ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last } as Record<string, number>)[e.key];
    if (next === undefined) return;
    e.preventDefault();
    go(next);
  };

  const s = STEPS[i];
  const { Desk, Mobile } = STEP_MOCKS[i];

  return (
    <div
      ref={rootRef}
      className="mt-14 hidden md:block"
      onPointerEnter={(e: PointerEvent) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e: FocusEvent) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocus(false)}
    >
      <div role="tablist" aria-label="How we work, step by step" onKeyDown={onKeyDown} className="grid grid-cols-6 gap-4">
        {STEPS.map((t, k) => {
          const on = k === i;
          return (
            <button
              key={t.label}
              ref={(el) => {
                tabRefs.current[k] = el;
              }}
              id={`step-tab-${k}`}
              role="tab"
              type="button"
              aria-selected={on}
              aria-controls="step-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setI(k)}
              className="group relative pt-4 pb-2 text-left focus-visible:outline-offset-4"
            >
              <span className={cn("absolute inset-x-0 top-0 h-0.5 transition-colors duration-300", on ? "bg-ink" : "bg-hair group-hover:bg-mute/50")} />
              {on && !reduce && <span ref={fillRef} className="absolute inset-x-0 top-0 h-0.5 origin-left bg-accent" style={{ transform: "scaleX(0)" }} />}
              <span className="t-eyebrow block text-mute">{num(k)}</span>
              <span
                className={cn(
                  "mt-1.5 block text-[15px] font-medium tracking-[-0.01em] transition-colors lg:text-[17px]",
                  on ? "text-ink" : "text-mute group-hover:text-graphite",
                )}
              >
                {t.label}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="step-panel"
        aria-labelledby={`step-tab-${i}`}
        tabIndex={0}
        className="mt-10 grid gap-8 lg:grid-cols-12 lg:gap-12"
      >
        <div className="lg:col-span-4 lg:pt-2">
          <h3 className="t-h3">{s.tag}</h3>
          <dl className="mt-6 border-t border-hair">
            {[
              ["We do", s.we],
              ["You do", s.you],
              ["Output", s.out],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-3 border-b border-hair py-4">
                <dt className="t-eyebrow pt-[3px] text-mute">{k}</dt>
                <dd className={cn("t-body", k === "Output" ? "font-medium text-ink" : "text-graphite")}>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="lg:col-span-8">
          <div className="relative aspect-[16/9.5] overflow-hidden rounded-tile bg-stone">
            <AnimatePresence initial={false}>
              <motion.div
                key={i}
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* The desk stops short of the phone's footprint (phone right offset + width + 1rem), so the phone never
                    covers live rows; it is as tall as its content, capped to the tile, so short steps leave no empty window. */}
                <div className="absolute top-6 right-[calc(max(27%,180px)_+_2.5rem)] left-6 flex flex-col max-h-[calc(100%-3rem)] lg:top-8 lg:right-[calc(max(27%,180px)_+_3rem)] lg:left-8 lg:max-h-[calc(100%-4rem)]">
                  <Desk />
                </div>
                <Phone className="absolute right-6 -bottom-10 h-[78%] w-[27%] min-w-[180px] shadow-ring lg:right-8">
                  <Mobile />
                </Phone>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- < 768px: accordion; the open step holds its mock ---------------- */

function Accordion() {
  const [open, setOpen] = useState(0);
  return (
    <div className="mt-10 border-b border-hair md:hidden">
      {STEPS.map((s, k) => {
        const on = open === k;
        const { Mobile } = STEP_MOCKS[k];
        return (
          <div key={s.label} className="border-t border-hair">
            <h3>
              <button
                type="button"
                id={`step-acc-btn-${k}`}
                aria-expanded={on}
                aria-controls={`step-acc-${k}`}
                onClick={() => setOpen(on ? -1 : k)}
                className="flex min-h-14 w-full items-center gap-4 py-4 text-left"
              >
                <span className="t-eyebrow text-mute">{num(k)}</span>
                <span className={cn("flex-1 text-lg font-medium tracking-[-0.01em]", on ? "text-ink" : "text-graphite")}>
                  {s.label}
                </span>
                {on ? <Minus aria-hidden className="size-4 text-ink" /> : <Plus aria-hidden className="size-4 text-mute" />}
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div
                  key="body"
                  id={`step-acc-${k}`}
                  role="region"
                  aria-labelledby={`step-acc-btn-${k}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pb-8">
                    <p className="text-[17px] font-medium text-ink">{s.tag}</p>
                    <div className="mt-4 flex justify-center overflow-hidden rounded-tile bg-stone pt-6">
                      <Phone className="-mb-[6px] h-[340px] w-[188px] rounded-b-none border-b-0">
                        <Mobile />
                      </Phone>
                    </div>
                    <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="t-eyebrow text-mute">Output</span>
                      <span className="t-body text-ink">{s.out}</span>
                    </p>
                    <dl className="mt-4 space-y-2 text-[15px] leading-normal">
                      <div>
                        <dt className="inline font-medium text-ink">We do: </dt>
                        <dd className="inline text-graphite">{s.we}</dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-ink">You do: </dt>
                        <dd className="inline text-graphite">{s.you}</dd>
                      </div>
                    </dl>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
