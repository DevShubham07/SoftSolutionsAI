import { TwoTone } from "@/components/ui/type";
import { Parallax } from "@/components/ui/parallax";
import { HeroDemo } from "./hero-demo";

export function Hero() {
  return (
    <section id="top" className="overflow-x-clip pt-28 pb-20 md:pt-[7.5rem] md:pb-24">
      <div className="shell">
        {/* Parallax: the headline trails the page as the hero leaves, so the prompt card and demos read as nearer. */}
        <Parallax y={[0, 120]} opacity={[1, 0.25]} offset={["start 96px", "end start"]} className="mx-auto max-w-[1100px] text-left sm:text-center">
          <TwoTone
            as="h1"
            size="display"
            first="Custom software & AI automation,"
            second="built by engineers in India."
          />
          <p className="t-body mt-5 max-w-[600px] text-graphite sm:mx-auto">
            We turn the problem slowing your business down into software you can run. You talk to the engineer building
            it, not a sales team.
          </p>
        </Parallax>
        <HeroDemo />
      </div>
    </section>
  );
}
