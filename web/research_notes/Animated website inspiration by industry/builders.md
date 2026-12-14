# Builders / Real-Estate Developers: 4 Live Award-Winning Animated Websites (Dec 2026)

Selection (exactly 4, all returned HTTP 200 on 2026-12-14 via direct curl request):

| # | Site | Developer / Market | Studio | Recognition | Core stack (verified from live JS bundles) |
|---|---|---|---|---|---|
| 1 | [hubtown.co.in](https://hubtown.co.in/) | Hubtown, Mumbai (India) | Unseen Studio | Awwwards SOTD + Dev Award, 10 Jun 2026 | Nuxt, GSAP + ScrollTrigger + SplitText, Lenis, Three.js (GLTF/Draco models) |
| 2 | [era.estate](https://era.estate/) | ERA residential complex, Moscow (developer Tekta Group) | Vide Infra | Awwwards SOTD + Dev Award (15 Jan 2025), FWA of the Day, CSSDA WOTD | Three.js (WebGLRenderer, ShaderMaterial), Barba.js page transitions |
| 3 | [silver-pinewood.com](https://silver-pinewood.com/) | Silver Pinewood Residences (premium residential) | Vide Infra | Awwwards SOTD + Dev Award, 9 Oct 2025 | WebGL 3D, GSAP ScrollTrigger, Barba.js |
| 4 | [bbf.com](https://bbf.com/) | bbf, property developer, Cyprus & Greece | Immersive Garden | Awwwards Nominee (listed 14 Dec 2026, voting still open) | Nuxt/Vue, GSAP + ScrollTrigger + SplitText, Lenis |

Method note: I checked the stack by downloading each site's main JS bundle and counting library signatures (e.g. `gsap`, `scrolltrigger`, `WebGLRenderer`, `lenis`, `barba`). The counts were: Hubtown bundle `_nuxt/u1ipQrxM.js` (2.4 MB) had gsap 97, scrolltrigger 90, gltf 66, lenis 48, draco 36, webglrenderer 34, shadermaterial 18, splittext 8. ERA `shared.js` had webglrenderer 44, barba 33, shadermaterial 20. Silver Pinewood `landing.js` had scrolltrigger 4, and its HTML uses `data-barba` attributes. BBF `assets/CCxGxL2f.js` had gsap 85, scrolltrigger 46, lenis 38, splittext 2. These are first-hand observations rather than published sources. They show which libraries ship in the bundle. They do not show which effect uses which library.

## Which real-estate/architecture sites have won or been featured on Awwwards, FWA, CSSDA, Godly or similar recently (2023–2026), including an Indian developer?

### Takeaway
Real-estate sites that win Awwwards SOTD/Developer awards in 2025–2026 mostly come from specialist studios such as Vide Infra, Unseen Studio and Immersive Garden. The best Indian example is Hubtown (Mumbai, by Unseen Studio). It won Awwwards SOTD + Developer Award on 10 Jun 2026, and its Animations/Transitions dev sub-score of 8.40 is the highest among the sites checked.

### Cited Findings
- **Hubtown**: Awwwards Site of the Day + Dev Award, 10 Jun 2026, created by Unseen Studio. SOTD 7.66/10 (Design 7.78, Usability 7.22, Creativity 7.94, Content 7.89). Dev 7.3/10 with Animations/Transitions 8.40. Tags include Storytelling, 3D, Interaction Design, WebGL, GSAP. Highlighted elements are mouse reveal interaction, introduction sequences, zoom transition, map navigation and careers page. Palette is the single color #020A19. — [Awwwards: Hubtown](https://www.awwwards.com/sites/hubtown)
- Conflicting detail: one search snippet says Hubtown got an Awwwards Honorable Mention on 14 May 2026. The Awwwards page itself shows SOTD on 10 Jun 2026, which fits an HM that was later upgraded. — [Awwwards: Hubtown](https://www.awwwards.com/sites/hubtown)
- Codrops featured Hubtown in a Jul 2026 studio profile of Unseen Studio, describing it as a site for "one of Mumbai's leading real estate developers". — [Codrops: Inside Unseen Studio](https://tympanus.net/codrops/2026/07/20/the-craft-behind-memorable-digital-experiences-inside-unseen-studio/)
- **ERA**: Awwwards SOTD + Dev Award, 15 Jan 2025, submitted by Vide Infra. SOTD 7.36. Dev 7.54 with Animations/Transitions 8.20. Tags are Architecture, Real Estate, Luxury, Animation, 3D. — [Awwwards: Era](https://www.awwwards.com/sites/era)
- Vide Infra says ERA also won FWA of the Day and CSS Design Awards Website of the Day. — [Vide Infra: ERA](https://videinfra.com/work/era) (agency self-report, not checked on FWA/CSSDA directly)
- **Silver Pinewood Residences**: Awwwards SOTD + Dev Award, 9 Oct 2025, by Vide Infra. SOTD 7.25. Dev 7.39 (WPO 7.80). Tags are 3D, WebGL, Video, Luxury. Tagline "True luxury is quiet." — [Awwwards: Silver Pinewood](https://www.awwwards.com/sites/silver-pinewood-residences)
- **BBF**: Awwwards Nominee dated 14 Dec 2026, by Immersive Garden. Tags include Parallax, Transitions, Storytelling, GSAP, Vue.js, Nuxt.js. Highlighted elements are Home Scroll, Menu, Page Transition, All Projects, Project Page, Loader. The two jury scores visible at capture were 7.30 and 9.70, with about 6 days of voting left. — [Awwwards: BBF](https://www.awwwards.com/sites/bbf)
- Other recent real-estate recognition considered but not selected:
  - **Casa Momo** (Graz): SOTD + Dev Award on 2 Dec 2026, built in Framer with Lenis. It was not selected because it is a short-stay apartment rental rather than a builder. — [Awwwards: Casa Momo](https://www.awwwards.com/sites/casa-momo)
  - **Springs** (Vide Infra): reported as SOTD/Developer Award and CSSDA. — [Vide Infra: Springs](https://videinfra.com/work/springs)
  - **Nieuw Bergen**: SOTD 7.7. — [Awwwards](https://awwwards.com/sites/nieuw-bergen-iconic-living)
  - **ORVAE**, **ZZDP Architects** and **EquitiFy**: Honorable Mentions, Nov 2026. — [Awwwards real-estate category](https://www.awwwards.com/websites/real-estate/)
- Other Indian developer sites have Awwwards listings, including Birla Niyaara (Mumbai luxury), Birla Ojasvii and Godrej Lakeside Orchard. I could not confirm any SOTD-level award for them. — [Awwwards: Birla Niyaara](https://www.awwwards.com/sites/birla-niyaara)

### Inferences
- Hubtown fits the "Indian market focus" brief well. It is a Mumbai builder with a portfolio of about 45 projects (region counts on the homepage: Central Suburbs 09, South Mumbai 12, Western Suburbs 18, Thane 06). The site combines brand storytelling with a portfolio map, which is the same problem an agency "Builders" section has to solve.
- ERA and Silver Pinewood are both by Vide Infra and share a stack (Barba + Three.js). Together they show the "single residential project launch" pattern: 3D hero, map, and apartment selector. Hubtown and BBF show the "multi-project developer portfolio" pattern.
- BBF's recognition is weaker than the others because it is only a nominee and voting is still open. It was kept because it is the clearest Nuxt + GSAP + Lenis projects-grid and page-transition reference, from a top-tier studio, Immersive Garden. If a stricter award bar is needed, swap in Casa Momo (SOTD, Dec 2026).

### Gaps
- I did not check Godly.website or the FWA/CSSDA archives directly. The FWA/CSSDA claims for ERA come only from the agency.
- No SOTD-level Indian site other than Hubtown was found. Indian Awwwards listings (Birla, Godrej) could not be checked for award level.

## For each of the 4: URL, studio, evidence, and breakdown of signature animations and likely tech

### Takeaway
All four rely on a few core pieces: a preloader or intro sequence, smooth scrolling with Lenis, scroll-linked GSAP reveals (ScrollTrigger, plus SplitText for kinetic headlines), and either WebGL 3D (Three.js with GLTF models) or SPA-style page transitions (Barba or Nuxt). The project-launch sites add a 3D area map and a visual or parametric apartment selector.

### Cited Findings

**1. Hubtown — https://hubtown.co.in/ (Unseen Studio, India)**
- **Load:** a percentage preloader runs from "0% Loading content" to "100% Loaded Ready to Explore", then plays an intro sequence. — [hubtown.co.in](https://hubtown.co.in/); [Awwwards](https://www.awwwards.com/sites/hubtown) ("introduction sequences")
- **Scroll:** an "immersive scrolling journey" through vision and values, with one-word section headings (Future, Innovation, Collaboration, Excellence, Purpose, Legacy). It "seamlessly transitions into an interactive map of Mumbai" where users find developments. — [Codrops](https://tympanus.net/codrops/2026/07/20/the-craft-behind-memorable-digital-experiences-inside-unseen-studio/)
- **Hover/cursor:** a "mouse reveal interaction", a "zoom transition" and "map navigation" are Awwwards-highlighted elements. — [Awwwards](https://www.awwwards.com/sites/hubtown)
- **Projects:** grouped by Mumbai region with counts, plus a "Sound Off" Prev/Next carousel and a sticky WhatsApp "Chat with us". — [hubtown.co.in](https://hubtown.co.in/)
- **Tech:** Awwwards tags WebGL and GSAP. — [Awwwards](https://www.awwwards.com/sites/hubtown). The live bundle shows Nuxt, GSAP with ScrollTrigger and SplitText, Lenis, and Three.js (WebGLRenderer, ShaderMaterial, GLTF + Draco-compressed models). This is my own bundle inspection.

**2. ERA — https://era.estate/ (Vide Infra, Moscow, developer Tekta Group)**
- **Load:** a WebGL splash of "glowing building silhouettes" built from five layers of animated 3D models. — [Vide Infra: ERA](https://videinfra.com/work/era)
- **Effects:** "flowing light trails, volumetric galleries, and parallax". — [Vide Infra: ERA](https://videinfra.com/work/era)
- **Custom WebGL 3D map:** a model of the surrounding area that highlights landmarks and points of interest, with its own `/3d-map` route. — [Vide Infra: ERA](https://videinfra.com/work/era); [era.estate](https://era.estate/)
- **3D apartment selector:** a "visual, parametric" tool. The site offers "Select by Criteria" (`/flats`), "Visual Selection" (`/visual-search`), favourites, parking/storage, a virtual tour and panorama routes. — [Vide Infra: ERA](https://videinfra.com/work/era); [era.estate](https://era.estate/)
- **Content:** the neighbourhood section is a 5-slide carousel showing walking times to local attractions. There is also an architecture video modal and an interiors section with a 5.9 m ceiling-height indicator. — [era.estate](https://era.estate/)
- **Tech:** the live bundle shows Three.js (WebGLRenderer, ShaderMaterial) and Barba.js (`data-barba` namespaces). This is my own bundle inspection.

**3. Silver Pinewood Residences — https://silver-pinewood.com/ (Vide Infra)**
- **Hero:** an interactive WebGL animation of a custom 3D model of the sculpture in the residence lobby, with a mobile-optimised version. — [Vide Infra: Silver Pinewood](https://videinfra.com/work/silver-pinewood-residences)
- **3D fountain:** the courtyard fountain is rendered as a "minimalist, futuristic 3D animation". — [Vide Infra](https://videinfra.com/work/silver-pinewood-residences)
- **Scroll and detail:** a "gentle scroll rhythm" with a layout that echoes the building's geometry, plus elaborate microanimations. — [Vide Infra](https://videinfra.com/work/silver-pinewood-residences)
- **Tools:** an interactive map and an apartment selector, each with desktop and mobile versions. — [Vide Infra](https://videinfra.com/work/silver-pinewood-residences)
- **Awwwards scores:** the highest WPO (performance) score of the set, 7.80. — [Awwwards](https://www.awwwards.com/sites/silver-pinewood-residences)
- **Tech:** WebGL. — [Awwwards tags](https://www.awwwards.com/sites/silver-pinewood-residences). The live code shows GSAP ScrollTrigger in `landing.js` and Barba.js attributes in the HTML. This is my own inspection.
- **Further reading:** a longer case study exists at [videinfra.com/blog/silver-pinewood-website-case-study](https://videinfra.com/blog/silver-pinewood-website-case-study). I did not read it.

**4. BBF — https://bbf.com/ (Immersive Garden, Cyprus/Greece)**
- **Highlighted elements:** Loader, Home Scroll, Menu, Page Transition, All Projects and Project Page. Tags are Parallax, Transitions and Storytelling. — [Awwwards: BBF](https://www.awwwards.com/sites/bbf)
- **Structure:** a header with "filters" and "search projects". The hero headline reads "reimagined living and working spaces for a better tomorrow", with "19 years of premium and sustainable developments" and an image gallery. Four featured projects follow (Marco Polo, Eden Roc, Sky Tower, Montebello). Then comes a "build. better. future." brand statement and an enquiry form offering phone, Telegram, WhatsApp or email contact. — [bbf.com](https://bbf.com/)
- **Tech:** Awwwards tags GSAP, Vue.js and Nuxt.js. — [Awwwards](https://www.awwwards.com/sites/bbf). The live bundle shows GSAP, ScrollTrigger, SplitText and Lenis. The HTML has a `lenis:scrollDamp` setting and `data-lenis-prevent` on scroll-locked panels. This is my own inspection.

### Inferences
- **Hubtown's "zoom transition" into the Mumbai map:** this is probably a ScrollTrigger-scrubbed camera or scale tween. The section is likely pinned while a city map (WebGL or SVG) scales up and project pins fade in. This follows from the Codrops description plus the GSAP and Three.js in the bundle, but the implementation is not documented.
- **Hubtown's "mouse reveal":** this is most likely a cursor-following mask (a clip-path circle or a shader alpha mask) that reveals a second image or layer under the cursor. The name matches this common pattern, but the implementation was not confirmed.
- **Text reveals:** given the bundled SplitText and Lenis, the line-by-line and word-by-word reveals on Hubtown and BBF are very likely SplitText masks driven by ScrollTrigger.
- **ERA and Silver Pinewood page transitions:** Barba.js likely keeps the WebGL canvas alive between routes, so 3D scenes do not reinitialise. This is why the apartment selector and the map can feel like one continuous app.

### Gaps
- I could not watch the sites run, so I have not seen hover states or timings directly. The breakdowns come from studio and Awwwards descriptions plus bundle contents. A developer should open each site in a browser to capture exact easing and durations.
- There is no public Hubtown case study with technical detail. Codrops covers only the concept.
- For BBF, the specific motion of the project-card hover and the page transition is not described in text sources.

## What 2–3 animation ideas from each could be adapted to a projects/portfolio card or section?

### Takeaway
The most transferable ideas for a "Builders" projects section are:
- a **scroll-driven zoom from brand story into a city map of project pins** (Hubtown)
- a **visual unit picker** where building facades or floors highlight on hover and filter inventory (ERA, Silver Pinewood)
- a **WebGL hero object** that rotates slowly and responds to the cursor (Silver Pinewood)
- **SplitText headline reveals with Lenis smooth scroll and shared-element page transitions from card to project page** (BBF)

All of these can be built with GSAP + ScrollTrigger + Lenis, plus react-three-fiber for the 3D pieces in this Next.js codebase.

### Cited Findings
- Hubtown's documented pattern is a scroll journey that turns into an interactive Mumbai map for portfolio discovery. — [Codrops](https://tympanus.net/codrops/2026/07/20/the-craft-behind-memorable-digital-experiences-inside-unseen-studio/)
- ERA's documented features are the parametric 3D apartment selector and the 3D area map with landmarks. — [Vide Infra: ERA](https://videinfra.com/work/era)
- Silver Pinewood's documented features are the interactive WebGL lobby-sculpture hero and the 3D fountain. — [Vide Infra](https://videinfra.com/work/silver-pinewood-residences)
- BBF's highlighted elements are All Projects, Project Page, Page Transition and Loader. — [Awwwards: BBF](https://www.awwwards.com/sites/bbf)

### Inferences (adaptation ideas, these are design recommendations rather than sourced facts)

**From Hubtown**
1. **Region map zoom:** pin a "Projects" section and, on scroll, scale a stylised city or region map (Mumbai / Pune / Bengaluru) from a full-bleed brand line into a pinned map. Region chips show live counts (e.g. "Thane 06"). Clicking a pin slides in a project card. Build it with GSAP ScrollTrigger `scrub` and SVG pins (cheaper than WebGL).
2. **Cursor reveal on project cards:** on hover, a circular `clip-path` follows the cursor and reveals the construction-progress photo or the render under the hero image. This works well for "render vs. current site status" on buyer portals.
3. **Percentage preloader into one-word kinetic headings:** counter from 0 to 100, then single-word SplitText reveals (e.g. "Possession", "RERA", "Amenities") as section dividers.

**From ERA**
1. **Visual unit picker card:** show a building elevation image with SVG polygons per floor or flat. On hover, the floor highlights with a glow and a tooltip shows BHK, carpet area and status (available / booked / blocked). On click, the inventory list filters. This maps directly to inventory dashboards.
2. **Light-trail or silhouette intro:** layered building silhouettes (3–5 PNG/SVG layers) with parallax depth and an animated gradient "light trail" stroke. This is a lightweight non-WebGL version of ERA's 5-layer 3D splash.
3. **Walking-time neighbourhood carousel:** a horizontal drag carousel of landmarks with walking or driving minutes that count up as each card enters view.

**From Silver Pinewood**
1. **Hero 3D object:** one optimised GLB (a building massing model, or the project's signature sculpture or logo) in react-three-fiber. It rotates slowly, tilts with the cursor and scales on scroll. Provide a static fallback on mobile and when `prefers-reduced-motion` is set.
2. **"Quiet luxury" scroll rhythm:** slow Lenis damping, generous whitespace, image masks that unclip upward, and video-to-still crossfades on project cards.
3. **Shared desktop/mobile selector pattern:** the same apartment-selector logic rendered as an elevation picker on desktop and a stacked floor list on mobile.

**From BBF**
1. **Card-to-page shared-element transition:** clicking a project card grows its image to full-screen and it becomes the project-page hero (GSAP Flip, or Next.js View Transitions).
2. **Filterable projects grid with animated layout:** "filters / search projects" chips. Cards reflow with GSAP Flip and stagger on filter change, with locations and status badges.
3. **SplitText line reveals + Lenis:** line-masked headline reveals triggered on enter, with `data-lenis-prevent` on modal or filter panels so they scroll independently.

### Gaps
- No performance budgets were found for these sites. Indian buyer traffic is largely mobile on mid-range Android, so WebGL ideas (ERA, Silver Pinewood, Hubtown 3D) need fallbacks. This is an inference and was not measured.
- Whether these sites meet accessibility standards was not checked beyond the Awwwards sub-scores: Hubtown accessibility 6.60, ERA 7.00, Silver Pinewood 7.20.
