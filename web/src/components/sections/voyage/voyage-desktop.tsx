"use client";

import { useLenis } from "lenis/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { host, KIND_LABEL, STOPS, type Stop } from "./data";
import { Poster } from "./poster";

const SIZES = "(min-width: 1024px) 960px, 100vw";
const pad = (n: number) => String(n).padStart(2, "0");

/** Sticky index on the left; stops scroll on the right. The stop crossing mid-viewport is active, and only it goes live. */
export function VoyageDesktop() {
  const [active, setActive] = useState(0);
  const lenis = useLenis();
  const stops = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const els = stops.current?.querySelectorAll<HTMLElement>("[data-stop]");
    if (!els) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.stop));
      },
      { rootMargin: "-45% 0px -54% 0px" }, // a thin band across the middle of the viewport
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jump = (e: MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (!lenis) return; // plain anchor jump without smooth scroll
    e.preventDefault();
    lenis.scrollTo(`#${slug}`); // [id] scroll-margin-top clears the header
  };

  const group = (kind: Stop["kind"]) => (
    <div>
      <p className="t-eyebrow pl-4 text-mute">{kind === "client" ? "Live client sites" : "Built in-house"}</p>
      <ol className="mt-2">
        {STOPS.map((s, i) =>
          s.kind !== kind ? null : (
            <li key={s.slug}>
              <a
                href={`#${s.slug}`}
                onClick={(e) => jump(e, s.slug)}
                aria-current={active === i ? "location" : undefined}
                className="group relative flex min-h-11 items-center gap-3 rounded-r-full pl-4 text-[15px] text-mute transition-colors hover:text-ink aria-[current]:text-ink"
              >
                {active === i && (
                  <motion.span
                    layoutId="voyage-active"
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute top-2.5 bottom-2.5 left-0 w-0.5 rounded-full bg-accent"
                  />
                )}
                <span className="font-mono text-[12px] tracking-[0.08em]">{pad(i + 1)}</span>
                {s.name}
              </a>
            </li>
          ),
        )}
      </ol>
    </div>
  );

  return (
    <div className="grid grid-cols-[220px_minmax(0,1fr)] gap-16 xl:grid-cols-[260px_minmax(0,1fr)]">
      <nav aria-label="Sites" className="sticky top-28 flex flex-col gap-8 self-start">
        {group("client")}
        {group("in-house")}
      </nav>

      <div ref={stops} className="flex flex-col gap-28">
        {STOPS.map((s, i) => (
          <article key={s.slug} id={s.slug} data-stop={i} aria-labelledby={`${s.slug}-name`}>
            {active === i && s.embed ? <LiveFrame stop={s} i={i} /> : <StaticFrame stop={s} i={i} />}
            <div className="mt-6 flex items-start justify-between gap-8">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="rounded-full border border-hair px-3 py-1 text-[13px] text-graphite">{s.category}</span>
                  <span className="t-eyebrow text-[11px] text-mute">{KIND_LABEL[s.kind]}</span>
                </div>
                <h3 id={`${s.slug}-name`} className="t-h3 mt-4">
                  {s.name}
                </h3>
                <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-graphite">{s.line}</p>
              </div>
              <Pill href={s.url} variant="ghost" size="sm" className="mt-1 shrink-0">
                Open full site <span aria-hidden>↗</span>
              </Pill>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

type Marker = "live" | "loading" | "preview" | "screenshot" | "overview";

function Shell({
  stop,
  i,
  marker,
  outlined,
  onMouseLeave,
  children,
}: {
  stop: Stop;
  i: number;
  marker: Marker;
  outlined?: boolean;
  onMouseLeave?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="group/frame rounded-tile bg-stone p-2" onMouseLeave={onMouseLeave}>
      <div className="flex h-11 items-center justify-between gap-4 pr-3 pl-2">
        <span className="flex min-w-0 items-center gap-3">
          <span className="font-mono text-[12px] text-mute">
            {pad(i + 1)} / {pad(STOPS.length)}
          </span>
          <span className="truncate rounded-full bg-paper px-3 py-1 font-mono text-[12px] text-graphite">{host(stop.url)}</span>
        </span>
        <span className="t-eyebrow flex shrink-0 items-center gap-2 text-[11px] text-graphite">
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              marker === "live" ? "animate-pulse bg-ui-ok" : marker === "loading" ? "border border-mute" : "bg-mute/50",
            )}
          />
          {marker}
        </span>
      </div>
      <div
        className={cn(
          "relative aspect-[16/10] overflow-hidden rounded-panel bg-paper [container-type:size]",
          outlined && "outline-2 outline-offset-[3px] outline-accent",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function StaticFrame({ stop, i }: { stop: Stop; i: number }) {
  const marker: Marker = stop.embed ? "preview" : stop.poster ? "screenshot" : "overview";
  return (
    <Shell stop={stop} i={i} marker={marker}>
      <Poster stop={stop} pan sizes={SIZES} />
    </Shell>
  );
}

/** Mounted only while the stop is active, so leaving it unmounts the iframe and resets this state. */
function LiveFrame({ stop, i }: { stop: Stop; i: number }) {
  const [mounted, setMounted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const iframe = useRef<HTMLIFrameElement>(null);

  // Short delay so scrolling quickly past a stop doesn't start loading the site.
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 450);
    return () => clearTimeout(t);
  }, []);

  return (
    <Shell stop={stop} i={i} marker={loaded ? "live" : "loading"} outlined={interactive} onMouseLeave={() => setInteractive(false)}>
      <Poster stop={stop} sizes={SIZES} />
      {mounted && (
        <iframe
          ref={iframe}
          src={stop.embed}
          title={`${stop.name}, live site`}
          onLoad={() => setLoaded(true)}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          className={cn(
            "absolute inset-0 h-full w-full border-0 bg-paper transition-opacity duration-500",
            loaded ? "opacity-100" : "opacity-0",
            // Until clicked, wheel and touch go to the page, so scrolling past never gets trapped in the site.
            interactive ? "pointer-events-auto" : "pointer-events-none",
          )}
        />
      )}
      {loaded && !interactive && (
        <button
          type="button"
          onClick={() => {
            setInteractive(true);
            iframe.current?.focus();
          }}
          className="absolute inset-0 flex cursor-pointer items-end justify-center pb-5 focus-visible:outline-offset-[-4px]"
        >
          <span className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper shadow-ring">
            Click to use {stop.name} here
          </span>
        </button>
      )}
    </Shell>
  );
}
