import { STOPS } from "../voyage/data";
import { CountUp } from "./count-up";

// Numbers checked against the source pages: samples.html lists 9 sites; index.html shows 4 industry demos
// ("Four industries. Four working demos.") and 7 AI tools in its AI section; the same engineer runs a project end to end.
const FACTS = [
  { n: STOPS.length, label: "Live sites you can open", line: "Client sites and our own builds, from a lending platform to a school ERP." },
  { n: 4, label: "Industries with working demos", line: "Banking, schools, restaurants and e-commerce." },
  { n: 7, label: "AI tools you can add", line: "Receptionist, document extractor, review replies and more, on your own stack." },
  { n: 1, label: "Engineer from first message to launch", line: "The person answering on WhatsApp writes the code, and stays after launch." },
];

export function Proof() {
  return (
    <section aria-label="SoftSolutionsAI in numbers" className="pb-12 md:pb-[72px]">
      <div className="shell">
        <dl className="grid grid-cols-2 gap-px border-y border-hair bg-hair lg:grid-cols-4">
          {FACTS.map((f) => (
            <div key={f.label} className="flex flex-col bg-paper px-5 py-8 lg:px-8 lg:py-10">
              <dt className="t-eyebrow order-2 mt-4 text-mute">{f.label}</dt>
              <dd className="t-number order-1 text-ink">
                <CountUp to={f.n} />
              </dd>
              <dd className="order-3 mt-2 max-w-[17rem] text-sm leading-normal text-graphite max-sm:hidden">{f.line}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
