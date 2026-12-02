import { TwoTone } from "@/components/ui/type";
import { HeroDemo } from "./hero-demo";

export function Hero() {
  return (
    <section id="top" className="overflow-x-clip pt-28 pb-20 md:pt-[7.5rem] md:pb-24">
      <div className="shell">
        <div className="mx-auto max-w-[1100px] text-left sm:text-center">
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
        </div>
        <HeroDemo />
      </div>
    </section>
  );
}
