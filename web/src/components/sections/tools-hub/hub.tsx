"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { Calculator, ChartColumn, ClipboardCheck, Mail, MessageCircle, ReceiptText, Send, Sheet, type LucideIcon } from "lucide-react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

const TOOLS: [string, LucideIcon][] = [
  ["WhatsApp", MessageCircle],
  ["Gmail", Mail],
  ["Tally", Calculator],
  ["Google Sheets", Sheet],
];
const OUTCOMES: [string, LucideIcon][] = [
  ["Orders logged", ClipboardCheck],
  ["Invoices reconciled", ReceiptText],
  ["Replies sent", Send],
  ["Daily report", ChartColumn],
];

type Beam = { d: string; out: boolean };

const curveH = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
};
const curveV = (x1: number, y1: number, x2: number, y2: number) => {
  const my = (y1 + y2) / 2;
  return `M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
};

function Chip({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <li className="inline-flex items-center gap-2.5 rounded-full border border-hair bg-paper px-4 py-2.5 text-[15px] whitespace-nowrap text-ink">
      <Icon className="size-4 text-graphite" strokeWidth={1.75} aria-hidden />
      {label}
    </li>
  );
}

/** Tools → hub → outcomes, with beams measured from the real chip positions (AnimatedBeam-style). */
export function HubDiagram() {
  const panel = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLUListElement>(null);
  const outs = useRef<HTMLUListElement>(null);
  const [beams, setBeams] = useState<Beam[]>([]);
  const inView = useInView(panel, { amount: 0.35 });
  const reduce = useReducedMotionSafe();

  useEffect(() => {
    const el = panel.current;
    if (!el || !hub.current || !tools.current || !outs.current) return;
    const [h0, t0, o0] = [hub.current, tools.current, outs.current];
    const measure = () => {
      const base = el.getBoundingClientRect();
      const box = (n: Element) => {
        const b = n.getBoundingClientRect();
        const l = b.left - base.left;
        const t = b.top - base.top;
        return { l, t, r: l + b.width, b: t + b.height, cx: l + b.width / 2, cy: t + b.height / 2 };
      };
      const h = box(h0);
      const tg = box(t0);
      const next: Beam[] = [];
      if (h.l > tg.r) {
        // Side by side: one beam per chip, meeting the hub's outer ring at the angle the chip sits at.
        const R = (h.r - h.l) / 2 + 8;
        const ring = (x: number, y: number) => {
          const a = Math.atan2(y - h.cy, x - h.cx);
          return [h.cx + R * Math.cos(a), h.cy + R * Math.sin(a)] as const;
        };
        for (const c of t0.children) {
          const a = box(c);
          next.push({ d: curveH(a.r, a.cy, ...ring(a.r, a.cy)), out: false });
        }
        for (const c of o0.children) {
          const a = box(c);
          next.push({ d: curveH(...ring(a.l, a.cy), a.l, a.cy), out: true });
        }
      } else {
        // Stacked (phone/tablet): one beam from the tool group down into the hub, one out to the outcomes.
        const og = box(o0.parentElement ?? o0); // the whole column, so the beam stops above its label
        next.push({ d: curveV(tg.cx, tg.b + 8, h.cx, h.t), out: false });
        next.push({ d: curveV(h.cx, h.b, og.cx, og.t - 8), out: true });
      }
      setBeams(next);
    };
    const ro = new ResizeObserver(measure);
    for (const n of [el, ...t0.children, ...o0.children]) ro.observe(n);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={panel} className="relative rounded-tile bg-stone px-5 py-10 md:px-12 md:py-16">
      <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        {beams.map((b, i) => (
          <g key={i}>
            <motion.path
              d={b.d}
              fill="none"
              className="stroke-ink/25"
              strokeWidth={1.25}
              strokeDasharray="3 5"
              initial={{ opacity: 0 }}
              animate={{ opacity: inView || reduce ? 1 : 0 }}
              transition={{ duration: 0.6, delay: reduce ? 0 : (b.out ? 0.45 : 0) + (i % 4) * 0.07 }}
            />
            {inView && !reduce && (
              <motion.path
                d={b.d}
                fill="none"
                className="stroke-accent"
                strokeWidth={2}
                strokeLinecap="round"
                initial={{ pathLength: 0.14, pathOffset: 0, opacity: 0 }}
                animate={{ pathOffset: [0, 0.86], opacity: [0, 1, 1, 0] }}
                transition={{
                  duration: 1.4,
                  ease: [0.16, 1, 0.3, 1],
                  repeat: Infinity,
                  repeatDelay: 2,
                  delay: (b.out ? 1.2 : 0.3) + (i % 4) * 0.35,
                }}
              />
            )}
          </g>
        ))}
      </svg>

      <div className="relative flex flex-col items-center gap-14 lg:flex-row lg:justify-between lg:gap-8">
        <div className="flex flex-col items-center lg:items-start">
          <p className="t-eyebrow text-mute">Your tools</p>
          <ul ref={tools} aria-label="Your tools" className="mt-4 flex flex-wrap justify-center gap-2.5 lg:flex-col lg:items-start lg:gap-3">
            {TOOLS.map(([label, icon]) => (
              <Chip key={label} label={label} icon={icon} />
            ))}
          </ul>
        </div>

        <div
          ref={hub}
          className="grid size-28 shrink-0 place-items-center rounded-full bg-paper text-center ring-2 ring-accent ring-offset-[6px] ring-offset-stone md:size-32"
        >
          <div>
            <p className="text-[19px] leading-none font-semibold tracking-[-0.01em] text-ink">SSAI</p>
            <p className="mt-2 font-mono text-[10px] tracking-[0.12em] text-mute uppercase">AI layer</p>
          </div>
        </div>

        <div className="flex flex-col items-center lg:items-end">
          <p className="t-eyebrow text-mute">What gets done</p>
          <ul ref={outs} aria-label="What gets done" className="mt-4 flex flex-wrap justify-center gap-2.5 lg:flex-col lg:items-end lg:gap-3">
            {OUTCOMES.map(([label, icon]) => (
              <Chip key={label} label={label} icon={icon} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
