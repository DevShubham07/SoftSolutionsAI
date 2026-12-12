You are redesigning ONE page of an existing production site: softsolutionsai.com/samples.html.

Today it's a plain grid of six identical demo cards. It needs to become a portfolio page —
the page that convinces a business owner "these people ship real software, I should message them."

Do not redesign the rest of the site. This page must look like it belongs to the same site.

============================================================
§1  READ FIRST — DO NOT GUESS THE DESIGN SYSTEM
============================================================

Before writing any code, read these files and extract the real values:

  - samples.html          (current markup, classes, iframe/preview mechanism, header, footer)
  - index.html            (design tokens, nav markup, footer markup, section rhythm, button styles)
  - any shared .css/.js   (find them via the <link>/<script> tags in those two files)
  - samples/vector.html   (one sample page — see how previews are embedded and framed)

From those, write down and then REUSE:
  - every CSS custom property (colors, radii, spacing, shadows, easing)
  - the exact font stacks and any font <link> tags
  - the exact header/nav markup and the exact footer markup — copy them verbatim,
    including the GSTIN line and "talk to an engineer, not a sales team"
  - the button/CTA classes already used for "Start on WhatsApp"
  - how the live previews are currently embedded (iframe vs image) — keep that mechanism

Known constraints from the current site:
  - dark theme, page background around #16131f
  - primary CTA is WhatsApp: +91 92584 94901
  - email: info.softsolutionsai@gmail.com
  - static HTML, no build step, no framework. Keep it that way.
    Everything ships as ONE self-contained samples.html: inline <style>, inline <script>,
    no new dependencies, no CSS framework, no npm.

If a token doesn't exist yet (e.g. no accent color is defined), define it once in :root
and reuse it — don't scatter hex codes through the file.

============================================================
§2  WHAT'S WRONG WITH THE PAGE TODAY (fix all six)
============================================================

1. FLAT HIERARCHY. Six identical cards in a uniform grid. Nothing is the hero.
   The eye has nowhere to land, so nothing feels important.
2. NO PROOF OF REALNESS. No client names, no live URLs, no dates, no stack, no scope.
   It reads as a template gallery, not as evidence that a team shipped things.
3. FEATURES, NOT OUTCOMES. Tags like "role-based logins" describe the build.
   A buyer wants to know what problem it solved.
4. NO FRAMING. The page opens cold with a grid. There's no positioning line,
   no numbers, no reason to trust the work before you look at it.
5. NO DEPTH OR MOTION. Flat cards on a flat background. No texture, no reveal,
   no hover reward — this is the literal source of "bland."
6. NO CLOSE. The only CTA is in the header. After someone scrolls past nine projects
   and is finally impressed, there's nothing to click.

============================================================
§3  CONTENT — the single most important section
============================================================

The page now holds NINE projects in TWO clearly separated groups.

────────────────────────────────────────────────────────────
GROUP A — "Live client work"  (goes FIRST, gets the most space)
────────────────────────────────────────────────────────────
Three real, live, in-production sites. These are the credibility engine.
Give each one a large feature row, not a small card.

