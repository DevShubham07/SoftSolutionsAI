import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * The School ERP fee tracker, rendered at project time `t` (weeks, 0–8).
 * Week 1 wireframe → week 2 styled prototype → weeks 3–5 data arrives → week 6 live → 7 support → 8 evolve.
 * Every value is illustrative sample data.
 */

const ease = "transition-[opacity,transform,background-color,border-color,color] duration-500 ease-out-expo";

/** A grey wireframe bar that swaps for the real content once `on`. Both share one grid cell, so layout never jumps. */
function Swap({ on, bar, children, className }: { on: boolean; bar: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn("grid min-w-0 items-center *:col-start-1 *:row-start-1", className)}>
      <span className={cn(ease, on ? "opacity-0" : "opacity-100")}>{bar}</span>
      <span className={cn(ease, "min-w-0", on ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0")}>{children}</span>
    </span>
  );
}

function Bar({ w, h = "h-2", className }: { w: string; h?: string; className?: string }) {
  return <span className={cn("block rounded-full bg-ui-line", h, className)} style={{ width: w }} />;
}

/** Margin note from the requirements call; only visible during the wireframe week. */
function Note({ show, children, className }: { show: boolean; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute z-10 rounded-md border border-dashed border-ui-ink-2/40 bg-paper px-2 py-1 font-mono text-[10px] whitespace-nowrap text-ui-ink-2 uppercase",
        ease,
        show ? "opacity-100" : "translate-y-1 opacity-0",
        className,
      )}
    >
      {children}
    </span>
  );
}

const STUDENTS = [
  { name: "Aarav Sharma", cls: "8B", roll: "14", amt: "₹12,400", status: "paid" },
  { name: "Diya Patel", cls: "6A", roll: "29", amt: "₹9,800", status: "pending", paidAt: 5.6 },
  { name: "Kabir Singh", cls: "10C", roll: "08", amt: "₹14,200", status: "overdue", paidAt: 7.85 },
  { name: "Ananya Iyer", cls: "7A", roll: "03", amt: "₹11,600", status: "paid" },
  { name: "Mohammed Faiz", cls: "9B", roll: "21", amt: "₹13,100", status: "pending" },
  { name: "Ishita Reddy", cls: "5C", roll: "17", amt: "₹8,900", status: "paid" },
] as const;

const STATUS = {
  paid: "bg-ui-ok-bg text-ui-ok",
  pending: "bg-ui-warn-bg text-ui-warn",
  overdue: "bg-ui-bad-bg text-ui-bad",
} as const;

function env(t: number) {
  if (t < 1.15) return { label: "Wireframe", url: "spec / fees-screen", cls: "bg-ui-panel text-ui-ink-2" };
  if (t < 2) return { label: "Prototype", url: "prototype / fees", cls: "bg-ui-panel text-ui-ink" };
  if (t < 3.2) return { label: "In build", url: "localhost:3000/fees", cls: "bg-ui-warn-bg text-ui-warn" };
  if (t < 5.25) return { label: "Staging", url: "staging.demo-school.in/fees", cls: "bg-ui-warn-bg text-ui-warn" };
  return { label: "Live", url: "erp.demo-school.in/fees", cls: "bg-ui-ok-bg text-ui-ok" };
}

function toast(t: number) {
  if (t >= 5.6 && t < 6.25) return { id: "upi", text: "₹9,800 received via UPI · Diya Patel, 6A", cls: "bg-ui-ok-bg text-ui-ok" };
  if (t >= 6.25 && t < 6.6) return { id: "fail", text: "2 receipts failed to send on WhatsApp", cls: "bg-ui-bad-bg text-ui-bad" };
  if (t >= 6.6 && t < 7.25) return { id: "fix", text: "Receipt fix deployed · v1.0.1", cls: "bg-ui-ok-bg text-ui-ok" };
  if (t >= 7.85) return { id: "kabir", text: "₹14,200 received after reminder · Kabir Singh", cls: "bg-ui-ok-bg text-ui-ok" };
  return null;
}

