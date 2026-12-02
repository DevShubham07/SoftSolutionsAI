import Image from "next/image";
import { cn } from "@/lib/utils";
import type { Stop } from "./data";

/**
 * What a stop shows when it isn't live: its screenshot, or a typographic overview when none exists.
 * Parent must be a size container (container-type: size) so the tall-screenshot pan and cqw type work.
 */
export function Poster({ stop, pan, sizes }: { stop: Stop; pan?: boolean; sizes: string }) {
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
          // Full-page screenshots scroll top → bottom while hovered, like skimming the real page.
          tall && pan && "transition-transform duration-[7s] ease-in-out group-hover/frame:translate-y-[calc(-100%+100cqh)]",
        )}
      />
    );
  }

  const o = stop.overview;
  return (
    // No category/host eyebrow: the frame's URL bar and the category chip under it already say both.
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
