"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Chip, Meta, Panel, useSteps, type MockProps, type Tone } from "./kit";

const rise = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
};

/* ---------------- AI chatbot on WhatsApp ---------------- */

/** step 0: question · 1: assistant typing · 2: answer */
export function ChatMock({ live, loop }: MockProps) {
  const s = useSteps(3, live, { loop, ms: 1500 });
  return (
    <Panel className="p-3">
      <div className="flex items-center gap-2 border-b border-ui-line pb-2">
        <span className="grid size-6 place-items-center rounded-full bg-ui-ok-bg font-mono text-[10px] text-ui-ok">S</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-medium text-ui-ink">Sharma Sweets · assistant</span>
          <span className="block font-mono text-[8.5px] text-ui-ok">online · WhatsApp</span>
        </span>
      </div>
      <div className="mt-2.5 space-y-2 text-[11px] leading-snug">
        <div className="mr-6 rounded-[10px] rounded-tl-[3px] bg-ui-panel px-2.5 py-1.5 text-ui-ink">
          Do you deliver to Indiranagar?
          <span className="mt-0.5 block text-right font-mono text-[8px] text-ui-ink-2">18:40</span>
        </div>
        <div className="min-h-[58px]">
          <AnimatePresence mode="wait" initial={false}>
            {s === 1 && (
              <motion.div key="typing" {...rise} className="ml-auto flex w-12 items-center justify-center gap-1 rounded-[10px] bg-ui-ok-bg py-2.5">
                {[0, 1, 2].map((d) => (
                  <motion.span
                    key={d}
                    className="size-1 rounded-full bg-ui-ok"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }}
                  />
                ))}
              </motion.div>
            )}
            {s === 2 && (
              <motion.div key="answer" {...rise} className="ml-6 rounded-[10px] rounded-tr-[3px] bg-ui-ok-bg px-2.5 py-1.5 text-ui-ink">
                Yes, in 45 min across Indiranagar and Koramangala. Shall I repeat your last order?
                <span className="mt-0.5 block text-right font-mono text-[8px] text-ui-ok">✓✓ 18:41</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Panel>
  );
}

/* ---------------- Inbox triage ---------------- */

const MAIL: { from: string; subj: string; tag: string; tone: Tone }[] = [
  { from: "Mehta Steel Traders", subj: "PO #4471, invoice attached", tag: "Invoice", tone: "accent" },
  { from: "Rajesh Builders", subj: "Quote for 40 units?", tag: "Lead", tone: "ok" },
  { from: "Payments desk", subj: "Gateway timeout at checkout", tag: "Urgent", tone: "bad" },
  { from: "Unknown sender", subj: "Claim your crypto bonus", tag: "Spam", tone: "mute" },
];

