import type { ReactNode } from "react";
import { Pill } from "@/components/ui/pill";
import { TwoTone } from "@/components/ui/type";
import { SITE } from "@/lib/site";

// The exact text the WhatsApp button pre-fills, so the thread shows what tapping it really sends.
const PREFILL = new URL(SITE.whatsapp).searchParams.get("text") ?? "";

export function Cta({
  first = "Tell us what's broken.",
  // nbsp keeps the dash on line one when the headline wraps
  second = "An engineer replies — not a sales team.",
  lead = "No form. No discovery call. No slide deck.",
}: {
  first?: ReactNode;
  second?: ReactNode;
  lead?: ReactNode;
}) {
  return (
    // Own padding instead of <Section>: the footer follows, so the bottom gap is tighter than the section rhythm.
    <section id="cta" aria-label="Start a project" className="shell pt-12 pb-10 md:pt-[72px] md:pb-16">
      <div className="grid gap-12 rounded-tile bg-night px-6 py-14 md:px-14 md:py-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-16 lg:px-20">
        <div>
          <TwoTone first={first} second={second} tone="night" />
          <p className="t-body mt-5 text-night-mute">{lead}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Pill href={SITE.whatsapp} variant="paper" arrow>
              Start on WhatsApp
            </Pill>
            <Pill href={SITE.phone} variant="ghost-night">
              Call now
            </Pill>
          </div>
          <p className="mt-7 text-[15px] text-night-mute">
            Or email{" "}
            <a
              href={`mailto:${SITE.email}`}
              className="inline-block whitespace-nowrap text-paper underline decoration-night-line underline-offset-4 hover:decoration-paper"
            >
              {SITE.email}
            </a>
          </p>
        </div>

        <figure className="w-full max-w-[440px] rounded-panel border border-night-line bg-night-2 p-5 md:p-6 lg:justify-self-end">
          <figcaption className="t-eyebrow flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-night-line pb-4 text-night-mute">
            <span>What the button sends</span>
            <span className="text-paper/70">To {SITE.phoneDisplay}</span>
          </figcaption>
          <div className="mt-5 flex flex-col gap-3">
            <div className="ml-auto max-w-[88%] rounded-panel rounded-br-[4px] bg-paper/[0.07] px-4 pt-3 pb-2 text-[15px] leading-snug text-paper">
              {PREFILL}
              <span className="mt-1 block text-right font-mono text-[11px] text-night-mute">
                Sent · <span aria-label="delivered">✓✓</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span
                aria-label="An engineer is typing"
                role="img"
                className="inline-flex items-center gap-1 rounded-panel rounded-bl-[4px] border border-night-line px-4 py-3.5"
              >
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${i * 160}ms` }}
                    className="size-1.5 animate-pulse rounded-full bg-night-mute"
                  />
                ))}
              </span>
              <span className="font-mono text-[11px] tracking-[0.08em] text-night-mute uppercase">Engineer · typing</span>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
