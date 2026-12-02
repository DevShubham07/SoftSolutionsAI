import { SectionHeader } from "@/components/ui/type";
import { DayStage } from "./stage";

/** H6 — six AI tools as one believable workday, scrubbed by scroll. */
export function AiDay() {
  return (
    <section id="ai" className="bg-stone pt-24 pb-16 md:pt-36 md:pb-24">
      <SectionHeader
        className="shell pb-4"
        eyebrow="A day with your AI layer"
        first="Your AI layer,"
        second="on an ordinary Tuesday."
        lede="Six jobs it does for a bakery-café in Pune, from the morning inbox to the evening report. Times and numbers are illustrative."
      />
      <DayStage />
    </section>
  );
}
