/**
 * Maps what a visitor types in the hero prompt card to one of the five hero demos.
 * Keyword table: docs/revamp/homepage-v2-wireframes.html, section H1. Row order = DEMOS order in
 * components/sections/hero/hero-demo.tsx (School ERP, Restaurant POS, E-commerce, Core banking, AI layer).
 */
const KEYWORDS: readonly (readonly string[])[] = [
  ["school", "fee", "student", "attendance", "report card", "erp"],
  ["restaurant", "table", "cafe", "kitchen", "pos", "booking", "menu"],
  ["store", "shop", "ecommerce", "upi", "cart", "checkout", "sell online"],
  ["bank", "loan", "lending", "fraud", "transaction", "nbfc", "reconcil"],
  ["whatsapp", "chatbot", "ai", "assistant", "support", "reply", "automate"],
];

/** Too short to stand inside other words ("paint", "post", "purpose"), so these match only as whole words. */
const WHOLE_WORD = new Set(["ai", "pos"]);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every keyword must start a word ("fees" matches "fee", "coffee" does not); spaces in phrases match any whitespace.
const PATTERNS = KEYWORDS.map(
  (words) =>
    new RegExp(
      words.map((w) => `\\b${escape(w).replace(/ /g, "\\s+")}${WHOLE_WORD.has(w) ? "\\b" : ""}`).join("|"),
    ),
);

/** Index of the first demo (in table order) whose keywords appear in `text`, or null. Pure. */
export function matchDemo(text: string): number | null {
  const t = text.toLowerCase();
  const k = PATTERNS.findIndex((p) => p.test(t));
  return k === -1 ? null : k;
}
