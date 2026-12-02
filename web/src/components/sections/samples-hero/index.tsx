import { TwoTone } from "@/components/ui/type";
import { STOPS } from "@/components/sections/voyage/data";

const clients = STOPS.filter((s) => s.kind === "client").length;

/** S1: the /samples h1. Counts come from the voyage data, so they can't drift. */
export function SamplesHero() {
  return (
    <section className="shell pt-32 pb-14 md:pt-44 md:pb-24">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end lg:gap-16">
        <TwoTone as="h1" size="display" first="Sites we've shipped." second="Open any of them right here." />
        <div>
          <p className="t-body max-w-[42ch] text-graphite">
            Uptownie, DhanBoost and Swashaa run live for their businesses, plus six more we built in-house. Every stop is a
            real site.
          </p>
          {/* Gap-separated, not "·"-separated, so a wrap never starts a line with a dot. */}
          <p className="t-eyebrow mt-6 flex flex-wrap gap-x-5 gap-y-1 text-mute">
            <span className="text-ink">{STOPS.length} live sites</span>
            <span>{clients} for clients</span>
            <span>{STOPS.length - clients} in-house</span>
          </p>
        </div>
      </div>
    </section>
  );
}
