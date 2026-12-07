# Revamp study: Civion → SoftSolutionsAI

Reference: https://civion-staging-five.vercel.app/civion (studied 2026-11-29, desktop 1220px wide).
Compared against our `index.html` served locally (www.softsolutionsai.com was not reachable during the study).

---

## 1. What Civion is built with

| Layer | Civion uses | Evidence |
|---|---|---|
| Framework | Next.js (App Router, Turbopack build) | `_next/static/chunks`, `__next_f` |
| Styling | Tailwind CSS | utility classes (`shell pb-24 pt-8 md:pb-32`) |
| Fonts | Geist + Geist Mono via `next/font` | body classes `geist_…variable`, `geist_mono_…variable` |
| Smooth scroll | **Lenis** | `<html class="lenis">` |
| Animation | **Motion** (`motion/react`, AnimatePresence) for UI state + **GSAP ScrollTrigger** for pinned scroll scenes; no three.js | 270 KB chunk with `AnimatePresence`; 131 KB chunk with `registerPlugin` + `ScrollTrigger` + Lenis (re-checked 2026-12-01; the first pass missed GSAP) |
| Scroll "videos" | **Canvas image sequences**, not video | 2 × `<canvas 2250×960>`, ~200 WebP frames in `/1600/0001.webp…` |
| Hero media | 5 × 5-second AV1 clips + AVIF posters, not autoplay | `field-operations.av1.mp4` … `internal-operations.av1.mp4` |
| Weight | JS ≈ 310 KB, CSS ≈ 204 KB, fonts 110 KB; images stream in as you scroll (~16 MB WebP over the full page) | resource timing |

**Frame loading trick:** frames are fetched every 6th first (`0001, 0007, 0013…`), so the scrub works
coarsely right away and gets filled in afterwards. That's why it never stalls.

---

## 1b. Where the UI components come from (DOM + bundle audit, 2026-12-01)

The marketing page is **not assembled from shadcn primitives**: zero `data-slot` attributes and zero Radix
nodes on `/civion`. It is hand-built Tailwind on top of a **shadcn-style token layer** (semantic
`--color-background/card/popover/primary/secondary/muted/accent/destructive/border/input/ring`), which is
what `shadcn init` writes. shadcn components (and `sonner` toasts, which are in the bundle) live in the
product app behind `/auth/login`.

| Piece | Source | Evidence |
|---|---|---|
| Icons | **Lucide** (shadcn default) | 86 `lucide-*` SVGs (check, camera, map-pin, receipt, shield-alert…) |
| Animated border on cards | **Magic UI `BorderBeam`** | `border-beam` class + `beam-spin 6s` keyframes |
| Hover tiles in bento | Spotlight card (Magic UI / React Bits / 21st.dev pattern) | 8 × `spotlight` elements, one per module tile |
| Hub connector lines | Animated beam (Magic UI `AnimatedBeam` pattern) | `dash 2.4s` keyframes, SVG paths between phone, logo and laptop |
| Quote word reveal | Scroll word reveal (React Bits `ScrollReveal` pattern) | 39 × `data-word` spans |
| Stats | Count-up | 3 × `data-count` |
| Hero typewriter | Custom typewriter | `caret 1s steps(1)` keyframes |
| Parallax / tilt / lens | Custom | `data-speed` ×3, `data-tilt`, `data-zoom` (magnifier), `data-clip` |
| Pinned scenes (build, day, layers) | **GSAP ScrollTrigger** + canvas image sequence | `drawImage` + ScrollTrigger in the bundle |
| Product mocks (dashboard, phones, receipts, gantt) | **Hand-coded HTML/Tailwind**, not screenshots | own `--color-ui-*` palette + Plus Jakarta font, separate from the marketing palette |
| 3D renders (portacabin, plant, drone photo) | Rendered/AI images (AVIF/WebP) | static image assets |

**Takeaway for us:** the shadcn CLI is just the *installer*. Magic UI, React Bits and 21st.dev all publish
shadcn-registry components (`npx shadcn add @magicui/border-beam`, `npx shadcn add https://21st.dev/r/...`),
so one CLI covers every source. The premium look comes from hand-coded product mocks and rendered images,
not from the component libraries.

## 2. Design system

**Tokens (Tailwind v4 `@theme`, read from the live CSS):**

