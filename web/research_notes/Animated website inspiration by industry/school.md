# Animated website inspiration: School / Education / EdTech (4 picks)

Method note: Candidates were taken from Awwwards (Culture & Education category plus individual site pages) and each live URL was fetched on 2026-12-14. WebFetch returns rendered text, not motion, so "what moves" is based on the elements and tech that Awwwards lists, plus the page structure seen in the fetch. Anything I could not see directly is marked "inferred". FWA, CSSDA, Godly and Siteinspire were not checked because of the tool-call budget.

Final 4, a mix of 2 schools and 2 edtech products:
1. Why Zero, Zero University (AI-native edtech / alt-university). https://why.zero.university/
2. AVA SRG (design school / training program). https://srg.ava-digital.site/en
3. Elisava, School of Design & Engineering, Barcelona (university). https://www.elisava.net/en
4. Papumba (kids' edtech app). https://www.papumba.com/

## Which education/edtech sites have won or been featured on Awwwards / FWA / CSSDA / Godly etc. recently (2023–2026)?

### Takeaway
On Awwwards, recent education winners with strong motion include Why Zero (Site of the Month, Sep 2026, Dev Award), AVA SRG (SOTD Mar 2026, Dev Award, WebGL/Three.js/Lottie) and Elisava (SOTD Oct 2023, Dev Award). Papumba (Honorable Mention, May 2026) and London Film School (Honorable Mention, Nov 2026) are lighter-motion runners-up. Few education/edtech sites win SOTD; most winners in the "Culture & Education" category are museums, foundations and studios.

### Cited Findings
- The Awwwards Culture & Education listing (page 1, Dec 2026) shows "Why Zero" by Sindhur Dutta with Site of the Month plus Developer Award (Sep 2026) and Business & Services Honors (Jul 2026). It also shows London Film School by Rabbithole with an Honorable Mention (Nov 12, 2026). — [Awwwards Culture & Education](https://www.awwwards.com/inspiration_search/culture-education/)
- Why Zero: SOTD Sep 7, 2026, score 7.73 (Creativity 8.16). Dev Award 7.26, with Animations/Transitions scored 8.40 and WPO 8.00. Listed tech: GSAP, Three.js, Blender, 3D, sound/audio, storytelling, gestures. Credited to Sindhur Dutta and Zero (zero-design). — [Awwwards: Why Zero](https://www.awwwards.com/sites/why-zero)
- AVA SRG: SOTD Mar 1, 2026 (7.25) plus Dev Award (7.01, Animations/Transitions 7.60). Built by AVA-digital (St. Petersburg). Listed tech/tags: WebGL, Three.js, Lottie, 3D, Scrolling, Animation. GSAP is not listed. — [Awwwards: AVA SRG](https://www.awwwards.com/sites/ava-srg)
- Elisava: SOTD Oct 6, 2023 (7.29) plus Dev Award (7.41, Animations/Transitions 7.20). Built by Metódica. Elements include "Auto draggable carousel" and "Project grid & filters". — [Awwwards: Elisava](https://www.awwwards.com/sites/elisava)
- Papumba: Honorable Mention May 9, 2026, submitted by Tomas Vera. Tech: Webflow, Figma, Illustrator. Tags: Illustration, Storytelling, Colorful. — [Awwwards: Papumba](https://www.awwwards.com/sites/papumba-educational-app)
- London Film School: Honorable Mention Nov 12, 2026, by Rabbithole, built on WordPress, tagged Big Background Images and Typography (a runner-up I did not pick). — [Awwwards: London Film School](https://www.awwwards.com/sites/london-film-school)
- Older edu SOTD entries exist, such as SDU "Future Education" (University of Southern Denmark). Its date and live status were not verified. — [Awwwards: SDU Future Education](https://www.awwwards.Com/sites/sdu-future-education)

### Inferences
- Why Zero is the closest match to lusion.co's style (Three.js 3D, shaders, scroll parallax, sound, hold-to-proceed) and the strongest single reference.
- AVA SRG gives a school-flavoured WebGL plus Lottie reference. Elisava gives a restrained "university catalogue" reference whose motion lives in carousels and grids, which is useful for an ERP or school product page where accessibility matters.

### Gaps
- I did not check FWA, CSSDA, Godly.website, Lapa Ninja or Siteinspire, because of the tool-call budget. Higher-profile edtech winners there (for example, a 2024–2026 FWA edtech pick) may exist.
- I found no school-management/ERP SaaS site with a notable motion award.

## For each of the 4: URL, studio, award evidence, and breakdown of signature animations (load / scroll / hover) + likely tech

### Takeaway
All 4 URLs loaded on 2026-12-14. Why Zero and AVA SRG are WebGL/Three.js sites. Elisava and Papumba are mostly 2D motion: carousels, marquees and illustration.

### Cited Findings
**1. Why Zero (Zero University)**: https://why.zero.university/
- Live: the page title "Zero — Human Infrastructure to Get Hired" was returned on fetch. — [why.zero.university](https://why.zero.university/)
- Studio: Sindhur Dutta with Zero's in-house design team. Award: Awwwards SOTD, then Site of the Month (Sep 2026), plus Dev Award. — [Awwwards](https://www.awwwards.com/sites/why-zero)
- Signature interactions listed by Awwwards — [Awwwards](https://www.awwwards.com/sites/why-zero):
  - On load / entry: a "page unlock" mouse interaction and a "hold-to-proceed" (press-and-hold) gate.
  - On scroll: a narrative scroll with 3D scroll parallax (Three.js scenes driven by scroll, likely via GSAP ScrollTrigger).
  - On hover / cursor: shader interactions, responsive text sprites, and an expanding menu.
  - Other: an interactive map with game controls, and a waitlist form that shows a personalised origami-animal popup. Sound/audio is part of the experience.
- Tech: GSAP, Three.js, Blender (3D assets). — [Awwwards](https://www.awwwards.com/sites/why-zero)

**2. AVA SRG (AVA Digital design school, "Sharaga")**: https://srg.ava-digital.site/en
- Live: it loaded with a hero, philosophy, award stats (90+ awards), team, a 3.5-month program, a filterable student project archive by cohort ("flows 1–9"), video testimonials, a photo slider and an FAQ. — [srg.ava-digital.site](https://srg.ava-digital.site/en)
- Studio: AVA-digital. Award: SOTD Mar 1, 2026 plus Dev Award. — [Awwwards](https://www.awwwards.com/sites/ava-srg)
- Signature animations listed by Awwwards: a "main animation" (hero), a "team animation" and a "footer animation". Tags: WebGL, Three.js, Lottie, 3D, Scrolling. — [Awwwards](https://www.awwwards.com/sites/ava-srg)
  - Inferred: a WebGL/3D hero on load, scroll-driven reveals per section, an animated team cards section, and a Lottie- or 3D-animated footer.

**3. Elisava**: https://www.elisava.net/en
- Live: it loaded with a hero ("Elisava, School of Design & Engineering"), program cards (image filenames contain "carrousel"), student project cards, an agenda and a "What's going on?" feed. — [elisava.net](https://www.elisava.net/en)
- Studio: Metódica. Award: SOTD Oct 6, 2023 plus Dev Award. Described as "scalable, flexible and modular". — [Awwwards](https://www.awwwards.com/sites/elisava)
- Signature motion elements listed: an auto draggable carousel, a project grid with filters and a project view transition. Style: clean/flat, monochrome #222/#FFF. — [Awwwards](https://www.awwwards.com/sites/elisava)
  - Inferred: an auto-advancing carousel that the user can also drag, animated re-layout when grid filters change, and image-led card hovers.

**4. Papumba**: https://www.papumba.com/
- Live: it loaded with a hero, award logos in rotating rows, a looping marquee of app cover thumbnails, Play/Explore/Listen/Read feature blocks with a "Coco" character, clouds and a plane graphic, plus a testimonial carousel. — [papumba.com](https://www.papumba.com/)
- Built on Webflow (assets served from cdn.prod.website-files.com). Webflow Interactions are likely but unconfirmed, and there was no evidence of Lottie or Rive files. — [papumba.com](https://www.papumba.com/)
- Award: Awwwards Honorable Mention May 9, 2026, tagged Illustration and Storytelling. — [Awwwards](https://www.awwwards.com/sites/papumba-educational-app)

### Inferences
- Likely smooth-scroll stack for the WebGL sites: Lenis or GSAP ScrollSmoother. Neither Awwwards page lists Lenis, so this is unconfirmed.
- For accessibility parity with an ERP audience, Elisava and Papumba show that award-level polish is possible without WebGL.

### Gaps
- No studio case studies were found or fetched for any of the 4, so the exact timing and easing of animations are unverified.
- The fetches could not run JS, so libraries could not be confirmed from bundles. Opening DevTools on each site (or checking with Wappalyzer) would confirm GSAP, Lenis or Three.js.

## 2–3 animation ideas from each to adapt to a projects/portfolio card or section

### Takeaway
Borrow these: the hold-to-reveal gate and shader hover (Why Zero), cohort-filtered archive with animated team cards (AVA SRG), auto-drag carousel and filter re-layout (Elisava), and character-led marquees (Papumba).

### Cited Findings
(Each idea builds on an element documented above; sources as cited in the previous section.)
- **From Why Zero** — [Awwwards](https://www.awwwards.com/sites/why-zero)
  1. Hold-to-open project card: pressing and holding fills a progress ring, then the card expands into the case study (GSAP timeline that scrubs forward on pointerdown and reverses on pointerup).
  2. Shader hover on the card thumbnail: displacement/ripple on cursor move (Three.js plane or OGL with a uniform for mouse position).
  3. Scroll-parallax 3D object per project: a small Blender-exported GLB that rotates with ScrollTrigger progress as the card crosses the viewport.
- **From AVA SRG** — [Awwwards](https://www.awwwards.com/sites/ava-srg); [srg.ava-digital.site](https://srg.ava-digital.site/en)
  1. Cohort/category filter for the project archive (like its "flows 1–9" archive), with a staggered fade/scale re-entry of cards (GSAP Flip).
  2. Lottie micro-animations on card icons or the footer CTA, triggered on hover or when they enter the viewport.
  3. Animated award/stat counters ("90+ awards") that count up on scroll into view.
- **From Elisava** — [Awwwards](https://www.awwwards.com/sites/elisava)
  1. Auto-advancing but draggable project carousel (Embla or Keen-slider plus inertia). It pauses on hover and resumes on idle.
  2. Grid plus filter chips with a FLIP layout transition when filtering (GSAP Flip or Framer Motion `layout`).
  3. Card to project-view transition: the image expands from the card into the detail hero (shared-element / View Transitions API).
- **From Papumba** — [papumba.com](https://www.papumba.com/); [Awwwards](https://www.awwwards.com/sites/papumba-educational-app)
  1. Infinite marquee rows of project thumbnails or client logos in opposite directions, slowing on hover (CSS keyframes or GSAP `timeScale`).
  2. Mascot or character peeking from the card edge on hover (SVG transform), for a friendlier K-12 tone.
  3. Floating decorative shapes (clouds, circles) with slight scroll parallax behind feature cards.

### Inferences
- For a school ERP product page, a practical blend is Elisava's filterable grid and FLIP transitions as the base, Why Zero's shader hover on thumbnails as the "wow" layer, and Papumba-style marquees for logos and testimonials. All of it should be wrapped in `prefers-reduced-motion` fallbacks.

### Gaps
- These ideas are adaptations. None are copied from published source code, and implementation details (libraries, easing) are suggestions, not confirmed site internals.
