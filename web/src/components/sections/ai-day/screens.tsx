import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Six hand-built phone screens, one per event. Product-mock palette only; all data is illustrative. */

function Header({ title, sub, chip, chipCls }: { title: string; sub: string; chip?: string; chipCls?: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-ui-line px-4 pt-1 pb-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ui-panel text-[12px] font-semibold text-ui-ink">
        {title.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-ui-ink">{title}</span>
        <span className="block truncate text-[11px] text-ui-ink-2">{sub}</span>
      </span>
      {chip && <Tag className={chipCls}>{chip}</Tag>}
    </div>
  );
}

function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("shrink-0 rounded-full bg-ui-panel px-2 py-0.5 font-mono text-[9.5px] tracking-[0.04em] text-ui-ink-2 uppercase", className)}>
      {children}
    </span>
  );
}

function Bubble({ me, children, time }: { me?: boolean; children: ReactNode; time?: string }) {
  return (
    <div className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-[12.5px] leading-snug", me ? "self-end rounded-br-md bg-ui-ink text-paper" : "self-start rounded-bl-md bg-ui-panel text-ui-ink")}>
      {children}
      {time && <span className={cn("mt-1 block text-right font-mono text-[9px]", me ? "text-paper/60" : "text-ui-ink-2")}>{time}</span>}
    </div>
  );
}

function Foot({ children }: { children: ReactNode }) {
  return <p className="mt-auto border-t border-ui-line px-4 py-2.5 text-center font-mono text-[9.5px] tracking-[0.06em] text-ui-ink-2 uppercase">{children}</p>;
}

const ok = "bg-ui-ok-bg text-ui-ok";
const warn = "bg-ui-warn-bg text-ui-warn";
const bad = "bg-ui-bad-bg text-ui-bad";

function Inbox() {
  const mails = [
    { from: "Priya Nair", subj: "2 kg black forest for Saturday", tag: "Order", cls: ok },
    { from: "Rohit Mehta", subj: "Office party for 40, this Friday?", tag: "Lead", cls: warn },
    { from: "Shree Dairy Farms", subj: "Invoice SDF/1187 attached", tag: "Invoice" },
    { from: "Kavya Joshi", subj: "Can I change my cake message?", tag: "Order", cls: ok },
    { from: "Flour Traders Assn.", subj: "Wheat prices this week", tag: "Later" },
    { from: "Prize Desk", subj: "You have won ₹50,000!!", tag: "Spam", cls: bad },
  ];
  return (
    <>
      <Header title="Inbox" sub="Sorted overnight" chip="AI sorted" chipCls={ok} />
      <div className="mx-3 mt-3 rounded-xl bg-ui-panel p-3">
        <p className="text-[22px] leading-none font-semibold text-ui-ink">142</p>
        <p className="mt-1 text-[11.5px] text-ui-ink-2">emails sorted · 9 need you · 3 replies drafted</p>
      </div>
      <ul className="mt-2">
        {mails.map((m) => (
          <li key={m.subj} className="flex items-center gap-2 border-b border-ui-line px-4 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium text-ui-ink">{m.from}</span>
              <span className="block truncate text-[11.5px] text-ui-ink-2">{m.subj}</span>
            </span>
            <Tag className={m.cls}>{m.tag}</Tag>
          </li>
        ))}
      </ul>
      <Foot>AI email management</Foot>
    </>
  );
}

function Receptionist() {
  return (
    <>
      <Header title="Neha Kulkarni" sub="WhatsApp · new customer" />
      <div className="flex flex-col gap-2 px-3 pt-3">
        <Bubble time="10:29">Hi, do you have a table for 4 tonight, around 8?</Bubble>
        <Bubble me time="10:29">
          Yes! Table 6 by the window is free at 8:00 pm. Shall I book it for Neha, 4 guests?
        </Bubble>
        <Bubble time="10:30">Yes please. One of us is vegan.</Bubble>
        <Bubble me time="10:30">
          Done. I&rsquo;ve noted it for the kitchen: our vegan chocolate cake is on tonight.
        </Bubble>
        <div className="mt-1 rounded-xl border border-ui-line p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] tracking-[0.06em] text-ui-ink-2 uppercase">Booking</span>
            <Tag className={ok}>Confirmed</Tag>
          </div>
          <p className="mt-1.5 text-[14px] font-semibold text-ui-ink">Table 6 · 8:00 pm · 4 guests</p>
          <p className="text-[11.5px] text-ui-ink-2">Tue · Neha K. · 1 vegan</p>
        </div>
      </div>
      <Foot>AI receptionist</Foot>
    </>
  );
}

