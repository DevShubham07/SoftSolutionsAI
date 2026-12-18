"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { host, type Stop } from "./data";

/**
 * What a stop shows when it isn't live: its local screenshot, or a live browser-framed preview
 * of the site URL (falling back to a typographic overview if the screenshot is unavailable).
 */
export function Poster({ stop, pan, sizes }: { stop: Stop; pan?: boolean; sizes: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (stop.poster) {
    const { src, alt, tall } = stop.poster;
    return (
      <Image
        src={src}
        alt={alt}
        width={1100}
        height={tall ? 2200 : 688}
        sizes={sizes}
        className={cn(
          "absolute inset-x-0 top-0 h-auto w-full",
          tall && pan && "transition-transform duration-[7s] ease-in-out group-hover/frame:translate-y-[calc(-100%+100cqh)]",
        )}
      />
    );
  }

  if (!imgFailed) {
    const shotUrl = `https://s0.wp.com/mshots/v1/${encodeURIComponent(stop.url)}?w=1200`;
    return (
      <div className="absolute inset-0 flex flex-col bg-[#F8FAFC]">
        <div className="flex h-7 shrink-0 items-center gap-2 border-b border-black/5 bg-white/95 px-3">
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#FF5F56]" />
            <span className="h-2 w-2 rounded-full bg-[#FFBD2E]" />
            <span className="h-2 w-2 rounded-full bg-[#27C93F]" />
          </div>
          <span className="mx-auto truncate rounded-md bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-[10px] text-[#64748B]">
            {host(stop.url)}
          </span>
        </div>
        <div className="relative flex-1 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shotUrl}
            alt={`${stop.name} website preview`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-top transition-transform duration-[1.4s] ease-out group-hover/card:scale-[1.03]"
          />
        </div>
      </div>
    );
  }

  const o = stop.overview;
  return (
    <div className="absolute inset-0 flex flex-col justify-between bg-paper p-[5cqw]">
      <div>
        <p className="text-[14cqw] leading-[0.9] font-medium tracking-[-0.05em] text-ink">{stop.name}</p>
        {o && (
          <ul className="mt-[3cqw] flex flex-wrap gap-[1cqw]">
            {o.chips.map((c) => (
              <li key={c} className="rounded-full border border-hair px-[1.6cqw] py-[0.6cqw] text-[max(11px,1.5cqw)] text-graphite">
                {c}
              </li>
            ))}
          </ul>
        )}
      </div>
      {o && (
        <ul className="grid grid-cols-3 border-t border-hair">
          {o.facts.map((f, i) => (
            <li key={f} className={cn("pt-[2cqw] pr-[2cqw] text-[max(11px,1.6cqw)] leading-snug text-graphite", i > 0 && "border-l border-hair pl-[2cqw]")}>
              {f}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