| Token | Value | Use |
|---|---|---|
| `ink` | `#0b0f14` | headings, black pills |
| `graphite` | `#59626e` | body text |
| `mute` | `#8a929c` | 2nd line of two-tone headlines |
| `paper` / `stone` / `stone-2` | `#fff` / `#f3f3f0` / `#ebebe7` | page, bento tiles, inset panels |
| `hair` | `#0b0f141a` (ink @ 10%) | all borders |
| `navy` | `#0a1a30` | dark sections (build, security) |
| `primary` / `civ` | `#155db2` / `#205fc6` | the one brand blue |
| `signal` | `#f27904` | "active step" only |
| `g0…g7` | neutral grey ramp | shadcn semantic tokens point here |
| `ui-*` | `ui-ink #101828`, `ui-line #e3e7ee`, `ui-ok/bad/warn` (+bg/line) | **product-mock palette only** |
| Fonts | `l-sans` Geist · `l-mono` Geist Mono · `l-serif` Instrument Serif (quote) · `ui` Plus Jakarta (mocks) | |
| Easing | `ease-out-expo: cubic-bezier(.16,1,.3,1)` | every entrance |
| Layout | `.shell` max-width 1440, 48px gutters; H1 70/1.02 −0.034em wt 560; H2 56; body 17/1.6, max 640 | |
| Radius | tiles 24px, panels 14px, pills full | |

- **Theme:** light. Warm off-white page, white and beige cards, deep navy (`~#0B1B33`) for the two dark
  "blueprint" sections, one blue brand accent, orange only for the "active step" marker.
- **Ink:** headings `rgb(11,15,20)`; body `rgb(89,98,110)`, 17px.
- **Headlines:** Geist 560 weight, H1 70px / H2 56px, letter-spacing −0.034em, line-height 1.02.
  **Two-tone pattern everywhere:** line 1 black, line 2 grey ("Everything a site produces. / *One record.*").
- **Eyebrows / meta:** Geist Mono, tiny, uppercase, wide tracking ("HOW IT WORKS", "SVC-01", "STAGE 4 OF 9").
- **Shapes:** ~24px card radius, fully round pills, soft low shadows, no glows, no gradients on text.
- **Header:** fixed and minimal. Logo + mono "BY KPS" tag, 5 centred links, ghost "Sign in" pill and black "Book a walkthrough" pill.
- **Footer:** `position:fixed` *behind* the page (curtain reveal), 4 link columns, giant wordmark with a
  photo clipped into the letters (`background-clip:text`).

---

## 3. Section by section (12 sections, ~20,000px of scroll)

| # | Section | What's on screen | Mechanic |
|---|---|---|---|
| 0 | **Hero** `#top` | Two-line H1, subline, a **prompt card** ("WHAT DO YOU NEED ON SITE TODAY?"), typewriter text that cycles 5 prompts, dot pager, "See it in 60 seconds", black "Show me →" | Each prompt maps to one of 5 short clips in a wide media strip below. Clips play on demand, they don't autoplay |
| 1 | **Stats strip** | 4 big numbers (1,240 / 2,860 / 18,400 / 96,300) with mono labels and a "SAMPLE FIGURES" disclaimer | Count-up on enter |
| 2 | **How it works** `#how` | Two-tone H2; 5-tab rail (01 Capture → 05 Report) with a progress bar under the active tab; large framed product mock (desktop dashboard + phone overlay); caption pill | Auto-advancing tabs, and the mock swaps per step |
| 3 | **Modules bento** `#modules` | 8 cards ("SVC-01…08"), each a *live mini-UI*: isometric render, magnifier lens, route chart with tooltip, receipt, ring gauge, gantt bars, blueprint with lens, fanned PDFs | Hover interactions ("Move over any tile to try it") |
| 4 | **Watch a plant get built** `#build` | Pinned ~5 screens. "DAY 000 / 412" counter, "Stage 4 of 9 · Foundations" title, stacked notification cards top-right (Filed / Signed chips), blue "Project record" counter card bottom-left, 9-stage rail along the bottom | Canvas image sequence scrubbed by scroll: blueprint wireframe → finished render |
| 5 | **A day on site** `#day` | Huge mono clock (06:30 → 13:16 → 16:00) on the left, a 6-event vertical timeline with an orange active bar, and a phone mock on the right whose screen changes per event | Pinned scroll steps |
| 6 | **Why we built it** | Corner crop-marks, serif italic quote + large sans paragraph | Word-by-word grey → black reveal tied to scroll |
| 7 | **One record** | Phone ↔ logo hub ↔ laptop, with animated connector lines and chips ("Email to the approver", "Signed PDF report") | Animated beams |
| 8 | **Every layer, accounted for** | Finished building lifts apart floor by floor, with leader-line labels (Roof → Reports, Mezzanine → JHAs …), then folds back | Second canvas image sequence |
| 9 | **Made by people who've stood on these sites** | H2 + "20+ years" stat, full-bleed rounded drone photo | Scale-in on scroll |
| 10 | **Security** `#security` | Dark navy, wireframe building behind, 5 rows of icon + claim + detail | Static |
| 11 | **CTA** `#cta` | Rounded photo card with dark overlay, "Put your next site on the record." | Fixed footer revealed underneath |