export function InboxMock({ live, loop }: MockProps) {
  const s = useSteps(MAIL.length + 1, live, { loop, ms: 800 });
  return (
    <Panel className="p-3">
      <div className="flex items-center justify-between gap-2">
        <Meta className="text-ui-ink">Inbox · sorted by AI</Meta>
        <Meta className="text-accent-ink">{s > 0 ? `${s} sorted` : "sorting"}</Meta>
      </div>
      <ul className="mt-2">
        {MAIL.map((m, k) => {
          const done = s > k;
          const spam = done && m.tag === "Spam";
          return (
            <li key={m.from} className="flex items-center justify-between gap-2 border-b border-ui-line py-1.5 last:border-0">
              <span className={cn("min-w-0 transition-opacity duration-500", spam && "opacity-45")}>
                <span className="block truncate text-[11px] font-medium text-ui-ink">{m.from}</span>
                <span className={cn("block truncate text-[10px] text-ui-ink-2", spam && "line-through")}>{m.subj}</span>
              </span>
              <Chip tone={done ? m.tone : "mute"} className={cn("transition-opacity duration-500", done ? "opacity-100" : "opacity-0")}>
                {m.tag}
              </Chip>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ---------------- Document extractor ---------------- */

const FIELDS = [
  ["GSTIN", "27AABCU9603R1ZM"],
  ["Invoice no.", "INV-2291"],
  ["Amount", "₹8,471.30"],
  ["Due date", "15 Apr 2026"],
] as const;

export function DocMock({ live, loop }: MockProps) {
  const s = useSteps(FIELDS.length + 1, live, { loop, ms: 700 });
  return (
    <div className="grid grid-cols-[0.8fr_1.2fr] gap-2">
      {/* the source invoice, tiny */}
      <Panel className="relative overflow-hidden p-2.5 text-[7.5px] leading-[1.5] text-ui-ink-2">
        <p className="font-mono text-[7px] tracking-[0.1em] text-ui-ink">TAX INVOICE</p>
        <p className="mt-1 text-ui-ink">Mehta Steel Traders</p>
        <p>Bhiwandi, Maharashtra</p>
        <p className="mt-1">MS angle 40×40 · 12 pcs</p>
        <p>CGST 9% · SGST 9%</p>
        <p className="mt-1 font-medium text-ui-ink">Total ₹8,471.30</p>
        {/* scanning line */}
        <span
          className="absolute inset-x-0 h-px bg-accent/70 transition-[top] duration-700 ease-out-expo"
          style={{ top: `${12 + Math.min(s, FIELDS.length) * 20}%` }}
        />
      </Panel>
      <Panel className="p-2.5">
        <div className="flex items-center justify-between">
          <Meta className="text-ui-ink">Extracted</Meta>
          <Chip tone={s > FIELDS.length - 1 ? "ok" : "mute"}>{s > FIELDS.length - 1 ? "Done" : "Reading"}</Chip>
        </div>
        <dl className="mt-1.5">
          {FIELDS.map(([k, v], i) => (
            <div key={k} className="flex items-center justify-between gap-2 border-b border-ui-line py-[5px] last:border-0">
              <dt className="font-mono text-[8.5px] text-ui-ink-2 uppercase">{k}</dt>
              <dd
                className={cn(
                  "truncate text-[10.5px] font-medium text-ui-ink tabular-nums transition-opacity duration-500",
                  s > i ? "opacity-100" : "opacity-0",
                )}
              >
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}

/* ---------------- Plain-English dashboards ---------------- */

const BRANCHES = [
  ["Mumbai", 100, "₹5.7L"],
  ["Pune", 74, "₹4.2L"],
  ["Bengaluru", 67, "₹3.8L"],
] as const;

export function DashMock({ live, loop }: MockProps) {
  const s = useSteps(3, live, { loop, ms: 1300 });
  return (
    <Panel className="p-3">
      <div className="flex items-center gap-2 rounded-full border border-ui-line bg-ui-panel py-1.5 pr-1.5 pl-3">
        <span className="min-w-0 flex-1 truncate text-[11px] text-ui-ink">Which branch sold most this week?</span>
        <span className="rounded-full bg-ui-ink px-2 py-1 font-mono text-[8.5px] text-paper">ASK</span>
      </div>
      <div className="mt-3 space-y-2">
        {BRANCHES.map(([city, pct, v]) => (
          <div key={city} className="grid grid-cols-[4.2rem_1fr_2.6rem] items-center gap-2 text-[10.5px]">
            <span className="text-ui-ink-2">{city}</span>
            <span className="h-2 overflow-hidden rounded-full bg-ui-panel">
              <span
                className="block h-full rounded-full bg-accent transition-[width] duration-1000 ease-out-expo"
                style={{ width: s >= 1 ? `${pct}%` : "0%" }}
              />
            </span>
            <span className="text-right text-ui-ink tabular-nums">{v}</span>
          </div>
        ))}
      </div>
      <p className={cn("mt-3 text-[11px] text-ui-ink transition-opacity duration-500", s >= 2 ? "opacity-100" : "opacity-0")}>
        Mumbai, up 12% on last week.
      </p>
    </Panel>
  );
}
