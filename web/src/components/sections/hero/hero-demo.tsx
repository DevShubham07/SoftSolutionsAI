"use client";

import { useEffect, useRef, useState, type ComponentType, type FocusEvent, type PointerEvent } from "react";
import { motion, useInView } from "motion/react";
import { Pill } from "@/components/ui/pill";
import { cn, snapIndex } from "@/lib/utils";
import { BankMock, ErpMock, PosMock, ShopMock } from "../services/mocks/industry";
import { ChatMock } from "../services/mocks/ai";
import type { MockProps } from "../services/mocks/kit";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

/** Each request a visitor might type, the product UI that answers it, and the services tile that shows more. */
const DEMOS: { prompt: string; label: string; href: string; Mock: ComponentType<MockProps> }[] = [
  { prompt: "Fee tracker for my school", label: "School ERP", href: "#svc-school", Mock: ErpMock },
  { prompt: "Table booking for my restaurant", label: "Restaurant POS", href: "#svc-restaurant", Mock: PosMock },
  { prompt: "An online store that takes UPI", label: "E-commerce", href: "#svc-store", Mock: ShopMock },
  { prompt: "Fraud alerts on our transactions", label: "Core banking", href: "#svc-banking", Mock: BankMock },
  { prompt: "An AI that answers customers on WhatsApp", label: "AI layer", href: "#svc-chatbot", Mock: ChatMock },
];

const TYPE_MS = 42; // per character
const HOLD_MS = 2600; // typed prompt stays up; ~4 s per prompt in total

export function HeroDemo() {
  const reduce = useReducedMotionSafe();
  const rootRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { amount: 0.3 });

  const [i, setI] = useState(0);
  const [n, setN] = useState(DEMOS[0].prompt.length); // first paint shows the whole first prompt
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [swiped, setSwiped] = useState(false); // a visitor swiped the strip: they drive from here
  const paused = hover || focus || swiped || !inView || reduce;

  // Typewriter + cycle.
  useEffect(() => {
    if (paused) return;
    const full = DEMOS[i].prompt.length;
    const t =
      n < full
        ? setTimeout(() => setN(n + 1), TYPE_MS)
        : setTimeout(() => {
            setI((i + 1) % DEMOS.length);
            setN(0);
          }, HOLD_MS);
    return () => clearTimeout(t);
  }, [i, n, paused]);

  const select = (k: number) => {
    setI(k);
    setN(DEMOS[k].prompt.length);
  };

  // Carousel layout (below xl): keep the active card in view, and let a swipe pick the prompt.
  const iRef = useRef(i);
  const programmatic = useRef(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    iRef.current = i;
    const el = stripRef.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card || el.scrollWidth <= el.clientWidth + 1) return;
    const max = el.scrollWidth - el.clientWidth;
    const left = Math.min(max, card.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft));
    if (Math.abs(left - el.scrollLeft) < 2) return;
    programmatic.current = true;
    el.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [i, reduce]);

  const onStripScroll = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = stripRef.current;
      if (!el) return;
      if (programmatic.current) {
        programmatic.current = false;
        return;
      }
      const k = snapIndex(el, DEMOS.length);
      if (k !== iRef.current) {
        setSwiped(true);
        select(k);
      }
    }, 120);
  };

  const onPointer = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(on);
  };
  const onFocus = (e: FocusEvent) => setFocus((e.target as HTMLElement).matches(":focus-visible"));
  const onBlur = (e: FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false);
  };

  const d = DEMOS[i];
  const shown = reduce ? d.prompt : d.prompt.slice(0, n);

  return (
    <div ref={rootRef} onPointerEnter={onPointer(true)} onPointerLeave={onPointer(false)} onFocus={onFocus} onBlur={onBlur}>
      {/* Hero prompt card */}
      <div className="relative z-10 mx-auto mt-9 max-w-[560px] rounded-[20px] border border-hair bg-paper p-5 text-left shadow-ring md:mt-12">
        <p className="t-eyebrow text-mute">What do you need built?</p>
        <p className="mt-3 min-h-[3.25rem] text-lg leading-[1.45] text-ink sm:min-h-[1.45em]">
          <span className="sr-only">{d.prompt}</span>
          <span aria-hidden>
            {shown}
            <Caret still={reduce} />
          </span>
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-hair pt-4">
          {/* Jumps to the scroll-driven build scene; no play glyph, since nothing plays by itself. */}
          <Pill href="#build" variant="ghost" size="sm" className="px-3.5 max-sm:hidden">
            Watch it get built <span aria-hidden>↓</span>
          </Pill>
          <div role="group" aria-label="Example requests" className="-ml-2 flex sm:ml-0">
            {DEMOS.map((x, k) => (
              <button
                key={x.label}
                type="button"
                onClick={() => select(k)}
                aria-label={x.prompt}
                aria-pressed={k === i}
                className="group grid h-11 w-9 place-items-center rounded-full"
              >
                <span
                  className={cn(
                    "h-1.5 rounded-full transition-[width,background-color] duration-500 ease-out-expo",
                    k === i ? "w-4 bg-ink" : "w-1.5 bg-ink/15 group-hover:bg-mute",
                  )}
                />
              </button>
            ))}
          </div>
          <Pill href={d.href} arrow size="sm" aria-label={`Show me: ${d.label}`}>
            Show me
          </Pill>
        </div>
      </div>

      {/* Demo strip: one live product UI per request */}
      <div className="mt-10 md:mt-12">
        <div
          ref={stripRef}
          onScroll={onStripScroll}
          className={cn(
            "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            "md:-mx-12 md:scroll-px-12 md:px-12",
            "xl:mx-0 xl:grid xl:grid-cols-5 xl:items-end xl:gap-4 xl:overflow-visible xl:p-0",
          )}
        >
          {DEMOS.map((x, k) => {
            const on = k === i;
            return (
              <button
                key={x.label}
                type="button"
                onClick={() => select(k)}
                aria-pressed={on}
                aria-label={`${x.label}: ${x.prompt}`}
                className={cn(
                  "relative h-72 w-[80%] shrink-0 snap-start overflow-hidden rounded-tile bg-stone p-3 text-left outline-2 outline-offset-3",
                  "transition-[height,opacity,outline-color] duration-500 ease-out-expo sm:w-[46%] lg:w-[31%] xl:w-auto",
                  on ? "outline-accent xl:h-[268px]" : "opacity-70 outline-transparent hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-ink xl:h-[216px]",
                )}
              >
                <div aria-hidden className="h-[calc(100%-2.75rem)] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_72%,transparent)]">
                  <x.Mock key={on ? "on" : "off"} live={on && inView} />
                </div>
                <span className="absolute bottom-3 left-3 rounded-full border border-hair bg-paper px-2.5 py-1.5 font-mono text-[10px] leading-none tracking-[0.12em] text-ink uppercase">
                  {x.label}
                </span>
              </button>
            );
          })}
        </div>
        <p aria-hidden className="mt-3 font-mono text-[12px] tracking-[0.12em] text-mute xl:hidden">
          {i + 1} / {DEMOS.length}
        </p>
      </div>
    </div>
  );
}

function Caret({ still }: { still: boolean }) {
  const cls = "ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-ink";
  if (still) return <span className={cls} />;
  return (
    <motion.span
      className={cls}
      animate={{ opacity: [1, 1, 0, 0] }}
      transition={{ duration: 1.05, times: [0, 0.5, 0.5, 1], repeat: Infinity, ease: "linear" }}
    />
  );
}
