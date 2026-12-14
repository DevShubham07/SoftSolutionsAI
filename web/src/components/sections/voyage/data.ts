export type IndustryId = "restaurant" | "school" | "b2b" | "custom" | "builders";

export type Industry = { id: IndustryId; label: string; blurb: string };

/** The Work page is grouped by these, in this order. A group with no stops shows an open-slot card instead. */
export const INDUSTRIES: Industry[] = [
  { id: "restaurant", label: "Restaurants", blurb: "Marketing, bookings and guest CRM that fill tables, not just feeds." },
  { id: "school", label: "Schools", blurb: "School ERPs and admissions sites that admins, teachers and parents actually use." },
  { id: "b2b", label: "B2B", blurb: "Storefronts and catalogs built to move hundreds of products without getting messy." },
  { id: "custom", label: "Custom software", blurb: "Lending platforms, developer tools and AI workspaces built from scratch." },
  { id: "builders", label: "Builders", blurb: "Project sites, inventory and buyer portals for real-estate builders." },
];

export type Stop = {
  slug: string;
  name: string;
  industry: IndustryId;
  kind: "client" | "in-house";
  category: string;
  line: string;
  /** "Open full site" destination. */
  url: string;
  /** Framed live in the voyage when active. Client sites send X-Frame-Options DENY/SAMEORIGIN, so they have none. */
  embed?: string;
  /** Full-screen in-site viewer (public/samples/<slug>.html); phones open it instead of the bare site. */
  viewer?: string;
  poster?: { src: string; alt: string; tall?: boolean };
  /** Typographic stand-in for a site with no screenshot yet. */
  overview?: { chips: string[]; facts: string[] };
};

/** In-house demos: "Open full site" goes to the demo's own subdomain; the voyage frames the same-origin copy under
 *  public/samples/sites (the subdomains refuse framing from www); phones open the in-site viewer page. */
const demo = (sub: string, embed: string) => ({
  url: `https://${sub}.softsolutionsai.com/`,
  embed: `/samples/sites/${embed}`,
  viewer: `/samples/${sub}.html`,
});

// Names, categories and copy from the current samples.html (descriptions condensed to one line each).
const ALL: Stop[] = [
  {
    slug: "uptownie",
    industry: "b2b",
    name: "Uptownie",
    kind: "client",
    category: "D2C fashion · womenswear",
    line: "A new womenswear drop every Wednesday since 2015, kept browsable by type, occasion, trend and price band.",
    url: "https://uptownie.com/",
    poster: { src: "/samples/previews/uptownie.jpg", alt: "The Uptownie storefront, showing category navigation and the current drop", tall: true },
  },
  {
    slug: "dhanboost",
    industry: "custom",
    name: "DhanBoost",
    kind: "client",
    category: "FinTech · digital lending",
    line: "A lending site that converts a borrower in minutes and still discloses every cost a regulated lender must show.",
    url: "https://dhanboost.com/",
    poster: { src: "/samples/previews/dhanboost.jpg", alt: "The DhanBoost site, showing the loan calculator and repayment-date planner", tall: true },
  },
  {
    slug: "swashaa",
    industry: "b2b",
    name: "Swashaa",
    kind: "client",
    category: "E-commerce · demi-fine jewellery",
    line: "700+ designs across five collections, with several promotions live at once and still easy to shop.",
    url: "https://www.swashaa.com/",
    overview: {
      chips: ["Women", "Men", "Kids", "Mangalsutra", "Handbags"],
      facts: ["700+ designs", "18K gold plated, silver, rose gold", "Bundles, BOGO, prepaid offers"],
    },
  },
  {
    slug: "dinevibes",
    industry: "restaurant",
    name: "DineVibe Studio",
    kind: "in-house",
    category: "Hospitality · restaurant growth",
    line: "Ads, social and guest CRM run as one system, pointed at covers per night instead of likes.",
    url: "https://dinevibes.in/",
    embed: "https://dinevibes.in/",
    viewer: "/samples/dinevibes.html",
    poster: { src: "/samples/previews/dinevibes.jpg", alt: "The DineVibe Studio marketing site homepage" },
  },
  {
    slug: "eschool365",
    industry: "school",
    name: "E-School 365",
    kind: "in-house",
    category: "Education · school ERP",
    line: "One login for fees, attendance, exams and salaries, shared by admins, teachers and accountants.",
    ...demo("eschool365", "eschool365/index.html"),
    poster: { src: "/samples/previews/eschool365.jpg", alt: "The E-School 365 admin dashboard" },
  },
  {
    slug: "redwood",
    industry: "school",
    name: "Redwood School",
    kind: "in-house",
    category: "Education · school website",
    line: "Admissions, curriculum, campus tours and term news on one site a parent can get through in a single visit.",
    ...demo("redwood", "redwood/index.html"),
    poster: { src: "/samples/previews/redwood.jpg", alt: "The Redwood School homepage" },
  },
  {
    slug: "solene",
    industry: "b2b",
    name: "Solène",
    kind: "in-house",
    category: "E-commerce · D2C skincare",
    line: "Starts from the skin concern, not the catalog, and narrows it to a routine before checkout.",
    ...demo("solene", "solene.html"),
    poster: { src: "/samples/previews/solene.jpg", alt: "The Solène skincare homepage, shop by concern" },
  },
  {
    slug: "vector",
    industry: "custom",
    name: "Vector",
    kind: "in-house",
    category: "SaaS · developer platform",
    line: "Answers what the platform does, what it costs and who already relies on it, before a developer bounces.",
    ...demo("vector", "vector.html"),
    poster: { src: "/samples/previews/vector.jpg", alt: "The Vector developer-platform marketing site homepage" },
  },
  {
    slug: "atlas",
    industry: "custom",
    name: "Atlas",
    kind: "in-house",
    category: "SaaS · AI workspace",
    line: "Reads incoming calls and emails, cites its sources and drafts the reply, so a person approves instead of writing.",
    ...demo("atlas", "atlas.html"),
    poster: { src: "/samples/previews/atlas.jpg", alt: "The Atlas AI workspace dashboard" },
  },
];

const ORDER = INDUSTRIES.map((x) => x.id);
/** Sorted by industry (stable, so order within an industry is the order above). */
export const STOPS: Stop[] = [...ALL].sort((a, b) => ORDER.indexOf(a.industry) - ORDER.indexOf(b.industry));

export const stopsIn = (id: IndustryId) => STOPS.filter((s) => s.industry === id);

export const KIND_LABEL = { client: "Live client site", "in-house": "Built in-house" } as const;

export const host = (url: string) => new URL(url).host;
