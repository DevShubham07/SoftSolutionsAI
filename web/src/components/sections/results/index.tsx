"use client";

import { useRef, useState } from "react";
import { STOPS } from "../voyage/data";
import { Poster } from "../voyage/poster";
import { Count } from "./count";
import { Parallax } from "@/components/ui/parallax";
import { cn, snapIndex } from "@/lib/utils";

// Copy is verbatim from docs/revamp/homepage-v2-wireframes.html (H2). Figures are reported by the clients.
const RESULTS = [
  { slug: "uptownie", prefix: "+", to: 52, suffix: "%", decimals: 0, line: "Monthly sales after the new storefront went live.", label: "Uptownie · D2C fashion" },
  { slug: "dhanboost", prefix: "₹", to: 1.25, suffix: " Cr", decimals: 2, line: "Loans disbursed through the lending platform we built end to end.", label: "DhanBoost · Digital lending" },
  { slug: "swashaa", prefix: "+", to: 65, suffix: "%", decimals: 0, line: "More orders after we shortened the path from browsing to checkout.", label: "Swashaa · D2C" },
] as const;

const stopOf = (slug: string) => STOPS.find((s) => s.slug === slug)!;

/** H2: client results strip under the hero. Eyebrow only, so it reads as part of the hero. */
export function Results() {
  const railRef = useRef<HTMLUListElement>(null);
  const [k, setK] = useState(0);

  return (
    <section aria-label="Results reported by clients" className="pb-12 md:pb-[72px]">
      <div className="shell">
        <p className="t-eyebrow text-mute">Results · reported by clients</p>
        <ul
          ref={railRef}
          onScroll={() => railRef.current && setK(snapIndex(railRef.current, RESULTS.length))}
          className={cn(
            "-mx-5 mt-4 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            "md:-mx-12 md:scroll-px-12 md:px-12 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0",
          )}
        >
          {RESULTS.map((r, i) => (
            <li key={r.slug} className="w-[80%] shrink-0 snap-start sm:w-[46%] lg:w-auto">
              {/* Staggered parallax (lg+ row only): the middle tile drifts against the other two. */}
              <Parallax y={i === 1 ? [36, -36] : [0, 0]} media="(min-width: 64rem)" className="h-full">
                <a
                  href={`/samples#${r.slug}`}
                  className="flex h-full flex-col rounded-tile bg-stone p-4 transition-colors duration-200 pointer-fine:hover:bg-stone-2 md:p-5"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-panel bg-paper [container-type:size]">
                    <Poster stop={stopOf(r.slug)} sizes="(min-width: 1024px) 400px, 80vw" />
                  </div>
                  <p className="t-number mt-5 text-ink">
                    <Count to={r.to} prefix={r.prefix} suffix={r.suffix} decimals={r.decimals} />
                  </p>
                  <p className="mt-3 text-[15px] leading-normal text-graphite">{r.line}</p>
                  <p className="t-eyebrow mt-auto pt-5 text-[11px] text-mute">{r.label}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-sm leading-5 font-medium text-accent-ink">
                    See the work <span aria-hidden>→</span>
                  </span>
                </a>
              </Parallax>
            </li>
          ))}
        </ul>
        <p aria-hidden className="mt-4 font-mono text-[12px] tracking-[0.12em] text-mute lg:hidden">
          {k + 1} / {RESULTS.length}
        </p>
        <p className="mt-4 text-sm text-graphite lg:mt-6">Figures shared by each client, as of December 2026.</p>
      </div>
    </section>
  );
}
