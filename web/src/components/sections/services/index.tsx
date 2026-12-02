import { Section } from "@/components/ui/section";
import { SectionHeader } from "@/components/ui/type";
import { ServiceGrid } from "./grid";

export function Services() {
  return (
    <Section id="services">
      <SectionHeader
        eyebrow="What we build"
        first="Everything your business runs on."
        second="Built around how you work."
        lede="The eight things we build most. Two open a working demo, two open sites we built in that industry, and four are AI tools that plug into what you already run."
      />
      <ServiceGrid />
    </Section>
  );
}
