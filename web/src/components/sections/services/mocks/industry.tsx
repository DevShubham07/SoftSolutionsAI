"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { Chip, LiveDot, Meta, Panel, useSteps, type MockProps, type Tone } from "./kit";

const rise = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
};

/* ---------------- School ERP: fee ledger ---------------- */

const STUDENTS = [
  { name: "Aarav Sharma", cls: "Class 8B · Roll 14", amt: "₹12,400" },
  { name: "Diya Patel", cls: "Class 6A · Roll 29", amt: "₹9,800" },
  { name: "Kabir Singh", cls: "Class 10C · Roll 08", amt: "₹14,200" },
];
/** Already-paid rows that only the tall (xl, 2-row) hero tile has room for. */
const MORE_STUDENTS = [
  { name: "Ishaan Gupta", cls: "Class 9A · Roll 03", amt: "₹13,100" },
  { name: "Meera Iyer", cls: "Class 7B · Roll 21", amt: "₹10,600" },
  { name: "Rohan Verma", cls: "Class 5C · Roll 17", amt: "₹8,900" },
];

/** Rupees in Indian grouping, e.g. 3849800 → "₹38,49,800" (no Intl, so server and client always agree). */
function inr(n: number) {
  const d = String(Math.round(n));
  const last3 = d.slice(-3);
  const rest = d.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `₹${rest ? `${rest},${last3}` : last3}`;
}

/** Term 2 ledger totals. Collected + pending is the whole term, so the % collected and the bar follow the money. */
const TERM = { collected: 3840000, pending: 236000, invoices: 18 };
const DIYA_FEE = 9800;
const KABIR_FEE = 14200;
const TERM_TOTAL = TERM.collected + TERM.pending;
const pctOf = (collected: number) => Number(((collected / TERM_TOTAL) * 100).toFixed(1));

/** Interactive flow: idle → sending (0ms) → sent (600ms, WhatsApp chips) → paid (2.0s, Kabir pays by UPI). */
type Flow = "idle" | "sending" | "sent" | "paid";
const FLOW_MS = { sent: 600, paid: 2000 } as const;
const COUNT_UP_S = 0.9;

type ErpProps = MockProps & {
  full?: boolean;
  /**
   * Services hero tile only (needs `full`): adds a real "Send reminders" button to the header. Before the first click
   * the auto-story still plays (Diya pays), leaving Kabir overdue for the visitor; the click stops the story for good.
   */
  interactive?: boolean;
  /** Called on the first click of "Send reminders" (the tile hides its "Try it" hint). */
  onSend?: () => void;
};

/**
 * step 0: Diya pending, Kabir overdue · 1: Kabir reminded on WhatsApp · 2: Diya pays by UPI.
 * Interactive: step 0 → 1 (Diya pays); the reminder is the visitor's to send.
 */
