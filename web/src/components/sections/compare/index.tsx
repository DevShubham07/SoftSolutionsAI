import { Section } from "@/components/ui/section";
import { SectionHeader } from "@/components/ui/type";
import { cn } from "@/lib/utils";
import { InViewRow } from "./in-view-row";

// Lifted verbatim from the current index.html section 04 (the cmp-table DATA). Stages are a real sequence.
const ROWS = [
  {
    stage: "First contact",
    agency: ["discovery call", "NDA exchange", "proposal slide deck", "signed SOW (long after)"],
    us: ["a WhatsApp message", "an engineer replies, same day", "a quote in writing"],
  },
  {
    stage: "Design",
    agency: ["UX research phase", "brand workshop", "wireframes v1 → v3", "hi-fi mocks, PM review"],
    us: ["a clickable prototype, before we sign", "you break it, we fix it", "the same engineer who'll build it"],
  },
  {
    stage: "Build",
    agency: ["offshored to a dev partner", "Monday status reports", "code you never see", "a black box"],
    us: ["Friday demos, weekly", "a staging URL you can open anytime", "direct WhatsApp to the engineers", "your repo, your servers"],
  },
  {
    stage: "After launch",
    agency: ["support tickets", "SLA terms", "an escalation matrix", "an account manager"],
    us: ["the same team on WhatsApp", "no tickets", "break-it-we-fix-it", "forever"],
  },
];

const COLS = "lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1fr)]";

export function Compare() {
  return (
    <Section aria-label="What you don't have to do">
      <SectionHeader
        first="What you don't have to do."
        second="None of it happens here."
        lede="The left column is how a project usually goes with an agency. The right is how it goes with us."
      />

      <div className="mt-14 md:mt-20">
        {/* Column heads: desktop only; phones label each row instead. */}
        <div aria-hidden className={cn("hidden lg:grid", COLS)}>
          <span />
          <span className="t-eyebrow px-6 pt-6 pb-4 text-mute">Typical agency</span>
          <span className="t-eyebrow rounded-t-tile bg-stone px-8 pt-6 pb-4 text-ink">SoftSolutionsAI</span>
        </div>

        <ol>
          {ROWS.map((row, i) => (
            <InViewRow
              key={row.stage}
              className={cn("group/row grid border-t border-hair py-6 lg:py-0", COLS, i === ROWS.length - 1 && "border-b lg:border-b-0")}
            >
              <h3 className="t-eyebrow flex gap-3 text-ink lg:py-7">
                <span className="text-mute">{String(i + 1).padStart(2, "0")}</span>
                {row.stage}
              </h3>

              <div className="mt-4 lg:mt-0 lg:px-6 lg:py-7">
                <p className="t-eyebrow mb-2 text-[11px] text-mute lg:sr-only">Typical agency</p>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col lg:gap-2">
                  {row.agency.map((item, j) => (
                    <li key={item} className="text-[15px] leading-snug">
                      <s
                        style={{ transitionDelay: `${j * 140}ms` }}
                        className={cn(
                          "text-graphite no-underline transition-[color,background-size] duration-700 ease-out-expo",
                          // A drawn strike line (background, so it follows wrapped lines) instead of text-decoration.
                          "bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_58%] bg-no-repeat [box-decoration-break:clone]",
                          "group-data-in/row:bg-[length:100%_1px] group-data-in/row:text-mute",
                          "motion-reduce:bg-[length:100%_1px] motion-reduce:text-mute",
                        )}
                      >
                        {item}
                      </s>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className={cn(
                  "mt-4 rounded-panel bg-stone p-5 lg:mt-0 lg:rounded-none lg:px-8 lg:py-7",
                  i === ROWS.length - 1 && "lg:rounded-b-tile",
                )}
              >
                <p className="t-eyebrow mb-2 text-[11px] text-mute lg:sr-only">SoftSolutionsAI</p>
                <ul className="flex flex-col gap-2">
                  {row.us.map((item) => (
                    <li key={item} className="text-[15px] leading-snug text-ink">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </InViewRow>
          ))}
        </ol>
      </div>
    </Section>
  );
}
