import { Eyebrow } from "@/components/ui/type";
import { QuoteReveal } from "./reveal";

const QUOTE =
  "Most agencies sell you a slide deck. We’d rather put a working prototype in your hands in week one, and let the engineer who built it answer your questions.";

/** Crop mark for one corner of the notebook frame. */
function Corner({ className }: { className: string }) {
  return <span aria-hidden className={`absolute size-4 border-mute/60 ${className}`} />;
}

/** H7 — one quiet moment between the two big scenes. */
export function Quote() {
  return (
    <section aria-label="Why we work this way" className="section-y bg-paper">
      <div className="shell">
        <div className="relative mx-auto max-w-[56rem] px-6 py-12 md:px-16 md:py-20">
          <Corner className="top-0 left-0 border-t border-l" />
          <Corner className="top-0 right-0 border-t border-r" />
          <Corner className="bottom-0 left-0 border-b border-l" />
          <Corner className="right-0 bottom-0 border-r border-b" />
          <Eyebrow>Why we work this way</Eyebrow>
          <div className="mt-6 md:mt-8">
            <QuoteReveal text={QUOTE} />
          </div>
        </div>
      </div>
    </section>
  );
}
