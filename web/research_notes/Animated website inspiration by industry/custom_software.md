# Custom software: 4 software/SaaS/fintech/AI websites with outstanding motion design

Research date: 2026-12-14. The selection is weighted toward Awwwards Site of the Day (SOTD) and Developer Award winners from 2026, plus Stripe, an established motion benchmark that has primary-source engineering write-ups. Each site maps to one of the agency's client types: lending/fintech (Moto Finance, Stripe), developer platform (Cerebrium) and AI workspace (Heron AI).

## Which sites qualify (awards/features, 2023–2026) and are live?

### Takeaway
The four picks are **Moto Finance** (fintech, SOTD Sep 24 2026), **Cerebrium** (AI/developer infrastructure, SOTD Sep 10 2026, Animations score 8.2), **Heron AI** (AI design agent, SOTD Oct 12 2026, highest SOTD score of the set at 7.7) and **Stripe** (fintech, reference-grade motion documented in Stripe's own engineering blogs). I checked Linear, Raycast and Vercel but found no award listing for any of them. Weavy (SOTD 2025) now redirects to Figma Weave, so I dropped it.

### Cited Findings
**Pick 1: Moto Finance (fintech / premium card)**
- URL https://www.moto-card.com/. SOTD on Sep 24 2026 with a score of 7.3/10; Dev Award 7.2, Animations/Transitions 7.40. Built by Properly Studio with nataliaparandyk, Damian Denis and Michał Laskus. Awwwards tags: Parallax, Scrolling, Single page, 3D, GSAP, Three.js, Webflow — [Awwwards: Moto Finance](https://www.awwwards.com/sites/moto-finance)
- Live: HTTP 200, redirects to www.moto-card.com (curl check, 2026-12-14). The page renders the hero "BUILT FOR MODERN WEALTH", then "Infrastructure for how you move" with notification chips (Hotel Booked, Jet Booked), a multi-currency amount row ("0 FX fee"), a 24/7 concierge block, a 5-category benefits grid, FAQ and an early-access pop-up. Assets are served from cdn.prod.website-files.com, which points to Webflow — [moto-card.com](https://www.moto-card.com/)
- My source scan of the homepage found GSAP ScrollTrigger (ScrollTrigger.create used 5 times, plus refresh and sort calls) and Lenis smooth scroll — [moto-card.com](https://www.moto-card.com/)
- Awwwards highlighted elements: "Built for modern wealth" (hero, 2 videos), "Infrastructure for how you move" (transition, 2 videos), "Features" (content) — [Awwwards: Moto Finance](https://www.awwwards.com/sites/moto-finance)

**Pick 2: Cerebrium (serverless GPU / AI infrastructure; developer platform)**
- URL https://cerebrium.ai/. SOTD on Sep 10 2026 with a score of 7.39; Developer Award 7.5, with **Animations/Transitions 8.20** and Responsive 8.20. Credits: Louis Paquet, KOKI-KIKO, Domaine Public, Deven Caron, Pier-Luc Cossette, Célia Lopez, Kim Levan, Mathis Biabiany. Tags: GSAP, Three.js, Cinema 4D, 3D, Microinteractions, Data Visualization, Storytelling — [Awwwards: Cerebrium](https://www.awwwards.com/sites/cerebrium)
- Awwwards highlighted elements:
  - an intro animation with an interactive WebGL scene
  - an interactive WebGL globe with a scroll-based "force field" effect
  - Lottie-based feature animations
  - a transparent pricing calculator
  - a WebGL 3D scene with a parallax mask on the About page

  Source: [Awwwards: Cerebrium](https://www.awwwards.com/sites/cerebrium)
- Live: HTTP 200 (2026-12-14). My source scan found an Astro build with Lenis smooth scroll, a Lottie container, and components named AnimatedChart, BackgroundCanvas, CarouselTile, FeatureCardRangeCha[rt], FeatureCardTerminal and FeatureCardWorldMap — [cerebrium.ai](https://cerebrium.ai/)

**Pick 3: Heron AI (AI agent inside design tools; AI workspace)**
- URL https://heronaiapp.com/. SOTD on Oct 12 2026 with a score of 7.7/10 (Design 7.75, Creativity 7.85); Dev Award 7.01, Animations/Transitions 7.60. Built by Bearplus and Kenny Ho. Tags: Animation, Scrolling, Storytelling, Interaction Design, GSAP, Webflow, Canvas API. The product is an AI agent that watches a design as the user works, suggests fixes and applies them once approved — [Awwwards: Heron AI](https://www.awwwards.com/sites/heron-ai)
- Awwwards highlighted elements: Preloader, Hero Interaction, Story-telling, Featured Products (video), About Us (video), 404 page (video) — [Awwwards: Heron AI](https://www.awwwards.com/sites/heron-ai)
- Live-check caveat: the domain responds, but it serves a Cloudflare "Just a moment..." bot challenge (HTTP 403) to curl, WebFetch and an automated browser. I could not view the content directly. A normal browser will most likely pass the challenge. — [heronaiapp.com](https://heronaiapp.com/)

**Pick 4: Stripe (payments / financial infrastructure)**
- URL https://stripe.com/. Live and fetched on 2026-12-14 (©2026). Hero: "Financial infrastructure to grow your revenue". Sections: a rotating customer-logo carousel; product mockups (pricing card with a usage meter, payment form, fraud "payment analysis" panel); a metrics band (135+ currencies, US$1.9tn 2025 volume, 99.999% uptime); and "wave" background image assets — [stripe.com](https://stripe.com/)
- Globe (Nick Jones, Sep 1 2020):
  - Built with Three.js/WebGL and GLSL shaders, in three layers: a semi-transparent ocean sphere, roughly 60,000 dots in a sunflower spiral (culled to about 20,000 in Stripe countries using a colour-coded PNG lookup), and Bézier tube arcs, each drawn over about 2.5s by animating the geometry draw range.
  - Rotates on load, spins with scroll, and the user can drag it. Scroll pauses the other animations.
  - Targets 60fps. Turning off antialiasing fixed the frame-rate problems.

  Source: [Stripe blog: globe](https://stripe.com/blog/globe)
- Connect page (Benjamin De Cock, Jun 19 2017):
  - Header DOM cubes rotate in 3D at random speeds through requestAnimationFrame, with faces darkened by distance from a virtual light.
  - A keyboard slides in through the Web Animations API, triggered once by an IntersectionObserver at threshold 1.
  - A pure-CSS 3D laptop (under 1KB).
  - Guidelines: animate only transform/opacity, use custom easing curves, keep most animations under about 500ms, respect prefers-reduced-motion.

  Source: [Stripe blog: Connect front-end](https://stripe.com/blog/connect-front-end-experience)
- The signature mesh-gradient "wave" has no official Stripe write-up. Kevin Hufnagl reverse-engineered it as a small custom WebGL wrapper ("MiniGL") plus a Gradient class that animates noise-displaced vertex colours — [Bram.us](https://www.bram.us/2021/10/13/how-to-create-the-stripe-website-gradient-effect); a Three.js recreation exists at [Codrops](https://tympanus.net/codrops/?p=65195)

**Candidates rejected**
- Linear: no Awwwards listing found. Linear's own posts cover app redesigns rather than homepage motion. A March 2026 analysis says the homepage was rebuilt around "human / agentic" development with embedded live widgets — [Linear blog](https://linear.app/blog/behind-the-latest-design-refresh); [Department of Product](https://departmentofproduct.substack.com/p/deep-homepage-ux-explored)
- Raycast: known for 3D illustration (a Framer tutorial cites "Dan's work on the Raycast website"), but I found no award evidence — [Framer University](https://framer.university/resources/animated-3d-illustration-in-framer)
- Weavy: SOTD Sep 28 2025 (Animations 7.60), but weavy.ai now redirects to weave.figma.com, so the awarded site is gone — [Awwwards: Weavy](https://www.awwwards.com/sites/weavy)
- Other 2026 tech SOTDs worth a look: Heron AI and Cerebrium (both picked), Ethiack (Bürocratik, Dec 12 2026), Autopilot (Honorable + Developer, OFF+BRAND, Nov 14 2026), Frontier by Planhat (Honorable, Nov 15 2026) — [Awwwards technology SOTD list](https://www.awwwards.com/inspiration_search/technology/)

### Inferences
- Award-winning 2026 fintech/AI sites mostly run **Webflow or Astro + GSAP ScrollTrigger + Lenis**, with Three.js or Canvas added for a single hero moment. The rest of the page is DOM and CSS motion. That stack would fit the agency's Next.js site well (GSAP + Lenis, with a React Three Fiber scene only where it earns its place).
- Cerebrium's 8.2 Animations score paired with an 8.2 Responsive score suggests the WebGL is built to degrade gracefully. That is the right model for a projects section that has to work on mobile.

### Gaps
- None of the 2026 winners has a studio case study or engineering blog that I could find. Motion details for Moto, Cerebrium and Heron come from Awwwards element titles, tags and my own source scans, not from first-hand frame-by-frame observation. Watch the Awwwards element videos before copying exact timings.
- I could not inspect Heron AI's content because of the Cloudflare challenge.
- No FWA, CSSDA or Godly evidence was found for any pick; the search tools do not index Godly well.
- Stripe's gradient implementation is reverse-engineered, not officially documented. I found no Awwwards award for stripe.com in 2023–2026.

## Signature animations per site (what moves, when, likely tech)

### Takeaway
Each site has one hero "wow" moment (a 3D card, a WebGL globe or scene, a canvas interaction, a gradient) and supports it with scroll-scrubbed storytelling and micro-interactions. The tech ranges from GSAP/ScrollTrigger/Lenis (all three 2026 winners use it) to hand-rolled Three.js or WebGL (Stripe).

### Cited Findings
- **Moto Finance:**
  - On load: the "Built for modern wealth" hero, which is a video-recorded hero element on Awwwards and probably a Three.js 3D card given the 3D/Three.js tags.
  - On scroll: parallax and scroll-pinned transitions ("Infrastructure for how you move" is listed as a *Transition*), driven by ScrollTrigger + Lenis.
  - Content motion: notification chips, a multi-currency ticker row, and live clocks in four time zones (inferred from repeated timestamps).

  Sources: [Awwwards](https://www.awwwards.com/sites/moto-finance); [moto-card.com](https://www.moto-card.com/)
- **Cerebrium:**
  - On load: an intro animation into an interactive WebGL scene.
  - On scroll: a WebGL globe with a "force field" effect.
  - In view: Lottie feature animations and animated charts / terminal / world-map feature cards.
  - About page: a 3D scene revealed through a parallax mask.
  - Tech: Three.js, GSAP, Cinema 4D-authored 3D, Lenis, Astro islands.

  Sources: [Awwwards](https://www.awwwards.com/sites/cerebrium); [cerebrium.ai](https://cerebrium.ai/)
- **Heron AI:**
  - A preloader.
  - An interactive hero (Canvas API).
  - Scroll storytelling with GSAP.
  - An animated product showcase and an animated 404 page.
  - Tech: Webflow + GSAP + Canvas.

  Source: [Awwwards](https://www.awwwards.com/sites/heron-ai)
- **Stripe:**
  - Background: a mesh-gradient canvas that loops continuously (MiniGL / WebGL).
  - Globe: rotates on load, spins on scroll, can be dragged, with arcs drawing in over about 2.5s and twinkling dots from a fragment shader.
  - Connect page: cubes rotate continuously (rAF), and a component slides in once fully in view (IntersectionObserver + Web Animations API).
  - Logo carousel.

  Sources: [Stripe globe](https://stripe.com/blog/globe); [Stripe Connect](https://stripe.com/blog/connect-front-end-experience); [Bram.us](https://www.bram.us/2021/10/13/how-to-create-the-stripe-website-gradient-effect); [stripe.com](https://stripe.com/)

### Inferences
- The likely implementation for Moto's hero, a 3D card in Three.js with scroll-linked rotation, is inferred from its tags and is not directly observed.

### Gaps
- Exact easing curves, durations and the cursor/hover behaviour of the three 2026 sites are undocumented.

## 2–3 adaptable animation ideas per site for a projects/portfolio section

### Takeaway
Each site lends itself to one project card. A **lending platform** card can borrow Moto's 3D card tilt and live ticker. A **developer platform** card can use Cerebrium's mini-globe or terminal tile and Lottie micro-loops. An **AI workspace** card can use Heron's canvas "agent cursor" and preloader-style reveal. Stripe's gradient and its IntersectionObserver discipline can tie the whole section together.

### Cited Findings (basis for each idea)
- Moto: 3D/Three.js hero, scroll transitions, notification chips and currency ticker — [Awwwards](https://www.awwwards.com/sites/moto-finance); [moto-card.com](https://www.moto-card.com/)
- Cerebrium: WebGL globe with a force-field effect on scroll, Lottie features, animated chart/terminal/world-map feature cards, parallax-mask 3D reveal — [Awwwards](https://www.awwwards.com/sites/cerebrium); [cerebrium.ai](https://cerebrium.ai/)
- Heron AI: preloader, hero canvas interaction, scroll storytelling, featured-products motion — [Awwwards](https://www.awwwards.com/sites/heron-ai)
- Stripe: MiniGL gradient; arcs drawn via draw range; reveal once at threshold 1; transform/opacity only; under 500ms; reduced motion — [Bram.us](https://www.bram.us/2021/10/13/how-to-create-the-stripe-website-gradient-effect); [Stripe globe](https://stripe.com/blog/globe); [Stripe Connect](https://stripe.com/blog/connect-front-end-experience)

### Inferences (adaptation ideas: my design suggestions, not sourced facts)
- **From Moto Finance (lending-platform card):**
  1. Pointer-driven 3D tilt with a specular sheen on the card preview: CSS `perspective` + `rotateX/Y` from cursor position, with a gradient highlight that follows the cursor.
  2. Notification chips ("Loan approved", "Funds disbursed") that stagger up when the card scrolls into view, using a GSAP ScrollTrigger timeline.
  3. A number ticker or marquee of loan amounts and rates that rolls when the user hovers.
- **From Cerebrium (developer-platform card):**
  1. A mini dot-globe or dot-grid in the card header whose dots push away from the cursor (the force field), rendered with Canvas 2D or R3F points.
  2. A Lottie or typed-text "terminal" tile that plays a deploy log once when it scrolls into view.
  3. A parallax-mask reveal: the screenshot sits behind a clip-path mask that widens as the card scrolls through the viewport.
- **From Heron AI (AI-workspace card):**
  1. A fake "agent cursor" on canvas that moves across the product screenshot and leaves suggestion highlights, starting on hover.
  2. A preloader-style curtain or counter on the first reveal of the projects section, playing once per session.
  3. Scroll-scrubbed storytelling that pins the section while three project cards swap in sequence (ScrollTrigger pin + scrub).
- **From Stripe (whole-section treatment):**
  1. A slow WebGL mesh-gradient (MiniGL/whatamesh) behind the section, recoloured per hovered client.
  2. SVG connection arcs that draw in (stroke-dashoffset, about 2.5s) between project cards or tech-stack nodes.
  3. Strict motion hygiene: IntersectionObserver reveals that fire once, transform/opacity only, durations under 500ms, and a static fallback under `prefers-reduced-motion`.

### Gaps
- The ideas have not been tested in this codebase. Performance budgets for running several WebGL canvases inside cards are unknown, so a single shared canvas is advisable.
