"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Phone as PhoneFrame } from "@/components/ui/phone";
import { cn } from "@/lib/utils";
import { Chip, Meta } from "../services/mocks/kit";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

/* ---------- frames ---------- */

function Window({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-panel border border-ui-line bg-paper">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-ui-line bg-ui-panel px-3.5">
        <span className="flex gap-1.5">
          {[0, 1, 2].map((d) => (
            <span key={d} className="size-2 rounded-full bg-ui-line" />
          ))}
        </span>
        <Meta className="min-w-0 flex-1 truncate">{title}</Meta>
        {right}
      </div>
      <div className="min-h-0 flex-1 p-4 text-[13px] text-ui-ink lg:p-5">{children}</div>
    </div>
  );
}

/** The shared phone frame with this section's compact content area. */
export function Phone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <PhoneFrame className={className}>
      <div className="min-h-0 flex-1 px-3 pb-4 text-[11px] leading-snug text-ui-ink">{children}</div>
    </PhoneFrame>
  );
}

const enter = (k: number) => ({
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: 0.15 + k * 0.12, ease: [0.16, 1, 0.3, 1] as const },
});

function Bubble({ me, k, children, time }: { me?: boolean; k: number; children: ReactNode; time: string }) {
  return (
    <motion.div
      {...enter(k)}
      className={cn(
        "rounded-[10px] px-2.5 py-1.5",
        me ? "ml-5 rounded-tr-[3px] bg-ui-ok-bg" : "mr-5 rounded-tl-[3px] bg-ui-panel",
      )}
    >
      {children}
      <span className={cn("mt-0.5 block text-right font-mono text-[8px]", me ? "text-ui-ok" : "text-ui-ink-2")}>{time}</span>
    </motion.div>
  );
}

function ChatHead({ who }: { who: string }) {
  return (
    <div className="mb-2.5 flex items-center gap-2 border-b border-ui-line pb-2">
      <span className="grid size-6 place-items-center rounded-full bg-accent-wash font-mono text-[9px] text-accent-ink">EN</span>
      <span>
        <span className="block text-[11px] font-medium">{who}</span>
        <span className="block font-mono text-[8px] text-ui-ok">online · WhatsApp</span>
      </span>
    </div>
  );
}

function Tick({ k, children }: { k: number; children: ReactNode }) {
  return (
    <motion.li {...enter(k)} className="flex items-start gap-2.5 border-b border-ui-line py-2 last:border-0">
      <span className="mt-[3px] grid size-3.5 shrink-0 place-items-center rounded-full bg-ui-ok-bg text-[8px] text-ui-ok">✓</span>
      <span>{children}</span>
    </motion.li>
  );
}

/* ---------- the six steps ---------- */

function UnderstandDesk() {
  return (
    <Window title="spec-v1 · Fee collection" right={<Chip tone="ok">Approved</Chip>}>
      <Meta>What&apos;s broken</Meta>
      <p className="mt-1.5 text-[14px] font-medium">Chasing fees takes the accountant three days every month.</p>
      <Meta className="mt-4 block">What the software will do</Meta>
      <ul className="mt-1">
        <Tick k={0}>Parents pay by UPI from a WhatsApp link.</Tick>
        <Tick k={1}>Dues by class, updated the moment money lands.</Tick>
        <Tick k={2}>A reminder goes out on the 5th, automatically.</Tick>
        <Tick k={3}>Receipts sent without anyone typing them.</Tick>
      </ul>
    </Window>
  );
}
function UnderstandPhone() {
  return (
    <div className="space-y-2">
      <ChatHead who="Your engineer" />
      <Bubble k={0} time="10:02">Hi, I&apos;ll be building this. What&apos;s slowing you down most?</Bubble>
      <Bubble me k={1} time="10:05">Chasing fees. Three days every month.</Bubble>
      <Bubble k={2} time="10:06">Got it. A one-page spec by Thursday.</Bubble>
    </div>
  );
}