export function ErpMock({ live, loop, full, interactive: interactiveProp, onSend }: ErpProps) {
  const interactive = !!(interactiveProp && full);
  const reduce = useReducedMotionSafe();
  // Once the visitor clicks, the story freezes on the step it had reached.
  const [frozen, setFrozen] = useState<number | null>(null);
  const story = useSteps(interactive ? 2 : 3, live && frozen === null, { loop });
  const s = frozen ?? story;
  const [flow, setFlow] = useState<Flow>("idle");
  const [gain, setGain] = useState(0); // 0..1 share of Kabir's fee counted into "Collected"
  const btnRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const tween = useRef<{ stop: () => void } | null>(null);

  const stop = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    tween.current?.stop();
    tween.current = null;
  };
  useEffect(() => stop, []);

  const send = () => {
    if (flow !== "idle") return; // aria-disabled, so focus stays on the button
    if (frozen === null) {
      setFrozen(s);
      onSend?.();
    }
    if (reduce) {
      setFlow("paid");
      setGain(1);
      return;
    }
    setFlow("sending");
    timers.current.push(
      window.setTimeout(() => setFlow("sent"), FLOW_MS.sent),
      window.setTimeout(() => {
        setFlow("paid");
        tween.current = animate(0, 1, { duration: COUNT_UP_S, ease: [0.16, 1, 0.3, 1], onUpdate: setGain });
      }, FLOW_MS.paid),
    );
  };

  const reset = () => {
    stop();
    setFlow("idle");
    setGain(0);
    btnRef.current?.focus(); // the Reset button is about to unmount
  };

  const diyaPaid = interactive ? s >= 1 : s >= 2;
  const kabirPaid = flow === "paid";
  const whatsapped = flow === "sent" || flow === "paid";
  const status: [Tone, string][] = [
    ["ok", "Paid"],
    diyaPaid ? ["ok", "Paid · UPI"] : ["warn", "Pending"],
    interactive ? (kabirPaid ? ["ok", "Paid · UPI"] : ["bad", "Overdue"]) : s >= 1 ? ["accent", "Reminded"] : ["bad", "Overdue"],
  ];
  /** Rows that get a "WhatsApp sent ✓" chip: everyone still owing when the reminders went out. */
  const chipped = [false, interactive && whatsapped && !diyaPaid, interactive && whatsapped];

  const base = diyaPaid ? TERM.collected + DIYA_FEE : TERM.collected;
  const paidIn = KABIR_FEE * gain;
  const collected = base + paidIn;
  const pending = TERM_TOTAL - collected;
  const invoices = TERM.invoices - (diyaPaid ? 1 : 0) - (kabirPaid ? 1 : 0);
  const pct = pctOf(collected);
  // The bar jumps to its target and eases there itself (its own CSS transition).
  const barPct = pctOf(base + (kabirPaid ? KABIR_FEE : 0));

  if (!full) {
    return (
      <Panel className="p-3">
        <div className="flex items-center justify-between">
          <Meta>Fee ledger · Term 2</Meta>
          <LiveDot />
        </div>
        <p className="mt-2.5 text-[11px] text-ui-ink-2">Collected</p>
        <p className="text-[19px] leading-tight font-medium tracking-tight text-ui-ink tabular-nums">
          {s >= 2 ? "₹38.5L" : "₹38.4L"}
        </p>
        <Bar pct={pct} className="mt-2" />
        <ul className="mt-3 space-y-2">
          {STUDENTS.map((st, k) => (
            <li key={st.name} className="flex items-center justify-between gap-2 text-[11px] text-ui-ink">
              <span className="truncate">{st.name}</span>
              <Chip tone={status[k][0]}>{status[k][1].split(" ")[0]}</Chip>
            </li>
          ))}
        </ul>
      </Panel>
    );
  }

  const label = flow === "idle" ? "Send reminders" : flow === "paid" ? "Reminders sent ✓" : "Sending…";
  const announce =
    flow === "sending"
      ? "Sending fee reminders on WhatsApp."
      : flow === "sent"
        ? "WhatsApp reminders sent."
        : flow === "paid"
          ? `Kabir Singh paid ${inr(KABIR_FEE)} by UPI. Collected ${inr(collected)}. Defaulters: 2 students.`
          : "";

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex min-w-0 items-center gap-2" aria-hidden={interactive || undefined}>
          <span className="size-2 shrink-0 rounded-full bg-ui-ok" />
          <Meta className={cn("text-ui-ink", interactive && "min-w-0 truncate py-px")}>Demo school<span className={cn(interactive && "max-sm:hidden")}> · Fees &amp; recon</span></Meta>
        </span>
        {interactive ? (
          <span className="flex shrink-0 items-center">
            {flow === "paid" && (
              <button
                type="button"
                onClick={reset}
                className="-my-1.5 h-11 rounded-full px-2.5 font-mono text-[10px] tracking-[0.1em] text-ui-ink-2 uppercase underline underline-offset-2 transition-colors duration-200 hover:text-ui-ink"
              >
                Reset
              </button>
            )}
            {/* 44px hit area (h-11), drawn as a 32px pill; -my keeps the header row its old height. */}
            <button
              ref={btnRef}
              type="button"
              onClick={send}
              aria-disabled={flow !== "idle" || undefined}
              className={cn("group/send -my-1.5 flex h-11 items-center outline-none", flow !== "idle" && "cursor-default")}
            >
              <span
                className={cn(
                  "flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium whitespace-nowrap transition-colors duration-200",
                  "group-focus-visible/send:outline-2 group-focus-visible/send:outline-offset-3 group-focus-visible/send:outline-accent",
                  flow === "idle" && "bg-ui-ink text-paper group-hover/send:bg-ui-ink/85 group-active/send:bg-ui-ink/75",
                  (flow === "sending" || flow === "sent") && "bg-ui-panel text-ui-ink-2 ring-1 ring-ui-line",
                  flow === "paid" && "bg-ui-ok-bg text-ui-ok",
                )}
              >
                {label}
              </span>
            </button>
            <span className="sr-only" aria-live="polite">
              {announce}
            </span>
          </span>
        ) : (
          <Meta>Term 2 · live</Meta>
        )}
      </div>
      {/* lg: wide 2×1 tile, ledger left + stats right. xl: tall 2-row tile, stats across the top + a longer ledger. */}
      <div className="grid gap-2 lg:grid-cols-[1.6fr_1fr] xl:grid-cols-1" aria-hidden={interactive || undefined}>
        <div className="grid grid-cols-2 gap-2 lg:order-2 lg:grid-cols-1 xl:order-1 xl:grid-cols-3">
          <Stat k="Total collected" v={inr(collected)} note={`${pct}% collected`} tone="ok" />
          <Stat k="Pending" v={inr(pending)} note={`${invoices} invoices out`} tone="warn" />
          <Stat
            k="Defaulters"
            v={kabirPaid ? "2 students" : "3 students"}
            note={(interactive ? whatsapped : s >= 1) ? "WhatsApp alerts sent" : "Alerts queued"}
            tone="bad"
            className="max-lg:hidden"
          />
        </div>
        <Panel className="px-3 py-2 lg:order-1 xl:order-2">
          <div className="grid grid-cols-[1fr_auto_5.5rem] items-center gap-3 border-b border-ui-line pb-1.5">
            <Meta>Student &amp; class</Meta>
            <Meta>Amount</Meta>
            <Meta className="text-right">Status</Meta>
          </div>
          {[...STUDENTS, ...MORE_STUDENTS].map((st, k) => (
            <div
              key={st.name}
              className={cn(
                "grid grid-cols-[1fr_auto_5.5rem] items-center gap-3 py-2 text-[12px]",
                k < STUDENTS.length - 1 ? "border-b border-ui-line" : k < STUDENTS.length + MORE_STUDENTS.length - 1 && "xl:border-b xl:border-ui-line",
                k >= STUDENTS.length && "hidden xl:grid",
                // Interactive: shorter tiles drop paid rows so Kabir (the row the click changes) stays above the fade.
                interactive && k === 0 && "max-xl:hidden",
                interactive && k === 1 && "max-lg:hidden",
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-ui-ink">{st.name}</span>
                {chipped[k] ? (
                  // Same line box as the class line below (9.5px × 1.5), so the chip never grows the row.
                  <span className="flex h-[1.5em] min-w-0 items-center gap-1.5 text-[9.5px]">
                    <span className="truncate font-mono text-ui-ink-2 max-sm:hidden">{st.cls}</span>
                    <WhatsAppChip reduce={reduce} />
                  </span>
                ) : (
                  <span className="block truncate font-mono text-[9.5px] text-ui-ink-2">{st.cls}</span>
                )}
              </span>
              <span className="text-ui-ink tabular-nums">{st.amt}</span>
              <span className="text-right">
                <Chip tone={status[k]?.[0] ?? "ok"}>{status[k]?.[1] ?? "Paid"}</Chip>
              </span>
            </div>
          ))}
          <div className="mt-1 flex items-center justify-between">
            <Meta>Term collection</Meta>
            <Meta className="tabular-nums">{pct}%</Meta>
          </div>
          <Bar pct={barPct} className="mt-1.5 mb-1" />
        </Panel>
      </div>
    </div>
  );
}