export function ErpApp({ t, className }: { t: number; className?: string }) {
  const wire = t < 1.15;
  const notes = t >= 0.3 && wire;
  const kpis = t >= 3.6;
  const diyaPaid = t >= 5.6;
  const kabirPaid = t >= 7.85;
  const e = env(t);
  const msg = toast(t);

  const collected = kabirPaid ? "₹38,64,000" : diyaPaid ? "₹38,49,800" : "₹38,40,000";
  const pending = kabirPaid ? "₹2,12,000" : diyaPaid ? "₹2,26,200" : "₹2,36,000";
  const pendingN = kabirPaid ? 16 : diyaPaid ? 17 : 18;
  const overdue = kabirPaid ? 2 : 3;
  const rate = kabirPaid ? 94.8 : diyaPaid ? 94.5 : 94.2;

  const box = cn(ease, "border", wire ? "border-dashed border-ui-ink-2/30 bg-transparent" : "border-ui-line bg-paper");

  return (
    <div
      className={cn(
        "@container flex flex-col overflow-hidden rounded-tile bg-paper text-[13px] text-ui-ink [font-variant-numeric:tabular-nums]",
        className,
      )}
    >
      {/* Browser chrome */}
      <div className="flex items-center gap-3 border-b border-ui-line px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <i className="size-2.5 rounded-full bg-ui-line" />
          <i className="size-2.5 rounded-full bg-ui-line" />
          <i className="size-2.5 rounded-full bg-ui-line" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-full bg-ui-panel px-3 py-1 font-mono text-[11px] text-ui-ink-2">{e.url}</span>
        <span className={cn(ease, "flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase", e.cls)}>
          {e.label === "Live" && <i className="size-1.5 rounded-full bg-ui-ok" />}
          {e.label}
        </span>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside
          className={cn(
            ease,
            "hidden w-40 shrink-0 flex-col gap-1 border-r p-3 @2xl:flex",
            wire ? "border-dashed border-ui-ink-2/30" : "border-ui-line bg-ui-panel",
          )}
        >
          <div className="mb-3 flex items-center gap-2 px-1">
            <span className={cn(ease, "grid size-6 place-items-center rounded-md text-[10px] font-semibold", wire ? "bg-ui-line text-transparent" : "bg-ui-ink text-paper")}>
              DS
            </span>
            <Swap on={!wire} bar={<Bar w="70px" />}>
              <span className="block truncate text-[13px] font-semibold">Demo School</span>
            </Swap>
          </div>
          {["Fees", "Attendance", "Classes", "Parents"].map((item, i) => (
            <div key={item} className={cn(ease, "rounded-lg px-2 py-1.5", i === 0 && !wire && "bg-paper ring-1 ring-ui-line")}>
              <Swap on={!wire} bar={<Bar w={`${[44, 70, 52, 48][i]}px`} />}>
                <span className={cn(i === 0 ? "font-medium text-ui-ink" : "text-ui-ink-2")}>{item}</span>
              </Swap>
            </div>
          ))}
          <div className={cn(ease, "flex items-center justify-between rounded-lg px-2 py-1.5", t >= 7.25 ? "opacity-100" : "-translate-x-1 opacity-0")}>
            <span className="text-ui-ink-2">Report cards</span>
            <span className="rounded-full bg-ui-ok-bg px-1.5 py-0.5 font-mono text-[9px] text-ui-ok uppercase">New</span>
          </div>
        </aside>

        {/* Main */}
        <div className="relative flex min-w-0 flex-1 flex-col gap-3 p-3 @md:p-4">
          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0">
              <Swap on={!wire} bar={<Bar w="120px" h="h-3" />}>
                <span className="block truncate text-[15px] font-semibold">Fees · Term 2</span>
              </Swap>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className={cn(ease, "hidden items-center gap-1.5 text-[11px] text-ui-ink-2 @2xl:flex", t >= 7.25 ? "opacity-100" : "opacity-0")}>
                WhatsApp reminders
                <span className={cn(ease, "flex h-4 w-7 items-center rounded-full p-0.5", t >= 7.65 ? "bg-ui-ok" : "bg-ui-line")}>
                  <i className={cn(ease, "size-3 rounded-full bg-paper", t >= 7.65 && "translate-x-3")} />
                </span>
              </span>
              <span className={cn(ease, "rounded-lg px-3 py-1.5 text-[12px] font-medium", wire ? "border border-dashed border-ui-ink-2/30 text-transparent" : "bg-ui-ink text-paper")}>
                Send reminders
              </span>
            </div>
            <Note show={notes} className="-bottom-5 right-0 @md:-bottom-6">remind parents on WhatsApp?</Note>
          </div>

          {/* KPIs */}
          <div className="relative grid grid-cols-2 gap-2 @md:grid-cols-3">
            {[
              { label: "Collected", value: collected, sub: `${rate}% of term` },
              { label: "Pending", value: pending, sub: `${pendingN} students` },
              { label: "Overdue", value: `${overdue} students`, sub: "reminders sent", bad: true },
            ].map((k, i) => (
              <div key={k.label} className={cn(box, "rounded-xl p-2.5 @md:p-3", i === 2 && "hidden @md:block")}>
                <Swap on={!wire} bar={<Bar w="50%" h="h-1.5" />}>
                  <span className="block font-mono text-[10px] text-ui-ink-2 uppercase">{k.label}</span>
                </Swap>
                <Swap on={kpis} bar={<Bar w="70%" h="h-3.5" className="mt-2" />} className="mt-1.5">
                  <span className={cn("block truncate text-[17px] font-semibold tracking-tight @lg:text-[19px]", k.bad && "text-ui-bad")}>{k.value}</span>
                </Swap>
                <Swap on={kpis} bar={<Bar w="40%" h="h-1.5" className="mt-1.5" />} className="mt-0.5">
                  <span className="block truncate text-[11px] text-ui-ink-2">{k.sub}</span>
                </Swap>
              </div>
            ))}
            <Note show={notes} className="-top-3 left-3">totals at a glance</Note>
          </div>

          {/* Table */}
          <div className={cn(box, "relative min-h-0 overflow-hidden rounded-xl")}>
            <div className="grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] items-center gap-3 px-3 py-2 @3xl:grid-cols-[minmax(0,1fr)_6rem_5rem_9rem]">
              {["Student & class", "Amount", "Status", "Receipt"].map((h, i) => (
                <Swap key={h} on={!wire} bar={<Bar w={i ? "40px" : "35%"} h="h-1.5" />} className={cn(i === 3 && "hidden @3xl:grid", i > 0 && "justify-items-end")}>
                  <span className="block font-mono text-[10px] text-ui-ink-2 uppercase">{h}</span>
                </Swap>
              ))}
            </div>
            {STUDENTS.map((s, i) => {
              const on = t >= 2.15 + i * 0.25;
              const paid = s.status === "paid" || ("paidAt" in s && t >= s.paidAt);
              const status = paid ? "paid" : s.status;
              return (
                <div
                  key={s.name}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] items-center gap-3 border-t border-ui-line px-3 py-2 @3xl:grid-cols-[minmax(0,1fr)_6rem_5rem_9rem]",
                    i >= 4 && "hidden @md:grid",
                    wire && "border-dashed border-ui-ink-2/20",
                  )}
                >
                  <Swap on={on} bar={<Bar w={`${[62, 48, 56, 44, 60, 50][i]}%`} />}>
                    <span className="block truncate font-medium">{s.name}</span>
                    <span className="block truncate text-[11px] text-ui-ink-2">
                      Class {s.cls} · Roll {s.roll}
                    </span>
                  </Swap>
                  <Swap on={on} bar={<Bar w="48px" />} className="justify-items-end">
                    <span>{s.amt}</span>
                  </Swap>
                  <Swap on={on} bar={<Bar w="44px" h="h-4" />} className="justify-items-end">
                    <span className={cn(ease, "rounded-full px-2 py-0.5 font-mono text-[10px] uppercase", STATUS[status])}>{status}</span>
                  </Swap>
                  <Swap on={on} bar={<Bar w="80px" />} className="hidden justify-items-end @3xl:grid">
                    <span className="text-[11px] text-ui-ink-2">{paid ? "Sent on WhatsApp" : "Not due yet"}</span>
                  </Swap>
                </div>
              );
            })}
            <Note show={notes} className="top-1 right-2 @md:right-24">who hasn&rsquo;t paid?</Note>
          </div>

          {/* Collection progress */}
          <div className="mt-auto">
            <div className="mb-1.5 flex justify-between">
              <Swap on={!wire} bar={<Bar w="90px" h="h-1.5" />}>
                <span className="font-mono text-[10px] text-ui-ink-2 uppercase">Term collection</span>
              </Swap>
              <Swap on={kpis} bar={<Bar w="32px" h="h-1.5" />}>
                <span className="font-mono text-[10px] text-ui-ink-2">{rate}%</span>
              </Swap>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ui-panel">
              <div className={cn(ease, "h-full origin-left rounded-full bg-accent duration-700")} style={{ transform: `scaleX(${t >= 4.2 ? rate / 100 : 0})` }} />
            </div>
          </div>

          {/* In-app toast */}
          <AnimatePresence>
            {msg && (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className={cn("absolute right-3 bottom-[3.25rem] left-3 rounded-lg px-3 py-2 text-[12px] font-medium shadow-ring @md:left-auto", msg.cls)}
              >
                {msg.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