**Why it feels premium:** one story ("everything ends up on the record") carried through every section;
the product is shown as real high-fidelity UI instead of icons; there's a lot of whitespace and one accent;
and every scroll effect is driven by scroll position on top of Lenis inertia.

---

## 4. Why our current site feels laggy (measured, not guessed)

I ran the same scripted scroll (top → bottom in 8 s, rAF frame timing) on both pages:

| | Civion (live) | Ours (localhost) |
|---|---|---|
| Avg fps | 33 | 116 |
| p95 frame | 55 ms | 16.7 ms |
| Long tasks | 0 | 0 |

So our lag **isn't main-thread jank.** Ours scores better on raw frames, though it ran on localhost
while Civion was streaming frames over the network. The lag you feel comes from three things:

1. **No smooth-scroll layer.** The native wheel scrolls in steps, and every scroll-linked effect inherits that.
   Civion wraps the page in Lenis, so position changes are interpolated.
2. **The hero scrubs an MP4 through `video.currentTime`** (`index.html:2152`, `project/assets/hero-scrub-lg.mp4`, 2.4 MB).
   Browsers seek to the nearest keyframe and decode forward, so the scrub moves in visible steps.
   Civion draws pre-rendered WebP frames onto a canvas instead, which is effectively instant per frame.
3. **Time-based transitions fighting scroll-based motion.** The deck cards use 560 ms spring transitions plus
   `filter: blur()`, and several layers use `backdrop-filter`. The cards keep easing after you stop or reverse.
   Civion maps transforms directly to scroll progress.
   `three.min.js` is also still loaded on the homepage.

Colour grading: we use a dark plum (`#16131f`) with amber + purple + multiple glows/halos. Civion's calm comes from
**one** accent, neutral greys, and no glows.

---

## 5. Recommended stack (what "shadcn + React Bits" actually means here)

shadcn/ui and React Bits are React component libraries, so this is a **rebuild**, not a restyle of `index.html`:

- **Next.js (App Router) + Tailwind v4** on Vercel (already our host). Static pages, no server needed.
- **shadcn/ui:** Button, Tabs (how-it-works rail), Card, Accordion (FAQ), Sheet (mobile nav), Badge, Tooltip.
- **React Bits** (copy-in components): CountUp (stats), TextType (hero prompt typewriter), ScrollReveal
  (quote word reveal), SplitText/BlurText (headline entrances), SpotlightCard (bento hover).
- **Lenis** (`lenis/react`): smooth scroll, the single biggest "feel" upgrade.
- **motion** (`motion/react`): `useScroll` / `useTransform` for pinned sections, and animated beams for the hub diagram.
- **Image-sequence scrubber:** our own ~60-line canvas component, no library. Two WebP sizes, coarse-first loading like Civion.
- Fonts via `next/font`. We can keep Space Grotesk + Space Mono (the same sans + mono pairing idea) or switch to Geist.

---

## 6. Civion section → SoftSolutionsAI equivalent

| Civion | Ours |
|---|---|
| Hero prompt card | "WHAT DO YOU NEED BUILT?" cycling "A fee tracker for my school" / "Table booking for my restaurant" / "WhatsApp order bot" / "Fraud alerts on our transactions" → each switches a 5 s clip of the matching demo (we already have School ERP, Restaurant POS, E-commerce, FinTech, AI layer). CTA: **Start on WhatsApp** |
| Stats strip | **Real** numbers only (projects shipped, live demos, years, avg reply time). No invented figures |
| How it works tabs | Discover → Design → Build → Launch → Support, with a product mock swapping per step |
| Modules bento | Services grid: Custom ERP, FinTech, School, POS, E-commerce, AI integration, chatbots, automation. Each tile a mini live UI (we already have floor plan, inbox triage, revenue chart in sec-02/sec-03) |
| Watch a plant get built | **"Watch a product get built"**: scroll scrubs wireframe → UI → live dashboard; "WEEK 0 / 8" counter, commit/deploy notification cards, "Project record" counter (features, tests, deploys) |
| A day on site | **"A day with your AI layer"**: 09:00 → 18:00 clock, timeline (inbox triaged, invoices reconciled, chatbot answers, report sent), phone/laptop mock per step |
| Quote | Founder promise with word reveal: "talk to an engineer, not a sales team" |
| One record hub | Your tools (Tally, WhatsApp, Gmail, sheets) ↔ SoftSolutionsAI layer ↔ outcomes, with animated beams |
| Every layer exploded | Exploded product stack: UI / API / AI / data / hosting, each labelled with what we own for you |
| People / 20+ years | Real team or work photo + real stat |
| Security | You own the code, data stays in your cloud, role-based access, tested on staging first |
| CTA + curtain footer | WhatsApp CTA card + fixed footer with the giant "SoftSolutionsAI" wordmark |