function WhatsAppChip({ reduce }: { reduce: boolean }) {
  return (
    <motion.span
      initial={reduce ? false : { opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="inline-flex shrink-0"
    >
      <Chip tone="accent" className="py-[2px] text-[8.5px]">
        WhatsApp sent ✓
      </Chip>
    </motion.span>
  );
}

function Stat({ k, v, note, tone, className }: { k: string; v: string; note: string; tone: Tone; className?: string }) {
  const color = { ok: "text-ui-ok", warn: "text-ui-warn", bad: "text-ui-bad", accent: "text-accent-ink", mute: "text-ui-ink-2" }[tone];
  return (
    <Panel className={cn("min-w-0 px-3 py-2", className)}>
      <Meta>{k}</Meta>
      <p className={cn("mt-1.5 truncate text-[15px] font-medium tracking-tight tabular-nums", tone === "bad" ? color : "text-ui-ink")}>
        {v}
      </p>
      <p className={cn("mt-0.5 truncate font-mono text-[9px]", color)}>{note}</p>
    </Panel>
  );
}

function Bar({ pct, className }: { pct: number; className?: string }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-ui-panel", className)}>
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out-expo"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ---------------- Restaurant POS: floor map + KOT ---------------- */

type Table = { id: string; state: "free" | "busy" | "held"; text: string };

/** step 0: dinner service · 1: a booking lands on T-05 · 2: kitchen ticket for T-02 */
export function PosMock({ live, loop }: MockProps) {
  const s = useSteps(3, live, { loop });
  const tables: Table[] = [
    { id: "T-01", state: "free", text: "Free" },
    { id: "T-02", state: "busy", text: "₹2,420" },
    { id: "T-03", state: "held", text: "Rsvd 8:00" },
    { id: "T-04", state: "busy", text: "₹1,850" },
    s >= 1 ? { id: "T-05", state: "held", text: "Rsvd 8:30" } : { id: "T-05", state: "free", text: "Free" },
    { id: "T-06", state: "busy", text: "₹960" },
  ];
  return (
    <Panel className="p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-ui-ok" />
          <Meta className="text-ui-ink">Floor · Dinner</Meta>
        </span>
        <Chip tone="ok">{s >= 1 ? "2 bookings" : "1 booking"}</Chip>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {tables.map((t) => (
          <div
            key={t.id}
            className={cn(
              "rounded-[8px] border px-1 py-1.5 text-center transition-colors duration-500",
              t.state === "free" && "border-ui-line bg-ui-panel",
              t.state === "busy" && "border-accent/25 bg-accent-wash",
              t.state === "held" && "border-ui-warn/20 bg-ui-warn-bg",
              t.id === "T-05" && s >= 1 && "ring-1 ring-ui-warn/50",
            )}
          >
            <p className="font-mono text-[8.5px] text-ui-ink-2">{t.id}</p>
            <p
              className={cn(
                "mt-0.5 truncate text-[10px] font-medium",
                t.state === "free" && "text-ui-ok",
                t.state === "busy" && "text-ui-ink",
                t.state === "held" && "text-ui-warn",
              )}
            >
              {t.text}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-2 h-[46px]">
        <AnimatePresence initial={false}>
          {s >= 2 && (
            <motion.div key="kot" {...rise} className="rounded-[8px] border border-ui-line bg-ui-panel px-2 py-1.5">
              <div className="flex items-center justify-between gap-2">
                <Meta className="text-ui-ink">KOT #114 · T-02</Meta>
                <Chip tone="accent">Kitchen</Chip>
              </div>
              <p className="mt-1 truncate text-[10.5px] text-ui-ink">2× Butter Naan · 1× Dal Makhani</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Panel>
  );
}

/* ---------------- E-commerce: one-step UPI checkout (Solène is a skincare store) ---------------- */

/** step 0: cart · 1: waiting for the UPI app · 2: paid */
export function ShopMock({ live, loop }: MockProps) {
  const s = useSteps(3, live, { loop, ms: 1500 });
  return (
    <Panel className="p-3">
      <div className="flex items-center justify-between gap-2">
        <Meta className="text-ui-ink">Checkout · 1 step</Meta>
        <Chip tone="ok">Secure</Chip>
      </div>
      <div className="mt-2.5 flex items-center gap-2.5">
        <div className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-ui-panel">
          {/* a small serum bottle, drawn */}
          <span className="flex flex-col items-center">
            <span className="h-1.5 w-1.5 rounded-t-[2px] bg-ui-ink-2" />
            <span className="h-4 w-3 rounded-[3px] border border-ui-ink-2/50 bg-paper" />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] font-medium text-ui-ink">Niacinamide serum</p>
          <p className="truncate font-mono text-[9px] text-ui-ink-2">30 ml · Qty 1</p>
        </div>
        <p className="text-[12px] font-medium text-ui-ink tabular-nums">₹649</p>
      </div>
      <div className="mt-2.5 h-8">
        <AnimatePresence mode="wait" initial={false}>
          {s === 0 && (
            <motion.div key="pay" {...rise} className="flex h-8 items-center justify-center rounded-full bg-ui-ink text-[11px] font-medium text-paper">
              Pay ₹649 with UPI
            </motion.div>
          )}
          {s === 1 && (
            <motion.div key="wait" {...rise} className="flex h-8 items-center justify-center gap-2 rounded-full bg-ui-panel text-[11px] text-ui-ink-2">
              <span className="size-3 animate-spin rounded-full border-2 border-ui-line border-t-ui-ink-2" />
              Waiting for your UPI app
            </motion.div>
          )}
          {s === 2 && (
            <motion.div key="paid" {...rise} className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-ui-ok-bg text-[11px] font-medium text-ui-ok">
              Paid ✓ · Order #SL-2041
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-ui-line pt-2 text-[10.5px]">
        <span className="text-ui-ink-2">Deliver to</span>
        <span className="truncate pl-2 text-ui-ink">Indiranagar, Bengaluru</span>
      </div>
    </Panel>
  );
}

/* ---------------- Core banking: transaction feed with a velocity alert ---------------- */

/** step 0: checking · 1: flagged · 2: held for review */
export function BankMock({ live, loop }: MockProps) {
  const s = useSteps(3, live, { loop });
  const rows = [
    { k: "UPI", who: "Ramesh K.", amt: "₹1,240" },
    { k: "NEFT", who: "Priya Traders", amt: "₹48,000" },
  ];
  return (
    <Panel className="p-3">
      <div className="flex items-center justify-between gap-2">
        <Meta className="truncate text-ui-ink">Transactions</Meta>
        <Chip tone={s >= 1 ? "bad" : "mute"}>{s >= 1 ? "1 alert" : "0 alerts"}</Chip>
      </div>
      <ul className="mt-2 text-[11px]">
        {rows.map((r) => (
          <li key={r.who} className="flex items-center justify-between gap-2 border-b border-ui-line py-1.5">
            <span className="min-w-0 truncate text-ui-ink">
              <span className="font-mono text-[9px] text-ui-ink-2">{r.k}</span> {r.who}
            </span>
            <span className="flex items-center gap-1.5 text-ui-ink tabular-nums">
              {r.amt}
              <span className="text-ui-ok">✓</span>
            </span>
          </li>
        ))}
      </ul>
      <div
        className={cn(
          "mt-2 rounded-[8px] border px-2 py-1.5 transition-colors duration-500",
          s >= 1 ? "border-ui-bad/25 bg-ui-bad-bg" : "border-ui-line bg-ui-panel",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-[13px] font-medium tabular-nums", s >= 1 ? "text-ui-bad" : "text-ui-ink")}>₹2,50,000</span>
          <Chip tone={s === 0 ? "mute" : s === 1 ? "bad" : "warn"}>
            {s === 0 ? "Checking" : s === 1 ? "Flagged" : "On hold"}
          </Chip>
        </div>
        <p className="mt-0.5 truncate font-mono text-[9px] text-ui-ink-2">IMPS · new device · Pune</p>
      </div>
      <p className="mt-2 flex items-center justify-between gap-2 text-[10px] text-ui-ink-2">
        <span className="truncate">Rule 14 · velocity breach</span>
        <span className={cn("font-mono transition-colors", s >= 2 ? "text-ui-ok" : "text-ui-ink-2")}>
          {s >= 2 ? "AUTO-HOLD ON" : "WATCHING"}
        </span>
      </p>
    </Panel>
  );
}
