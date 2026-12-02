import { Section } from "@/components/ui/section";
import { SectionHeader } from "@/components/ui/type";
import { ProcessSteps } from "./steps";

export function Process() {
  return (
    <Section id="process">
      <SectionHeader
        eyebrow="How we work"
        first="One process."
        second="Six moments. No surprises."
        lede="Friday demos, every Friday. The same engineer from the first message to long after launch."
      />
      <ProcessSteps />
    </Section>
  );
}
