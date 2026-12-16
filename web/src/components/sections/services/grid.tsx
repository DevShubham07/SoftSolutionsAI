"use client";

import { useRef, useState, type ComponentType, type PointerEvent } from "react";
import { useInView } from "motion/react";
import { cn, snapIndex } from "@/lib/utils";
import { BankMock, ErpMock, PosMock, ShopMock } from "./mocks/industry";
import { ChatMock, DashMock, DocMock, InboxMock } from "./mocks/ai";
import type { MockProps } from "./mocks/kit";

type Service = {
  id: string;
  service: string;
  /** What the tile opens: the real sample behind it, or the AI layer section. Shown in the label. */
  source: string;
  title: string;
  line: string;
  href: string;
  /** Link text when the default ("See the demo" / "See the live site") would overpromise. */
  cta?: string;
  /** Unused for the hero tile, which renders the interactive ErpMock itself (see HeroTile). */
  Mock: ComponentType<MockProps>;
};

// Industry tiles open the live sample from /samples; AI tiles open the AI layer section.
// Eyebrows stay one line in a ~290px single tile (12px mono), so AI tiles say "AI", not "AI layer".
const HERO: Service = {
  id: "svc-school",
  service: "School ERP",
  source: "E-School 365",
  title: "Fees, attendance and report cards in one place.",
  line: "Parents pay by UPI, and fee reminders go out on WhatsApp by themselves.",
  href: "https://eschool365.softsolutionsai.com",
  Mock: ErpMock,
};

const REST: Service[] = [
  {
    id: "svc-restaurant",
    service: "Restaurant POS",
    source: "DineVibe",
    title: "Table maps and kitchen tickets.",
    line: "Bookings, KOTs and billing that keep up at rush hour.",
    href: "https://dinevibes.in",
    cta: "See a restaurant site we built", // DineVibe is a restaurant-growth site, not the POS itself
    Mock: PosMock,
  },
  {
    id: "svc-store",
    service: "E-commerce",
    source: "Solène",
    title: "A store that takes UPI from day one.",
    line: "Your own storefront, cart, stock and checkout.",
    href: "https://solene.softsolutionsai.com",
    Mock: ShopMock,
  },
  {
    id: "svc-banking",
    service: "Core banking",
    source: "DhanBoost",
    title: "Reconciliation and fraud alerts.",
    line: "Odd transactions get held before they clear.",
    href: "https://dhanboost.com",
    cta: "See a lending site we built", // DhanBoost is a digital-lending site, not a banking console
    Mock: BankMock,
  },
  {
    id: "svc-chatbot",
    service: "Chatbot",
    source: "AI",
    title: "Answers customers on WhatsApp.",
    line: "Trained on your own docs, awake day and night.",
    href: "#ai",
    Mock: ChatMock,
  },
  {
    id: "svc-inbox",
    service: "Inbox triage",
    source: "AI",
    title: "An inbox that sorts itself.",
    line: "Every email tagged before you open it.",
    href: "#ai",
    Mock: InboxMock,
  },
  {
    id: "svc-docs",
    service: "Document extractor",
    source: "AI",
    title: "Invoices into clean data.",
    line: "Reads invoices and receipts so nobody retypes them.",
    href: "#ai",
    Mock: DocMock,
  },
  {
    id: "svc-dash",
    service: "Dashboards",
    source: "AI",
    title: "Ask your numbers a question.",
    line: "Type it the way you'd say it, get the chart.",
    href: "#ai",
    Mock: DashMock,
  },
];

/**
 * xl+: the wireframe bento, columns 2fr 1fr 1fr × three 22rem rows. School ERP spans the 2fr column for two rows,
 * four tiles fill the 2×2 beside it, and the last three fill row 3 (the first of them takes the 2fr column).
 * lg (1024–1279): 3 equal columns with the hero at 2×1, so the singles aren't squeezed to ~220px.
 * Below lg: the hero tile, then the other 7 as a peek carousel.
 */
