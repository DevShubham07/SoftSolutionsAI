import { cn } from "@/lib/utils";

/**
 * Slot-machine title: every letter is a 3-tall column that rolls up one step on hover of the nearest `group/card`,
 * each letter a few ms after the one before it. The accessible name is the plain text.
 */
export function RollText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn("relative inline-flex overflow-hidden leading-none", className)}>
      <span className="sr-only">{text}</span>
      {[...text].map((ch, i) => (
        <span
          key={i}
          aria-hidden
          style={{ transitionDelay: `${i * 18}ms` }}
          className="flex shrink-0 flex-col self-start transition-transform duration-[650ms] ease-out-expo group-hover/card:-translate-y-[2em] group-focus-visible/card:-translate-y-[2em]"
        >
          {[0, 1, 2].map((k) => (
            <span key={k} className="block h-[1em] whitespace-pre">
              {ch}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
