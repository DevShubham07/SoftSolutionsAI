import { SectionHeader } from "@/components/ui/type";
import { BuildStage } from "./stage";

/** H5 — scroll scrubs one sample School ERP from wireframe to live, across the six stages. */
export function BuildScene() {
  return (
    <section id="build" className="bg-paper pt-12 md:pt-[72px]">
      <SectionHeader
        className="shell pb-12 md:pb-16"
        first="Watch a product get built."
        second="Every week, on the record."
        lede="Scroll through eight weeks of a sample School ERP: the wireframe, the prototype you sign off, Friday demos, launch day and what happens after."
      />
      <BuildStage />
    </section>
  );
}
