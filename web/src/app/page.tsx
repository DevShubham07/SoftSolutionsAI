import { Hero } from "@/components/sections/hero";
import { Results } from "@/components/sections/results";
import { Proof } from "@/components/sections/proof";
import { Process } from "@/components/sections/process";
import { Services } from "@/components/sections/services";
import { BuildScene } from "@/components/sections/build-scene";
import { AiDay } from "@/components/sections/ai-day";
import { Quote } from "@/components/sections/quote";
import { ToolsHub } from "@/components/sections/tools-hub";
import { Ownership } from "@/components/sections/ownership";
import { Compare } from "@/components/sections/compare";
import { Faq } from "@/components/sections/faq";
import { Cta } from "@/components/sections/cta";

// Section order follows docs/revamp/homepage-v2-wireframes.html (H1–H13). Do not reorder without the lead.
export default function Home() {
  return (
    <>
      <Hero />
      <Results />
      <Proof />
      <Process />
      <Services />
      <BuildScene />
      <AiDay />
      <Quote />
      <ToolsHub />
      <Ownership />
      <Compare />
      <Faq />
      <Cta />
    </>
  );
}
