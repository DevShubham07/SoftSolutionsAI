# Restaurant / Hospitality: Animated Website Inspiration (4 picks)

Selected four (all award-listed on Awwwards, all fetched and loading on 2026-12-14):

| # | Site | Type | Studio | Award evidence |
|---|---|---|---|---|
| 1 | [Delta Cafés](https://deltacafes.com/en) | Café / coffee brand (Portugal) | Bürocratik | Awwwards SOTD + Developer Award, 13 Nov 2026 |
| 2 | [Tòpas](https://bar-topas.ch/) | Tapas bar (Vicques, Switzerland) | e-Medias Group (identity by Piqo) | Awwwards Honorable Mention, 27 Oct 2026 |
| 3 | [Hungry Tiger](https://www.eathungrytiger.com/) | Packaged food brand (Indian sauce, DTC) | Artemii Lebedev (freelance) | Awwwards SOTD 9 Aug 2025 + Developer Award |
| 4 | [Crav Burgers](https://www.cravburgers.shop/) | Fast-casual burger brand (likely concept) | Anyflow | Awwwards SOTD 13 Jun 2026 + Developer Award |

## Which restaurant/food sites have won or been featured recently (2023–2026)?

### Takeaway
Awwwards has few recent SOTDs for restaurants as such. Most food winners from 2025–2026 are café chains, food brands and concept ordering sites, and many "Hotel / Restaurant" SOTDs are really hotels or apartments. The four picks are the strongest verifiable food and hospitality winners. There is no fine-dining pick because I found no recent fine-dining SOTD.

### Cited Findings
- Delta Cafés (Bürocratik) won SOTD and the Developer Award on 13 Nov 2026. SOTD score 7.33 (Design 7.4, Creativity 7.4). Dev score 7.79, with Animations at 8.20, the highest sub-score. — [Awwwards: Delta Cafés](https://www.awwwards.com/sites/delta-cafes)
- Other late-2026 food Honorable Mentions: Dialed Coffee Company (OFF+BRAND.), Moonshiners x Brocksbushes (Layers Studio), The Rechabite (The Start), MyFRIDA (clou.agency). — [Awwwards Food & Drink listing](https://www.awwwards.com/websites/food-drink/)
- Tòpas got an Honorable Mention on 27 Oct 2026. Tags: 3D, Animation, Scrolling, GSAP, Three.js. Juror overall scores range from 7.20 to 8.30. — [Awwwards: Tòpas](https://www.awwwards.com/sites/topas)
- Hungry Tiger got SOTD on 9 Aug 2025 (7.24) and the Dev Award (7.3; Animations/Transitions 7.60). Tags: Scrolling, Fullscreen, 3D, Typography. — [Awwwards: Hungry Tiger](https://www.awwwards.com/sites/hungry-tiger)
- Crav Burgers got SOTD on 13 Jun 2026 (7.25) and the Dev Award (7.15). Tags: Next.js, SVG, GSAP. Awwwards calls it "a playful burger ordering concept". — [Awwwards: Crav Burgers](https://www.awwwards.com/sites/crav-burgers)
- Several "Hotel / Restaurant" SOTDs are not restaurants:
  - Casa Momo (SOTD 2 Dec 2026) is designer apartments. — [Awwwards: Casa Momo](https://www.awwwards.com/sites/casa-momo)
  - Units (SOTD 2 Jul 2026) is student housing. — [Awwwards: Units](https://www.awwwards.com/sites/units)
  - White Desert and Tengile are lodging. — [Awwwards Hotel/Restaurant listing](https://www.awwwards.com/websites/hotel-restaurant/)
- The restaurant SOTDs I found are old (Quay 2014, by Pollen; Dishoom 2015, by Clubhouse Studio), so I excluded them. — [Awwwards: Quay](https://www.awwwards.com/sites/quay-restaurant); [Awwwards: Dishoom](https://www.awwwards.com/sites/dishoom)
- Other restaurant features below SOTD level:
  - Azure (HM, 21 Nov 2025; GSAP + Three.js) and Restaurant | Laguna Al-Sha'ab (HM, 18 Oct 2025). — [Awwwards: Azure](https://www.awwwards.com/sites/azure)
  - Restaurant GEM. (Nominee, 2025; WordPress, "subtle motion"). — [Awwwards: Restaurant GEM.](https://www.awwwards.com/sites/restaurant-gem)

### Inferences
- The variety is café/coffee chain, bar, packaged-food brand and fast-casual QSR. These map well onto the kinds of customers a restaurant-software product serves.
- If a fine-dining example is required, the best-supported fallback is Restaurant GEM. (Nominee only, subtle motion). It is much weaker on animation than the four picks.

### Gaps
- I found no CSS Design Awards, FWA or Godly evidence for any of the four. Searches returned only Awwwards and aggregator results.
- I found no Awwwards SOTD from 2023–2026 for a fine-dining restaurant.
- Crav Burgers may be a concept or spec brand, not a trading restaurant. The site has no addresses or opening hours, and its "Locations" link goes back to the homepage ([cravburgers.shop](https://www.cravburgers.shop/)). Swap it out if the picks must be real, operating businesses.

## Per-site breakdown: URL, studio, evidence, signature animations, likely tech

### Takeaway
All four lean on scroll-driven storytelling, a branded preloader, kinetic or split-text headings, and in two cases a 3D hero object (a pincho or a jar) that reacts to scroll. Where tags exist, GSAP is the shared tool. Three.js appears on Tòpas, and Vue.js with Blender-made assets on Delta.

### Cited Findings

**1. Delta Cafés: https://deltacafes.com/en (Bürocratik)**
- Stack tags: Vue.js, Sanity, Blender. Categories: Storytelling, Music & Sound, Photo & Video. — [Awwwards](https://www.awwwards.com/sites/delta-cafes)
- Highlighted elements: — [Awwwards](https://www.awwwards.com/sites/delta-cafes)
  - scroll-driven history intro and "Coffee Cycle" chapters
  - animated About section
  - zooming header video
  - animated Barista Academy header
  - animated sustainability illustration
  - interactive coffee quiz with video
- Live page structure: [Delta Cafés](https://deltacafes.com/en)
  - "Delta, coffee with heart" hero with numbered slides 01–03
  - "Since 1961" timeline
  - four-step "journey of coffee" (Origins → Roast → Blend → Tasting)
  - "SOM:OFF" sound toggle
  - repeated card sets that suggest loops or marquees
- Hosting: image URLs go through `/_vercel/image` and assets come from the Sanity CDN, which points to Vercel hosting and a headless CMS. — [Delta Cafés](https://deltacafes.com/en)

**2. Tòpas: https://bar-topas.ch/ (e-Medias Group, identity by Piqo)**
- As the user scrolls, a 3D pincho builds itself with floating ingredients, set against bold typography. — [Awwwards](https://www.awwwards.com/sites/topas)
- The preloader is a set of colour stripes that opens like a curtain. — [Awwwards](https://www.awwwards.com/sites/topas)
- Tagged GSAP and Three.js. — [Awwwards](https://www.awwwards.com/sites/topas)
- Live page content: [bar-topas.ch](https://bar-topas.ch/)
  - an intro line sequence ("On allume la plancha… ¡Listo! ¡Vamos!"), likely the loading copy
  - a JS countdown
  - a five-step "Un pincho, c'est simple" sequence
  - a sixteen-dish name list
  - hours and address (Rte Principale 28, 2824 Vicques), which suggests a real, operating bar

**3. Hungry Tiger: https://www.eathungrytiger.com/ (Artemii Lebedev)**
- Highlighted elements: — [Awwwards](https://www.awwwards.com/sites/hungry-tiger)
  - Home (scroll + interaction)
  - Recipes (interaction)
  - About (interaction)
  - a Game with sound
  - animated Cart and Ingredients/Nutrition modals
- Tags: Fullscreen, Scrolling, 3D, Typography. Palette #F7AC32 / #823513. — [Awwwards](https://www.awwwards.com/sites/hungry-tiger)
- Live page: [eathungrytiger.com](https://www.eathungrytiger.com/)
  - sections: "A New Angle of Flavor", "Unwrap the Adventure", "why the jar matters", "unlock the magic inside the jar"
  - three numbered "tradition & creation" steps
  - slide-out menu and cart drawer
  - `/game` route
  - assets on `cdn.prod.website-files.com`, which suggests Webflow

**4. Crav Burgers: https://www.cravburgers.shop/ (Anyflow)**
- Highlighted elements: loader animation, page transitions, footer animation, animated 404. Tags: Next.js, SVG, GSAP. — [Awwwards](https://www.awwwards.com/sites/crav-burgers)
- Live page: [cravburgers.shop](https://www.cravburgers.shop/)
  - a loader that reads "PREPARING ARTISAN KITCHEN..."
  - duplicated heading text, which usually means split-line reveal masks
  - an ingredient stack (tomato, cheese, patty, lettuce)
  - a five-city takeaway card set
  - "Path" step graphics with a plane icon, which suggests a scroll-linked path
  - `/_next/image` URLs, which confirm Next.js

### Inferences
- Delta's Blender tag and "zooming header video" suggest the 3D look is pre-rendered (video or image sequences), not real-time WebGL. That route is cheaper and lighter than Three.js.
- Tòpas is the closest match to lusion.co: real-time Three.js plus a GSAP ScrollTrigger timeline driving how the model assembles.
- Lenis smooth scroll is likely on Tòpas and Crav, since GSAP-led award sites usually pair with it. This is unconfirmed: none of the pages list it.

### Gaps
- Fetching pages returns text only, so I could not confirm the actual JS libraries (GSAP, Lenis) by reading scripts. Any library not named in the Awwwards tags is an inference.
- Bürocratik's own case study for Delta was not retrieved.

## What 2–3 animation ideas from each could be adapted to a projects/portfolio card or section?

### Takeaway
The most transferable patterns are:
- numbered, scroll-pinned "chapter" steps
- a branded preloader that opens with a curtain or stripes
- an object that assembles itself or explodes into layers as you scroll
- split-line kinetic headings
- hover-revealed detail drawers

All of these work with GSAP ScrollTrigger plus CSS clip-path or masks. WebGL is only needed for the 3D-object idea.

### Cited Findings (source patterns)
- Delta: scroll-driven chapters, a numbered 01–03 hero, a zooming header video, a sound toggle. — [Awwwards](https://www.awwwards.com/sites/delta-cafes); [deltacafes.com](https://deltacafes.com/en)
- Tòpas: a scroll-assembled 3D object with floating parts, a colour-stripe curtain preloader, a five-step numbered explainer. — [Awwwards](https://www.awwwards.com/sites/topas); [bar-topas.ch](https://bar-topas.ch/)
- Hungry Tiger: an interactive fullscreen scroll hero, hover/interaction-driven detail modals, a hidden mini-game. — [Awwwards](https://www.awwwards.com/sites/hungry-tiger)
- Crav: a loader with personality copy, page transitions, split-text reveals, an ingredient stack, an animated footer. — [Awwwards](https://www.awwwards.com/sites/crav-burgers); [cravburgers.shop](https://www.cravburgers.shop/)

### Inferences (adaptation ideas for a projects section)

**Delta Cafés**
1. **Pinned "journey" rail.** Pin the projects section and step through numbered chapters (01 Discover → 02 Build → 03 Launch), cross-fading each card as you scroll. Use GSAP ScrollTrigger `pin` + `scrub`.
2. **Zoom-to-fill card hover.** On hover, the card's media scales from inset to full-bleed (`clip-path: inset()` animated to 0) while the caption slides up.

**Tòpas**
1. **Exploded-layers card.** Each project card stacks its UI screenshots as layers that fan apart in z/y as the card enters the viewport, then settle back. Use CSS 3D transforms with a ScrollTrigger scrub; no WebGL needed.
2. **Stripe-curtain section intro.** Brand-coloured vertical stripes wipe away with staggered `scaleY` to reveal the project grid. It works as a section-level preloader.
3. **Numbered step counter.** A large 01–05 index that ticks as each project crosses the viewport centre.

**Hungry Tiger**
1. **Detail drawer on click/hover.** Like the ingredients/nutrition modal: a slide-in panel listing the stack, metrics and role for each project, so cards stay minimal.
2. **Easter-egg interaction.** A small playful hover state, such as a card tilting toward the cursor with a sticker or badge that wobbles. This echoes the hidden game without the cost of building one.

**Crav Burgers**
1. **Split-line headline reveal.** Section titles rise line by line from overflow-hidden masks (SplitText-style).
2. **Ingredient-stack build.** The project tech-stack icons drop in one by one and stack like burger layers as the card enters view.
3. **Personality loader copy.** A short themed status line ("Preparing projects…") during a route or section transition.

### Gaps
- I did not measure performance or accessibility for these patterns on the source sites. Accessibility sub-scores on Awwwards were modest (Crav 6.80, Hungry Tiger 7.20, Delta 7.60), so wrap these patterns in `prefers-reduced-motion` handling.