---

## 7. Things that must survive the migration

- **Sample subdomain routing + CSP.** `vercel.json` uses legacy `routes` so per-host `/` beats the filesystem and
  `'unsafe-eval'` is scoped to vector/solene/atlas only. In Next.js, recreate this with `rewrites().beforeFiles` using
  `has: [{ type: 'host' }]`, plus `headers()` per path/host. The sample HTML files move into `public/` untouched.
- **SEO.** Keep the same URLs. Move canonical/OG/JSON-LD into the Metadata API, and `gen_sitemap.py` into `app/sitemap.ts`.
  The `apply_*.py` pipeline retires.
- **Assets are the real cost.** Civion's look depends on ~200 rendered frames, isometric renders and polished UI mocks.
  We can make ours from our real demos (screen-record → export WebP frames) instead of 3D renders.

---

## 7b. Multi-card patterns from the reference libraries (studied 2026-12-01)

Studied Magic UI, React Bits, Aceternity UI, 21st.dev and Refero Styles at desktop and phone width.
The elegant ones share one card system, let the visual carry the card, and **change shape on a phone**
instead of stacking every card (React Bits' MagicBento just stacks, and that's the weak version).

| Pattern | Source | Desktop | Phone | Our use |
|---|---|---|---|---|
| Visual-first bento | Magic UI BentoGrid, React Bits MagicBento | fixed row height, ≤2 tile sizes, 2×2 hero tile; live UI on top fading into the tile (mask), text bottom-left, hover lifts text + reveals link | hero tile + peek carousel for the rest | Services |
| Peek carousel | Aceternity Apple Cards Carousel | portrait 4:5 cards, arrows | next card peeks ~15%, scroll-snap, dots | hero clips, services (phone) |
| Card-less features | Aceternity "Three column features with image" | visual panel *is* the card, text below on page bg, no border | stacked, short | samples "working with us" |
| Divided grid | 21st.dev features ("Power. Speed. Control.") | hairlines between cells, no boxes/shadows | 2-col / 1-col | proof strip, ownership claims |
| Tabs → accordion + one visual | Aceternity "Features with accordion and image" | list/tabs beside one big visual | visual moves into the open item | how we work |
| Scroll stack | React Bits ScrollStack | — | cards pin and stack; one behind scales ~95% + dims | samples (phone) |

Rejected: focus-blur cards, 3D card swap, tilt, 3D marquee (demo candy; noisy next to real UI, costly on phones).

**Card rules** (also matches Refero's Brex DESIGN.md): one radius per family (tiles 24 / panels 14 / pills full);
depth from paper-vs-stone + 1px hairline, not shadows; tiles in a row end together; one hover effect per grid,
links always visible on touch; never more than 3 tall cards stacked on a phone; 24–32px card padding, 16px gaps,
96–160px between sections.

**Refero Styles** (styles.refero.design) publishes each site's style as a `DESIGN.md` (tokens, components, do/don't).
Stitch can create a design system from a `DESIGN.md`, so we write ours in that format and feed it to Stitch
before generating hi-fi screens. **Ours: [`docs/DESIGN.md`](docs/DESIGN.md)**, loaded into the Stitch project
"SoftSolutionsAI Revamp" (project `507431856965076988`, design system asset `22f81669f8844d9b9a64ef3bc1f41615`).

## 8. Decisions needed before building

1. **Theme:** go light like Civion (with dark sections for contrast), or keep dark and only fix the grading?
2. **Fonts:** keep Space Grotesk/Mono (brand continuity) or switch to Geist?
3. **Frame assets:** who produces the scroll sequences: screen recordings of our demos, or AI-generated renders?

## 9. Suggested phases

1. Scaffold Next + Tailwind + shadcn + Lenis + motion on a branch; tokens, header, curtain footer; Vercel preview only.
2. Hero, stats, how-it-works, bento.
3. Scroll-scrub sections (build, day, layers), once assets exist.
4. Quote, hub, proof, security, CTA.
5. Port sample routing, CSP and SEO; verify with curl and real Chrome; cut over the domain.
