import type { ReactNode } from "react";
import { Section } from "@/components/ui/section";
import { Eyebrow, TwoTone } from "@/components/ui/type";
import { cn } from "@/lib/utils";
import { FloatIn } from "./float-in";

const chip = "shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] whitespace-nowrap uppercase";
const card = "rounded-panel bg-paper p-4 text-[13px] text-ui-ink shadow-ring";
const label = "font-mono text-[10px] tracking-[0.1em] whitespace-nowrap text-ui-ink-2 uppercase";

function Prototype() {
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <span className={label}>Prototype · v1</span>
        <span className={cn(chip, "bg-ui-panel text-ui-ink-2")}>Tap to try</span>
      </div>
      <p className="mt-3 text-[15px] font-medium">Book a table</p>
      <p className="text-ui-ink-2">Tonight · 4 guests</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {["7:30", "8:00", "8:30"].map((t) => (
          <span
            key={t}
            className={cn("rounded-full border py-1.5", t === "8:00" ? "border-ui-ink bg-ui-ink text-white" : "border-ui-line text-ui-ink-2")}
          >
            {t}
          </span>
        ))}
      </div>
      <div className="mt-3 rounded-full bg-ui-ink py-2 text-center font-medium text-white">Confirm booking</div>
    </div>
  );
}

function FridayDemo() {
  const rows: [string, string, boolean][] = [
    ["GST invoice PDF", "Deployed", true],
    ["UPI payment link", "Deployed", true],
    ["Low-stock alert", "In review", false],
  ];
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <span className={label}>Friday demo</span>
        <span className="font-mono text-[11px] whitespace-nowrap text-ui-ink-2">Fri · 4:00 PM</span>
      </div>
      <p className="mt-3 font-medium">Shipped this week</p>
      <ul className="mt-2 divide-y divide-ui-line">
        {rows.map(([name, status, ok]) => (
          <li key={name} className="flex items-center justify-between gap-2 py-2">
            {name}
            <span className={cn(chip, ok ? "bg-ui-ok-bg text-ui-ok" : "bg-ui-warn-bg text-ui-warn")}>{status}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 rounded-lg bg-ui-panel px-3 py-2 font-mono text-[11px] text-ui-ink-2">staging · build 14 · open anytime</p>
    </div>
  );
}

function Repo() {
  const commits = [
    ["a1c9e2f", "Add GST rounding to invoice totals", "2h"],
    ["7f03b4d", "UPI link on unpaid invoices", "5h"],
    ["c42e810", "Staff roles: accountant can't delete", "1d"],
  ];
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <span className={label}>Repository</span>
        <span className={cn(chip, "bg-ui-ok-bg text-ui-ok")}>Owner: you</span>
      </div>
      <p className="mt-3 font-medium">
        your-company <span className="text-ui-ink-2">/</span> billing
      </p>
      <p className="font-mono text-[11px] text-ui-ink-2">main · 3 commits</p>
      <ul className="mt-2 divide-y divide-ui-line">
        {commits.map(([sha, msg, when]) => (
          <li key={sha} className="flex items-baseline gap-2 py-2">
            <span className="font-mono text-[11px] text-ui-ink-2">{sha}</span>
            <span className="min-w-0 flex-1 truncate">{msg}</span>
            <span className="font-mono text-[11px] text-ui-ink-2">{when}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Points from the current samples.html "how we work" lists.
const POINTS: { tag: string; title: string; body: string; ui: ReactNode }[] = [
  {
    tag: "Week one",
    title: "Prototype in week one",
    body: "A clickable prototype before we sign anything. You try to break it, and we fix it.",
    ui: <Prototype />,
  },
  {
    tag: "Every Friday",
    title: "Friday demos",
    body: "Working software every week, on a staging URL you can open anytime.",
    ui: <FridayDemo />,
  },
  {
    tag: "Your accounts",
    title: "You own the code",
    body: "Your repo, your servers. After launch, the same team on WhatsApp. No tickets.",
    ui: <Repo />,
  },
];

/** S3: card-less 3-up — the Stone panel is the card, the words sit on the page under it. */
export function WorkingWithUs() {
  return (
    <Section aria-label="How we work">
      <Eyebrow>How we work</Eyebrow>
      <TwoTone first="What working with us" second="actually looks like." className="mt-4" />
      <ul className="mt-12 grid grid-cols-1 gap-12 md:mt-16 lg:grid-cols-3 lg:gap-4">
        {POINTS.map((p, i) => (
          <li key={p.title}>
            <div className="flex h-[340px] flex-col overflow-hidden rounded-tile bg-stone px-6 pt-5 pb-6">
              <span className="t-eyebrow text-mute">{p.tag}</span>
              <div className="flex flex-1 items-center justify-center">
                <FloatIn delay={i * 0.12}>{p.ui}</FloatIn>
              </div>
            </div>
            <h3 className="t-h3 mt-6">{p.title}</h3>
            <p className="mt-2 max-w-[36ch] text-[15px] leading-relaxed text-graphite">{p.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