function DesignDesk() {
  const screens = [
    { t: "Dues", body: ["Aarav · 8B", "₹12,400 due"] },
    { t: "Pay", body: ["₹12,400", "Pay with UPI"] },
    { t: "Receipt", body: ["Paid ✓", "PDF on WhatsApp"] },
  ];
  return (
    <Window title="Prototype · Parent app" right={<Meta className="text-accent-ink">Clickable</Meta>}>
      <div className="flex items-center gap-2">
        {screens.map((s, k) => (
          <div key={s.t} className="contents">
            <motion.div {...enter(k)} className="flex-1 rounded-[10px] border border-ui-line bg-ui-panel p-2.5">
              <Meta>{s.t}</Meta>
              <div className="mt-2 rounded-[8px] bg-paper p-2 text-[11px]">
                <p className="font-medium">{s.body[0]}</p>
                <p className={cn("mt-0.5", k === 1 ? "mt-2 rounded-full bg-ui-ink py-1 text-center text-[10px] text-paper" : "text-ui-ink-2")}>
                  {s.body[1]}
                </p>
              </div>
            </motion.div>
            {k < 2 && <span className="text-ui-ink-2">→</span>}
          </div>
        ))}
      </div>
      <motion.div {...enter(3)} className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-ui-line p-2.5">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-wash font-mono text-[8px] text-accent-ink">YOU</span>
        <span className="min-w-0 flex-1 text-[12px]">
          Make &ldquo;Pay with UPI&rdquo; bigger, parents miss it.
          <span className="mt-0.5 block font-mono text-[9px] text-ui-ok">Resolved in v3</span>
        </span>
      </motion.div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["3", "screens"],
          ["12", "flows"],
          ["✓", "signed off"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[10px] bg-ui-panel py-2">
            <p className="text-[16px] font-medium">{v}</p>
            <Meta>{l}</Meta>
          </div>
        ))}
      </div>
    </Window>
  );
}
function DesignPhone() {
  const reduce = useReducedMotionSafe();
  return (
    <div className="pt-1">
      <Meta>Pay fees · prototype</Meta>
      <p className="mt-3 text-[12px] font-medium">Aarav Sharma</p>
      <p className="font-mono text-[9px] text-ui-ink-2">Class 8B · Term 2</p>
      <div className="mt-3 rounded-[10px] bg-ui-panel p-2.5">
        <p className="text-ui-ink-2">Due by 10 Oct</p>
        <p className="text-[18px] font-medium tracking-tight">₹12,400</p>
      </div>
      <div className="relative mt-4">
        <div className="rounded-full bg-ui-ink py-2.5 text-center text-[12px] font-medium text-paper">Pay with UPI</div>
        {/* tap hint */}
        <motion.span
          className="absolute top-1/2 left-1/2 size-8 -translate-1/2 rounded-full border-2 border-accent"
          animate={reduce ? undefined : { scale: [0.6, 1.4], opacity: [0.9, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
        />
      </div>
      <p className="mt-3 text-center font-mono text-[9px] text-ui-ink-2">Tap to try the flow</p>
    </div>
  );
}

function BuildDesk() {
  const log: [string, string, string][] = [
    ["142 tests passed", "Fri 14:02", "ok"],
    ["Deployed to staging", "Fri 14:05", "ok"],
  ];
  return (
    <Window title="Friday demo · Week 03 of 08" right={<Chip tone="accent">Demo 4 PM</Chip>}>
      <ul>
        {log.map(([t, time], k) => (
          <motion.li key={t} {...enter(k)} className="flex items-center justify-between border-b border-ui-line py-2">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-ui-ok" />
              {t}
            </span>
            <span className="font-mono text-[10px] text-ui-ink-2">{time}</span>
          </motion.li>
        ))}
      </ul>
      <Meta className="mt-4 block">Shipped this week</Meta>
      <ul className="mt-1.5 space-y-1.5">
        {["UPI receipt as a PDF", "Class-wise dues report", "WhatsApp reminder on the 5th"].map((c, k) => (
          <motion.li key={c} {...enter(k + 2)} className="flex items-center gap-2.5 rounded-[8px] bg-ui-panel px-2.5 py-1.5">
            <span className="font-mono text-[9px] text-ui-ink-2">{["a41f2c", "9be07d", "c3d5e1"][k]}</span>
            {c}
          </motion.li>
        ))}
      </ul>
    </Window>
  );
}
function BuildPhone() {
  return (
    <div className="pt-1">
      <div className="flex items-center justify-between">
        <Meta>Dues by class</Meta>
        <Chip tone="warn">Staging</Chip>
      </div>
      <ul className="mt-3">
        {[
          ["Class 6A", "₹1,18,000"],
          ["Class 8B", "₹86,400"],
          ["Class 10C", "₹2,10,500"],
          ["Class 12A", "₹64,000"],
        ].map(([c, v], k) => (
          <motion.li key={c} {...enter(k)} className="flex justify-between border-b border-ui-line py-2">
            <span>{c}</span>
            <span className="tabular-nums">{v}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function ShipDesk() {
  return (
    <Window title="Production · fees app" right={<Chip tone="ok">Healthy</Chip>}>
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Parents signed in today", "1,284"],
          ["Collected today", "₹3,42,600"],
          ["Response time", "180 ms"],
        ].map(([k, v], i) => (
          <motion.div key={k} {...enter(i)} className="rounded-[10px] border border-ui-line p-3">
            <Meta>{k}</Meta>
            <p className="mt-2 text-[18px] font-medium tracking-tight tabular-nums">{v}</p>
          </motion.div>
        ))}
      </div>
      <motion.div {...enter(3)} className="mt-4 flex items-center justify-between rounded-[10px] bg-ui-panel px-3 py-2.5">
        <span>
          v1.0.3 is live
          <span className="block font-mono text-[9px] text-ui-ink-2">Rollback to v1.0.2 ready</span>
        </span>
        <Chip tone="ok">Deployed</Chip>
      </motion.div>
      <svg viewBox="0 0 300 48" className="mt-4 h-12 w-full" aria-hidden>
        <polyline
          points="0,40 30,36 60,38 90,30 120,26 150,28 180,18 210,20 240,12 270,14 300,6"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </Window>
  );
}
function ShipPhone() {
  return (
    <div className="pt-1 text-center">
      <Meta>Fees · Parent app</Meta>
      <motion.div {...enter(0)} className="mx-auto mt-6 grid size-12 place-items-center rounded-full bg-ui-ok-bg text-[20px] text-ui-ok">
        ✓
      </motion.div>
      <p className="mt-3 text-[13px] font-medium">Fee paid</p>
      <p className="text-[20px] font-medium tracking-tight">₹12,400</p>
      <p className="mt-1 text-ui-ink-2">Term 2 · Aarav Sharma</p>
      <p className="mt-4 rounded-[10px] bg-ui-panel px-2 py-2 text-[10px] text-ui-ink-2">Receipt sent to your WhatsApp</p>
    </div>
  );
}

function SupportDesk() {
  const bars = Array.from({ length: 30 }, (_, k) => (k === 18 ? "warn" : "ok"));
  return (
    <Window title="Uptime · last 30 days" right={<Meta className="text-ui-ok">99.98%</Meta>}>
      <div className="flex h-14 items-end gap-[3px]">
        {bars.map((b, k) => (
          <span key={k} className={cn("flex-1 rounded-[2px]", b === "ok" ? "h-full bg-ui-ok/70" : "h-3/5 bg-ui-warn")} />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[9px] text-ui-ink-2">
        <span>30 days ago</span>
        <span>Today</span>
      </div>
      <Meta className="mt-5 block">Incidents</Meta>
      <motion.div {...enter(0)} className="mt-1.5 flex items-center justify-between gap-3 rounded-[10px] border border-ui-line px-3 py-2.5">
        <span className="min-w-0">
          Receipt PDFs were slow
          <span className="block font-mono text-[9px] text-ui-ink-2">Fixed in 22 min by the engineer who built it</span>
        </span>
        <Chip tone="ok">Resolved</Chip>
      </motion.div>
    </Window>
  );
}
function SupportPhone() {
  return (
    <div className="space-y-2">
      <ChatHead who="Your engineer" />
      <Bubble me k={0} time="11:20">Receipts aren&apos;t printing at the front desk.</Bubble>
      <Bubble k={1} time="11:21">On it.</Bubble>
      <Bubble k={2} time="11:42">Fixed and deployed. Try now?</Bubble>
      <Bubble me k={3} time="11:43">Working. Thanks!</Bubble>
    </div>
  );
}

function EvolveDesk() {
  const log = [
    ["v1.0", "Launch: fees and receipts", "Mar"],
    ["v1.1", "SMS reminders for parents without WhatsApp", "Apr"],
    ["v1.2", "Transport fees by route", "May"],
    ["v1.3", "Report cards", "Now"],
  ];
  return (
    <Window title="Changelog · fees app">
      <ol className="relative ml-1.5 border-l border-ui-line">
        {log.map(([v, t, m], k) => {
          const now = k === log.length - 1;
          return (
            <motion.li key={v} {...enter(k)} className="relative py-2 pl-5">
              <span
                className={cn(
                  "absolute top-[13px] -left-[5px] size-2.5 rounded-full border-2 border-paper",
                  now ? "bg-signal" : "bg-ui-ink-2",
                )}
              />
              <span className="flex items-baseline justify-between gap-3">
                <span>
                  <span className="mr-2 font-mono text-[10px] text-ui-ink-2">{v}</span>
                  {t}
                </span>
                <span className={cn("font-mono text-[10px]", now ? "text-ui-warn" : "text-ui-ink-2")}>
                  {now ? "IN PROGRESS" : m}
                </span>
              </span>
            </motion.li>
          );
        })}
      </ol>
    </Window>
  );
}
function EvolvePhone() {
  return (
    <div className="pt-1">
      <Chip tone="accent">New</Chip>
      <p className="mt-2 text-[13px] font-medium">Transport fees</p>
      <p className="text-ui-ink-2">Now on the same bill.</p>
      <div className="mt-3 rounded-[10px] bg-ui-panel p-2.5">
        <Meta>Route 4 · Sector 21</Meta>
        <p className="mt-1 text-[16px] font-medium tracking-tight">
          ₹1,800 <span className="text-[10px] font-normal text-ui-ink-2">/ month</span>
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-[10px] border border-ui-line px-2.5 py-2">
        <span>Add to term fees</span>
        <span className="flex h-4 w-7 items-center justify-end rounded-full bg-accent p-0.5">
          <span className="size-3 rounded-full bg-paper" />
        </span>
      </div>
    </div>
  );
}

export const STEP_MOCKS = [
  { Desk: UnderstandDesk, Mobile: UnderstandPhone },
  { Desk: DesignDesk, Mobile: DesignPhone },
  { Desk: BuildDesk, Mobile: BuildPhone },
  { Desk: ShipDesk, Mobile: ShipPhone },
  { Desk: SupportDesk, Mobile: SupportPhone },
  { Desk: EvolveDesk, Mobile: EvolvePhone },
];