function Extractor() {
  const fields = [
    ["Vendor", "Shree Dairy Farms"],
    ["GSTIN", "27AABCS1429B1ZB"],
    ["Invoice no.", "SDF/24-25/1187"],
    ["Amount", "₹18,471.30"],
    ["GST (5%)", "₹879.59"],
    ["Due", "15 Dec"],
  ];
  return (
    <>
      <Header title="Supplier invoice" sub="From Gmail · PDF" chip="Extracted" chipCls={ok} />
      <div className="mx-3 mt-3 flex gap-3 rounded-xl bg-ui-panel p-3">
        <div className="flex h-20 w-16 shrink-0 flex-col gap-1 rounded-md border border-ui-line bg-paper p-1.5" aria-hidden>
          <i className="h-1 w-3/4 rounded-full bg-ui-line" />
          <i className="h-1 w-1/2 rounded-full bg-ui-line" />
          <i className="mt-1 h-1 w-full rounded-full bg-accent/40" />
          <i className="h-1 w-full rounded-full bg-ui-line" />
          <i className="h-1 w-5/6 rounded-full bg-ui-line" />
          <i className="mt-auto h-1.5 w-2/3 self-end rounded-full bg-accent/40" />
        </div>
        <p className="text-[11.5px] leading-snug text-ui-ink-2">6 fields read in 4 seconds. Nothing typed by hand.</p>
      </div>
      <dl className="mx-3 mt-2">
        {fields.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 border-b border-ui-line px-1 py-2">
            <dt className="font-mono text-[9.5px] tracking-[0.06em] text-ui-ink-2 uppercase">{k}</dt>
            <dd className="truncate text-[12.5px] font-medium text-ui-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mx-3 mt-3 rounded-lg bg-ui-ink py-2.5 text-center text-[12.5px] font-medium text-paper">Queued for Tally</div>
      <Foot>AI document extractor</Foot>
    </>
  );
}

function GiftPicker() {
  const picks = [
    { name: "Dry-fruit hamper", price: "₹1,450", top: true },
    { name: "Masala chai & cookie tin", price: "₹1,150" },
    { name: "Almond biscotti box", price: "₹890" },
  ];
  return (
    <>
      <Header title="Gift finder" sub="on the café website" />
      <div className="flex flex-wrap gap-1.5 px-3 pt-3">
        {["For: Mother", "Under ₹1,500", "Not too sweet"].map((c) => (
          <span key={c} className="rounded-full border border-ui-line px-2.5 py-1 text-[11.5px] text-ui-ink">
            {c}
          </span>
        ))}
      </div>
      <p className="px-4 pt-3 pb-1.5 font-mono text-[9.5px] tracking-[0.06em] text-ui-ink-2 uppercase">Our picks</p>
      <ul className="mx-3 flex flex-col gap-1.5">
        {picks.map((p) => (
          <li key={p.name} className={cn("flex items-center gap-2.5 rounded-xl border p-2", p.top ? "border-ui-ink" : "border-ui-line")}>
            <span className="size-10 shrink-0 rounded-lg bg-ui-panel" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium text-ui-ink">{p.name}</span>
              <span className="block text-[11.5px] text-ui-ink-2">{p.price}</span>
            </span>
            {p.top && <Tag className={ok}>Best fit</Tag>}
          </li>
        ))}
      </ul>
      <div className="mx-3 mt-2.5 flex items-center justify-between rounded-xl bg-ui-panel px-3 py-2">
        <span className="text-[11.5px] text-ui-ink">+ Handwritten card · ₹99</span>
        <Tag className={ok}>Added</Tag>
      </div>
      <div className="mx-3 mt-2.5 rounded-lg bg-ui-ink py-2.5 text-center text-[12.5px] font-medium text-paper">Add to cart · ₹1,549</div>
      <Foot>AI gift picker + recommender</Foot>
    </>
  );
}

function Reviews() {
  return (
    <>
      <Header title="Reviews" sub="Google reviews · 1 new" chip="1 new" chipCls={warn} />
      <div className="mx-3 mt-3 rounded-xl border border-ui-line p-3">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-ui-ink">Ankit S.</span>
          <span className="text-[12px] tracking-[0.1em] text-ui-warn" aria-label="3 of 5 stars">
            ★★★<span className="text-ui-line">★★</span>
          </span>
        </div>
        <p className="mt-1.5 text-[12px] leading-snug text-ui-ink-2">
          Cake was lovely, but the coffee was cold by the time it reached our table.
        </p>
      </div>
      <div className="mx-3 mt-2 rounded-xl bg-ui-panel p-3">
        <span className="font-mono text-[9.5px] tracking-[0.06em] text-ui-ink-2 uppercase">Drafted reply</span>
        <p className="mt-1.5 text-[12px] leading-snug text-ui-ink">
          Thanks Ankit, and sorry about the coffee. We now bring drinks out first. Your next one is on us.
        </p>
      </div>
      <div className="mx-3 mt-2.5 flex gap-2">
        <span className="flex-1 rounded-lg border border-ui-line py-2.5 text-center text-[12.5px] text-ui-ink">Edit</span>
        <span className="flex-1 rounded-lg bg-ui-ink py-2.5 text-center text-[12.5px] font-medium text-paper">Post reply</span>
      </div>
      <div className="mx-3 mt-3 flex items-center justify-between rounded-xl bg-ui-ok-bg px-3 py-2">
        <span className="text-[11.5px] text-ui-ok">Posted 16:05 · 4 replies today</span>
      </div>
      <Foot>AI review responder</Foot>
    </>
  );
}

function Report() {
  const week = [31, 38, 29, 44, 52, 41, 47];
  return (
    <>
      <Header title="Your AI layer" sub="WhatsApp · daily report" />
      <div className="flex flex-col gap-2 px-3 pt-3">
        <div className="max-w-[92%] self-start rounded-2xl rounded-bl-md bg-ui-panel px-3 py-2.5 text-[12.5px] text-ui-ink">
          <p className="font-semibold">Tuesday at the café</p>
          <p className="mt-1.5 text-[22px] leading-none font-semibold">₹46,820</p>
          <p className="mt-1 text-[11.5px] text-ui-ok">+12% vs last Tuesday</p>
          <div className="mt-2.5 flex h-12 items-end gap-1" aria-hidden>
            {week.map((v, i) => (
              <i key={i} className={cn("flex-1 rounded-sm", i === week.length - 1 ? "bg-ui-ink" : "bg-ui-line")} style={{ height: `${(v / 52) * 100}%` }} />
            ))}
          </div>
          <p className="mt-2.5 leading-snug">38 orders · 6 table bookings · best seller: dry-fruit cake.</p>
          <p className="mt-1.5 leading-snug">
            To check tomorrow: 2 invoices due, cocoa running low.
          </p>
          <span className="mt-1 block text-right font-mono text-[9px] text-ui-ink-2">18:00</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["Show by item", "Compare last week"].map((c) => (
            <span key={c} className="rounded-full border border-ui-line px-2.5 py-1 text-[11.5px] text-ui-ink">
              {c}
            </span>
          ))}
        </div>
        <Bubble me time="18:04">Reorder cocoa for Thursday.</Bubble>
        <Bubble time="18:04">Draft order for 5 kg is ready for your approval.</Bubble>
      </div>
      <Foot>Plain-English AI dashboards</Foot>
    </>
  );
}

export const SCREENS = [Inbox, Receptionist, Extractor, GiftPicker, Reviews, Report];