export function ServiceGrid() {
  const railRef = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);

  const onRailScroll = () => {
    if (railRef.current) setK(snapIndex(railRef.current, REST.length));
  };

  // Cursor-following spotlight, mouse only (touch never sees it).
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const tile = (e.target as Element).closest<HTMLElement>("[data-tile]");
    if (!tile) return;
    const r = tile.getBoundingClientRect();
    tile.style.setProperty("--x", `${e.clientX - r.left}px`);
    tile.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <div onPointerMove={onPointerMove} className="mt-12 md:mt-16 lg:grid lg:auto-rows-[22rem] lg:grid-cols-3 lg:gap-4 xl:grid-cols-[2fr_1fr_1fr]">
      <HeroTile className="h-[27rem] lg:col-span-2 lg:h-auto xl:col-span-1 xl:row-span-2" />
      <div
        ref={railRef}
        onScroll={onRailScroll}
        className={cn(
          "-mx-5 mt-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "md:-mx-12 md:scroll-px-12 md:px-12 lg:contents",
        )}
      >
        {REST.map((s) => (
          <Tile key={s.id} s={s} className="h-[22rem] w-[80%] shrink-0 snap-start sm:w-[46%] lg:h-auto lg:w-auto" />
        ))}
      </div>
      <div aria-hidden className="mt-4 flex items-center justify-between lg:hidden">
        <span className="font-mono text-[12px] tracking-[0.12em] text-mute">
          {k + 1} / {REST.length}
        </span>
        <span className="flex gap-1.5">
          {REST.map((s, j) => (
            <span
              key={s.id}
              className={cn("h-1.5 rounded-full transition-[width,background-color] duration-500", j === k ? "w-4 bg-ink" : "w-1.5 bg-ink/15")}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

const TILE = "group relative flex flex-col overflow-hidden rounded-tile bg-stone";
/** The live UI takes whatever the text leaves (60–70% of the tile) and fades into it. */
const MOCK_AREA = "relative min-h-0 flex-1 overflow-hidden px-5 pt-5 md:px-6 md:pt-6";
/** Text block: lifts 8px on hover (mouse only). The CTA sits in it and is always visible. */
const TEXT = "relative shrink-0 px-5 pt-2 pb-5 transition-transform duration-500 ease-out-expo md:px-6 md:pb-6 pointer-fine:group-hover:-translate-y-2";

function ctaFor(s: Service) {
  const external = s.href.startsWith("http");
  // Our own demos (and the AI layer scene) are demos; client sites are live businesses.
  const text = s.cta ?? (external && !s.href.includes("softsolutionsai.com") ? "See the live site" : "See the demo");
  return { external, text, attrs: external ? { target: "_blank", rel: "noopener" } : {} };
}

function Spotlight() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 pointer-fine:group-hover:opacity-100"
      style={{ background: "radial-gradient(380px circle at var(--x, 50%) var(--y, 40%), rgb(124 108 255 / 0.08), transparent 70%)" }}
    />
  );
}

function TileText({ s, single }: { s: Service; single: boolean }) {
  const { external, text } = ctaFor(s);
  return (
    <>
      <p className="t-eyebrow truncate text-mute">
        {s.service} · {s.source}
      </p>
      <h3 className={cn("t-h3 mt-2", single && "min-h-[2lh]")}>{s.title}</h3>
      <p className={cn("mt-1 text-sm leading-normal text-graphite", single && "min-h-[2lh]")}>{s.line}</p>
      <span className="mt-2 inline-flex items-center gap-1 text-sm leading-5 font-medium text-accent-ink">
        {text}
        <span aria-hidden>{external ? "↗" : "→"}</span>
        {external && <span className="sr-only">(opens in a new tab)</span>}
      </span>
    </>
  );
}

/**
 * School ERP: the one tile you can use. A <button> can't sit inside an <a>, so the tile is a <div>, the mock is
 * interactive, and only the text block below it is the link.
 */
function HeroTile({ className }: { className?: string }) {
  const s = HERO;
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const [tried, setTried] = useState(false);
  const { attrs } = ctaFor(s);
  return (
    <div ref={ref} id={s.id} data-tile className={cn(TILE, className)}>
      <Spotlight />
      {/* Shorter fade than the other tiles: the row the click changes must stay readable. Never reaches the button. */}
      <div
        role="group"
        aria-label="School ERP demo: fee ledger"
        className={cn(MOCK_AREA, "[mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]")}
      >
        <ErpMock live={seen} loop={false} full interactive onSend={() => setTried(true)} />
      </div>
      <div className={cn(TEXT, "pointer-fine:focus-within:-translate-y-2")}>
        {!tried && (
          <p className="mb-1.5 font-mono text-[11px] leading-4 tracking-[0.1em] text-accent-ink uppercase">
            Try it: <span className="pointer-coarse:hidden">click</span>
            <span className="hidden pointer-coarse:inline">tap</span> “Send reminders”
          </p>
        )}
        <a href={s.href} {...attrs} className="block rounded-[4px]">
          <TileText s={s} single={false} />
        </a>
      </div>
    </div>
  );
}

function Tile({ s, className }: { s: Service; className?: string }) {
  // Singles reserve two lines for title and line, so every mock in a row gets the same height.
  const ref = useRef<HTMLAnchorElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const { attrs } = ctaFor(s);
  return (
    <a ref={ref} id={s.id} href={s.href} data-tile {...attrs} className={cn(TILE, className)}>
      <Spotlight />
      <div aria-hidden className={cn(MOCK_AREA, "[mask-image:linear-gradient(to_bottom,#000_62%,transparent)]")}>
        <s.Mock live={seen} loop={false} />
      </div>
      <div className={cn(TEXT, "pointer-fine:group-focus-visible:-translate-y-2")}>
        <TileText s={s} single />
      </div>
    </a>
  );
}
