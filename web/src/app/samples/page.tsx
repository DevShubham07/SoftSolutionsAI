import type { Metadata } from "next";
import { SamplesHero } from "@/components/sections/samples-hero";
import { Projects } from "@/components/sections/projects";
import { WorkingWithUs } from "@/components/sections/working-with-us";
import { Cta } from "@/components/sections/cta";
import { STOPS } from "@/components/sections/voyage/data";
import { SITE } from "@/lib/site";

// Title/description/OG carried over from the current samples.html.
const description =
  "Sites and software we have built and shipped, by industry: restaurants, schools, B2B brands and custom software. DhanMilan, Uptownie, DhanBoost and Swashaa run live for their businesses, plus six more we built in-house.";
const ogDescription =
  "Example builds you can open and click through live. Every SoftSolutionsAI project is custom — these show the range.";

export const metadata: Metadata = {
  title: "Our work",
  description,
  alternates: { canonical: "/samples" },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    url: "/samples",
    title: "Samples — SoftSolutionsAI",
    description: ogDescription,
    images: [{ url: "/og-default.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Samples — SoftSolutionsAI",
    description: ogDescription,
    images: ["/og-default.png"],
  },
};

// Structured data carried over from samples.html (BreadcrumbList + CollectionPage + ItemList), now at /samples.
const page = `${SITE.url}/samples`;
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      "@id": `${page}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Samples", item: page },
      ],
    },
    {
      "@type": "CollectionPage",
      "@id": `${page}#webpage`,
      url: page,
      name: "Samples — SoftSolutionsAI",
      description,
      isPartOf: { "@id": `${SITE.url}/#website` },
      about: { "@id": `${SITE.url}/#organization` },
      breadcrumb: { "@id": `${page}#breadcrumb` },
      mainEntity: {
        "@type": "ItemList",
        name: "Selected work",
        numberOfItems: STOPS.length,
        itemListElement: STOPS.map((s, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: { "@type": "CreativeWork", name: s.name, url: s.url, description: s.line },
        })),
      },
    },
  ],
};

export default function SamplesPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SamplesHero />
      <Projects />
      <WorkingWithUs />
      <Cta first="Want one of these" second="for your business?" lead="Tell us what's broken. An engineer replies — not a sales team." />
    </>
  );
}