── 01 · Uptownie ──────────────────────────────────────────
  URL:        https://uptownie.com/
  Industry:   D2C fashion · womenswear
  Year:       [CONFIRM: year shipped]
  Our role:   [CONFIRM: e.g. "Full site build + catalog architecture" /
              "Frontend rebuild + performance" / "Storefront + integrations"]
  Stack:      [CONFIRM: e.g. Shopify / headless / custom]

  The problem (write ~2 sentences from this):
    An India-made womenswear label running since 2015 with a catalog that changes every
    week — new drop every Wednesday, XS to plus size, price points from ₹499, and the same
    inventory also selling across Myntra, Flipkart and Amazon. A storefront like that has
    to make a big, fast-moving catalog feel browsable instead of overwhelming.

  What we built (3–4 short bullets, drawn from what's actually on the site):
    - Multi-axis catalog navigation — by product type, occasion, trend and price band
    - Deep category taxonomy across dresses, tops, co-ords, shirts, skirts, swimwear,
      jumpsuits and jackets
    - Product review surfacing on listing and detail pages
    - Conversion surface: bundle offers, COD, 7-day returns, app-discount prompts

  Credibility line (use verbatim, it's from their own site):
    "Running since 2015 · 10 lakh+ customers · new drop every Wednesday"

── 02 · DhanBoost ─────────────────────────────────────────
  URL:        https://dhanboost.com/
  Industry:   FinTech · digital lending (operated by NAVIX Finance Pvt Ltd)
  Year:       [CONFIRM: year shipped]
  Our role:   [CONFIRM: e.g. "Product site + loan calculator + application flow"]
  Stack:      [CONFIRM]

  The problem:
    A lending platform has to do two contradictory things on one page — convert a borrower
    in two minutes, and disclose every cost, term and grievance channel a regulated lender
    is required to disclose. Most lending sites pick one and fail the other.

  What we built:
    - Interactive loan calculator — amount × tenure returns interest, APR and total repayment
    - Repayment-date planner that previews exact cost before the borrower commits
    - Fully digital application flow: PAN, Aadhaar and bank details, ~2 minutes, no paperwork
    - Four-step process explainer, FAQ and grievance-redressal surface built for compliance

  Credibility line:
    "₹5,000–₹10,00,000 · 7–40 day tenures · funds in 24–48h after e-sign + KYC"

  (Verified live on the site: amounts ₹5,000–₹10,00,000 · tenures 7–40 days · 1%/day ·
   representative APR 365% · funds land in 24–48h · NAVIX Finance Private Limited,
   CIN U64990HR2026PTC144926. Do not put the APR on the portfolio card — it's a
   regulatory disclosure for borrowers, not a selling point for your work.)

  NOTE: this is the strongest technical proof on the page and it matches the FinTech /
  core-banking positioning on the homepage. It earns the most detail.

── 03 · Swashaa ───────────────────────────────────────────
  URL:        https://www.swashaa.com/
  Industry:   E-commerce · demi-fine jewellery
  Year:       [CONFIRM: year shipped]
  Our role:   [CONFIRM]
  Stack:      [CONFIRM]

  The problem:
    700+ SKUs across five buyer groups — women, men, kids, mangalsutra, handbags — plus
    stacked promotions running at the same time. Merchandising that many overlapping offers
    without confusing the shopper is the actual engineering problem.

  What we built:
    - Collections segmented by gender, occasion and product type
    - Material filtering: 18K gold plated, silver, rose gold
    - Promotion engine surface: bundle pricing, BOGO, prepaid-order discounts
    - Order tracking, returns and exchange flows
    - Content layer: 14+ guides on jewellery care, sizing and trends

  Credibility line:
    "700+ designs · 5 collections · 1–3 day express delivery"

  (Catalog counts observed live: For Her 684 · For Him 279 · For Kid 139 ·
   Mangalsutra 134 · Handbags 52 · Watches 8. Live offers at time of writing:
   "Buy any 5 @ ₹2026", "Buy 1 Get 1 Free", bundles from ₹1,399, extra 10% off prepaid.
   Re-check before shipping — promo copy rotates.)

────────────────────────────────────────────────────────────
GROUP B — "Demo builds" (goes SECOND, smaller cards, clearly labeled)
────────────────────────────────────────────────────────────
The six existing samples. Keep every one, keep every link, keep the live-preview mechanism.
Relabel the section honestly — these are in-house builds that demonstrate range,
not client engagements. Something like:

  "Demo builds — sites we built to show range. Real, working front-ends you can click
   through, not screenshots. Every one of these is a starting point for a real project."

  1. DineVibe Studio  → /samples/dinevibes.html   Restaurant marketing agency site
     data-driven ads · social & influencer · CRM · platform optimization
  2. E-School 365     → /samples/eschool365.html  School ERP web app
     role-based logins · fees & salary · attendance & exams · live dashboards
  3. Redwood School   → /samples/redwood.html     Premium school website
     admissions · curriculum · virtual tours · school news
  4. Solène           → /samples/solene.html      D2C skincare storefront
     shop by concern · routine builder · cart & checkout · journal
  5. Vector           → /samples/vector.html      Developer-platform SaaS marketing site
     feature sections · pricing tiers · customer proof · docs/CLI
  6. Atlas            → /samples/atlas.html       AI workspace SaaS app
     app dashboard · AI assistant · cited sources · drafts replies

Rewrite each one-liner so it names the business problem, not the feature list.
"School ERP web app" becomes something closer to "One login for fees, attendance,
exams and salaries — the admin work a school actually runs on."

============================================================
§4  PAGE STRUCTURE — build it in this order
============================================================

1. HEADER
   Verbatim copy of the existing header. Make it sticky with a translucent blurred
   background once the user scrolls past ~80px.

2. HERO
   - Small kicker: "Selected work"
   - Big editorial headline, 2 lines max. Replace "Sites we design & ship" with something
     that claims the work. Direction: "Nine builds. Three of them are running someone's
     business right now." Match the site's blunt, engineer-first voice — no marketing fluff.
   - One supporting sentence: what these projects have in common (shipped, live, maintained).
   - Stat strip, 3–4 items, generous type: e.g. "9 projects shipped · 6 industries ·
     3 live in production · engineer replies in minutes"
     [CONFIRM every number before shipping. Do not invent one.]
   - Primary CTA (WhatsApp) + secondary ghost CTA ("See the demo builds ↓" anchor link).

3. FILTER BAR  (optional but recommended)
   Client-side chips: All · Live client work · E-commerce · FinTech · Education ·
   SaaS · Hospitality. Pure JS, toggles a data-attribute, animates with opacity+transform.
   If it can't be made to feel instant, skip it — a laggy filter is worse than no filter.

4. SECTION A — LIVE CLIENT WORK
   Section header: "Live client work" + one line: "Real businesses. Real traffic.
   Click through to any of them."
   Then three FEATURE ROWS, alternating image-left / image-right on desktop.
   Each row contains, in this order:
     - large index numeral (01 / 02 / 03) set in a big, low-opacity display size
     - client name as an h3
     - industry · year · role, as a thin meta line
     - the problem (2 sentences)
     - what we built (3–4 bullets with small accent markers)
     - stack chips
     - credibility line, visually distinct — a bordered pill or a left-rule quote
     - two links: "Visit live site ↗" (primary, target="_blank" rel="noopener")
       and, if a case-study page exists, "Read the case study"
     - preview panel: browser-chrome frame (three dots + the real URL in an address bar)
       around a screenshot or live preview

5. SECTION B — DEMO BUILDS
   Section header + the honest framing line from §3.
   Three-column card grid (2-col on tablet, 1-col on mobile) with the six samples.
   Cards keep the existing live-preview mechanism, plus name, rewritten one-liner,
   tags, and "Open demo →".
   These cards should read as clearly secondary to Section A: smaller type,
   less contrast, tighter spacing. That contrast is what makes Section A feel like the hero.

6. HOW WE WORK STRIP
   Four short items answering the unasked question, "what's it like to work with you":
   direct access to the engineer building it · fixed scope before we start ·
   you own the code · post-launch support.
   [CONFIRM these against the homepage's existing "how we work" copy and reuse
   that exact language — do not write new claims.]

7. CLOSING CTA
   Full-width panel with a subtle accent gradient.
   Headline: "Want one of these for your business?"
   Sub: "Tell us what's broken. An engineer replies — not a sales team."
   Buttons: Start on WhatsApp (primary) · Email us (secondary).
   Small line under: typical reply time + the phone number in plain text.

8. FOOTER
   Verbatim copy of the existing footer.

============================================================
§5  VISUAL DIRECTION
============================================================

Keep it dark, make it deep. Right now it's flat dark; it should read as layered dark.

  DEPTH        Three background layers: base #16131f; a very subtle radial accent glow
               behind the hero and behind the closing CTA; a 2–4% opacity noise/grain
               overlay across the page (inline SVG feTurbulence as a data URI —
               no external image). Grain is what kills the "bland flat div" feeling.

  ACCENT       Pick ONE accent color from the existing site and use it with discipline:
               index numerals, bullet markers, link underlines, focus rings, hover borders.
               Never more than one accent per viewport-height.

  TYPE         Real editorial scale. Hero headline clamp(2.5rem, 7vw, 5.5rem),
               tight line-height (0.95–1.05), slight negative tracking.
               Section headers clamp(1.75rem, 4vw, 3rem). Body 16–18px, max 65ch.
               The jump between the hero and body sizes IS the hierarchy — don't hedge it.

  INDEX NUMERALS  01/02/03 at 6–10rem, 6–10% opacity, tabular figures, sitting behind or
               beside the client name. This one detail does more for "portfolio feel"
               than anything else on the page.

  BORDERS      1px hairlines at ~8% white. On hover, the border goes accent and a soft
               accent glow appears. Radius: reuse the site's existing value.

  PREVIEW FRAMES  Wrap every preview in fake browser chrome — a bar with three dots and
               the real URL. It reads instantly as "this is a live site."

  SPACING      Section padding clamp(5rem, 10vw, 9rem). Be generous. Whitespace is
               the difference between "portfolio" and "list of links."

============================================================
§6  MOTION — subtle, cheap, and skippable
============================================================

  - Scroll reveal via IntersectionObserver: opacity 0→1, translateY 24px→0,
    280–420ms, cubic-bezier(0.22, 1, 0.36, 1), staggered ~60ms within a group.
    Reveal once, then unobserve.
  - Feature-row hover: preview scales to 1.02, border lights to accent,
    "Visit live site" arrow shifts 4px right.
  - Card hover: lift translateY(-4px) + border glow.
  - Sticky header: backdrop-filter blur + background fade in after 80px.
  - Filter transitions: opacity + scale, 200ms.
  - Number count-up on the hero stat strip when it enters the viewport (once).

  Hard rules:
  - Wrap ALL of the above in @media (prefers-reduced-motion: reduce) → no transforms,
    no count-up, everything visible immediately.
  - Transform and opacity only. No animating width/height/top/left.
  - No parallax, no scroll-jacking, no cursor followers, no preloader.
  - Content must be fully visible and readable with JavaScript disabled.
    Reveal animations should be a JS-added enhancement, never a JS-gated requirement.

============================================================
§7  RESPONSIVE
============================================================

  Mobile-first. Breakpoints ~640 / ~900 / ~1200.
  - Feature rows: stack to single column below 900px, preview ABOVE the text.
  - Index numeral: shrinks and moves inline with the client name on mobile.
  - Demo grid: 3 → 2 → 1 columns.
  - Filter chips: horizontal scroll with the scrollbar hidden, snap points on.
  - Tap targets ≥44px. Nothing important behind hover-only states.
  - Test at 360px wide. Zero horizontal overflow anywhere.

============================================================
§8  HONESTY RULES — non-negotiable
============================================================

  1. Never present a demo build as client work. Section B stays visibly labeled as
     in-house demos. The whole page is stronger for it: real work shows what you're
     like to work with, demos show what you're capable of.
  2. Do not invent metrics. No "+40% conversion," no fabricated revenue numbers,
     no made-up testimonials, no client logos you don't have permission to use.
     If a number isn't in this brief and isn't verifiable, it doesn't go on the page.
  3. Every stat in the hero strip must be countable from the page itself or supplied
     by the owner. If in doubt, drop the stat.
  4. Describe scope accurately. If the role was a frontend rebuild, say frontend rebuild.
     Buyers verify — they open the live site and search for your name.
  5. All figures quoted for the three client sites came from those sites' own public
     pages. Re-check them at build time; if one has changed, update or remove it.

============================================================
§9  COPY TONE
============================================================

Match the existing site: direct, plain, engineer-first. It already says
"talk to an engineer, not a sales team" and "tell us what's broken" — stay in that register.

  Write:    "One login for fees, attendance, exams and salaries."
  Not:      "A comprehensive, feature-rich educational management solution."

  Write:    "700+ SKUs and four promotions running at once."
  Not:      "Leveraging cutting-edge e-commerce architecture."

Ban: leverage, seamless, robust, cutting-edge, solutions, empower, elevate, unlock,
game-changing, best-in-class. Short sentences. Concrete nouns. Real numbers.

============================================================
§10  TECHNICAL REQUIREMENTS
============================================================

  - One file: samples.html. Inline <style> and <script>. No new dependencies.
  - Keep every existing outbound link and file path working. Do not rename
    or move anything in /samples/.
  - Semantic HTML: <main>, <section>, <article>, real <h1>/<h2>/<h3> order.
  - Accessibility: visible :focus-visible rings, alt text on every image,
    aria-label on icon-only controls, contrast ≥ 4.5:1 for body text
    (check the low-opacity meta lines specifically — that's where dark themes fail).
  - Update <title> and <meta name="description"> to reflect a portfolio page,
    not a samples page. Keep the existing OG/Twitter card tags and theme-color.
  - Add Schema.org JSON-LD: an ItemList of CreativeWork entries for the three
    live client projects, each with name and url.
  - Performance: loading="lazy" on all previews below the fold. If the six demo
    iframes are heavy, swap them for a poster image that swaps to the iframe on
    click or on first intersection. Target LCP under 2.5s.
  - Preserve the existing header nav links exactly so the page stays consistent
    with the rest of the site.

============================================================
§11  BEFORE YOU START
============================================================

  1. Read the files in §1 and tell me the design tokens you found — colors, fonts,
     radii, spacing scale — before writing any code.
  2. Tell me which accent color you're going to use and why.
  3. Show me the hero headline + stat strip as text only, for approval.
  4. Then build the full page.
  5. When done, list: every link on the page and where it goes; every number you
     put on the page and where it came from; anything you had to guess.

Do not skip step 5.