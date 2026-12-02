import { Fragment } from "react";
import { Pill } from "@/components/ui/pill";
import { Section } from "@/components/ui/section";
import { Eyebrow, TwoTone } from "@/components/ui/type";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

type Item = { q: string; lead: string; points?: [label: string, text: string][] };

// Questions and answers verbatim from the current index.html (order kept).
const FAQ: Item[] = [
  {
    q: "What types of custom software solutions does SoftSolutionsAI build?",
    lead: "SoftSolutionsAI is a full-stack software development company in India that builds end-to-end, custom software tailored to your core business operations. We can architect a custom solution for almost any industry, but our production suites and live working demos cover four core sectors:",
    points: [
      ["Banking & fintech software", "Transaction dashboards, real-time fraud-detection consoles, and automated reconciliation systems."],
      ["School management software (ERP)", "Instant classroom attendance, parent-sync apps, fee tracking, and automated report cards."],
      ["Restaurant management software", "Table reservations, floor and cover management, waitlists, and kitchen-ordering workflows."],
      ["E-commerce development", "Fully bespoke storefronts, shopping carts, inventory management, and custom checkout experiences."],
    ],
  },
  {
    q: "We already use existing software. Can SoftSolutionsAI add AI capabilities without a complete rebuild?",
    lead: "Yes. As a specialized AI automation agency in India, our \"AI Layer\" is built to bolt intelligence onto your existing tools—with zero rip-and-replace. We integrate modern AI directly into what your team already runs:",
    points: [
      ["AI email management", "Drops into your existing inbox to automatically categorize messages, summarize urgent client requests, and draft context-aware replies."],
      ["Custom AI chatbots", "Trained strictly on your own documentation, store policies, and help files to answer customer queries directly inside your product."],
      ["Plain-English AI dashboards", "Connect to your live business data so you can ask analytical questions in plain English and generate real-time charts and revenue forecasts on demand."],
    ],
  },
  {
    q: "How does your development process differ from a typical software agency?",
    lead: "Most agencies slow you down with sales teams, discovery calls, slide decks, and black-box offshoring. We strip out the friction:",
    points: [
      ["Engineers, not salesmen", "From your first WhatsApp message, you talk directly to the software engineer who will actually build and support your product."],
      ["A prototype before you commit", "We build a clickable, interactive prototype for you to test—and try to break—before development begins."],
      ["Weekly Friday demos", "You see real, working software every week, deployed continuously to a staging URL you can check anytime. We build directly on your servers and repositories, so there's never a black box."],
    ],
  },
  {
    q: "What kind of post-launch support and maintenance do you provide?",
    lead: "You won't be handed off to account managers, ticket queues, or escalation matrices. You get direct WhatsApp access to the same engineer who built your software from day one. If something breaks, you message us and we fix it. As your business grows, the same hands stay available to build new features, ship upgrades, and keep your systems running.",
  },
  {
    q: "How do I get started or request a quote for my project?",
    lead: "There are no tedious contact forms, NDA delays, or multi-week discovery phases. Just send a direct WhatsApp message or email us at info.softsolutionsai@gmail.com with a short description of what you need built—or what problem is slowing your business down. An engineer replies the same day to talk through the architecture and send you a straightforward, written quote.",
  },
];

const plain = (it: Item) => [it.lead, ...(it.points ?? []).map(([l, t]) => `${l}: ${t}`)].join(" ");

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((it) => ({
    "@type": "Question",
    name: it.q,
    acceptedAnswer: { "@type": "Answer", text: plain(it) },
  })),
};

// The two inline links the original answer carries.
const LINKS: Record<string, string> = {
  "WhatsApp message": "https://wa.me/919258494901",
  [SITE.email]: `mailto:${SITE.email}`,
};
const LINK_RE = new RegExp(`(${Object.keys(LINKS).map((k) => k.replace(/\./g, "\\.")).join("|")})`);

function Linked({ text }: { text: string }) {
  return text.split(LINK_RE).map((part, i) =>
    LINKS[part] ? (
      <a
        key={i}
        href={LINKS[part]}
        {...(LINKS[part].startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}
        className="text-accent-ink underline decoration-accent-ink/30 underline-offset-4 hover:decoration-accent-ink"
      >
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

export function Faq() {
  return (
    <Section id="faq" aria-label="Frequently asked questions">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-10">
        <div className="lg:col-start-1 lg:row-start-1">
          <Eyebrow>FAQ</Eyebrow>
          <TwoTone first="Questions, answered" second="by an engineer." className="mt-4" />
          <p className="t-body mt-5 max-w-[38ch] text-graphite">
            The things people ask before they send us that first WhatsApp message.
          </p>
        </div>

        <div className="border-b border-hair lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {FAQ.map((it, i) => (
            <details
              key={it.q}
              name="faq"
              open={i === 0}
              className={cn(
                "group border-t border-hair [interpolate-size:allow-keywords]",
                // Smooth height where ::details-content is supported; instant elsewhere.
                "details-content:h-0 details-content:overflow-clip details-content:transition-[height,content-visibility] details-content:transition-discrete details-content:duration-500 details-content:ease-out-expo",
                "open:details-content:h-auto",
              )}
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-6 py-6 text-[18px] leading-snug font-medium tracking-[-0.01em] text-ink md:text-[20px] [&::-webkit-details-marker]:hidden">
                <span className="max-w-[46ch]">{it.q}</span>
                <span
                  aria-hidden
                  className="relative mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-hair transition-colors group-hover:bg-stone group-open:bg-ink"
                >
                  <span className="absolute h-px w-3 bg-ink transition-colors group-open:bg-paper" />
                  <span className="absolute h-3 w-px bg-ink transition-[transform,background-color] duration-300 ease-out-expo group-open:scale-y-0 group-open:bg-paper" />
                </span>
              </summary>
              <div className="max-w-[64ch] pb-8 text-[16px] leading-relaxed text-graphite">
                <p>
                  <Linked text={it.lead} />
                </p>
                {it.points && (
                  <ul className="mt-4 flex flex-col gap-3 border-l border-hair pl-5">
                    {it.points.map(([label, text]) => (
                      <li key={label}>
                        <b className="font-medium text-ink">{label}:</b> {text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          ))}
        </div>

        {/* One card: after the answers on phones, pinned under the heading on desktop. */}
        <div className="rounded-tile bg-stone p-6 md:p-8 lg:sticky lg:top-28 lg:col-start-1 lg:row-start-2 lg:self-start">
          <p className="t-h3 text-ink">Not on the list?</p>
          <p className="mt-2 text-[15px] leading-relaxed text-graphite">
            Ask it on WhatsApp. The engineer who would build it answers, the same day.
          </p>
          <Pill href={SITE.whatsapp} arrow className="mt-6">
            Start on WhatsApp
          </Pill>
        </div>
      </div>
    </Section>
  );
}
