# Homepage v2: agent plan

Visual spec: `docs/revamp/homepage-v2-wireframes.html`. Open it before writing any code. If this file and the
wireframe disagree, the wireframe wins. If the wireframe is silent, change nothing.

## Rules every agent follows

1. **Read first:** `web/AGENTS.md` (this is Next.js 16.4 with breaking changes; the real docs are in
   `web/node_modules/next/dist/docs/`), then `docs/DESIGN.md`, then your section of the wireframe.
2. **Stay in your files.** The ownership table below is strict. Need a change in someone else's file? Stop and
   report it; do not edit it.
3. **Tokens only.** Colours, radii, type and easing come from `web/src/app/globals.css`. No new colours, no
   gradients on text, no glows, no shadows beyond `shadow-ring`. Accent marks only what is active.
4. **No new dependencies.** `motion`, `lenis`, `lucide-react`, Tailwind v4 are enough.
5. **No invented content.** Use the exact copy in the wireframe. No new testimonials, logos, names or numbers.
6. **Motion:** every animation respects `useReducedMotionSafe()` and settles to its final state. UI feedback
   runs 160–300ms; nothing blocks the next action.
7. **Never touch:** `web/src/app/client/**`, `web/src/app/api/**`, `web/src/components/client/**`,
   `web/public/**`, `next.config.ts`, `_legacy/**`.
8. **Done means:** `npm run lint` and `npm run build` pass in `web/`, and you have checked your section at
   390px and 1440px, with keyboard only, and with reduced motion on.
9. **Report back:** files changed, anything you could not do, anything in the wireframe you had to interpret.

## Branches

Integration branch: `feat/homepage-v2`. Each agent works in its own worktree on `feat/homepage-v2-<n>-<name>`
and commits there. The lead merges. Nobody pushes to `main`.

## Ownership

| Agent | Model | Owns (may edit or create) |
|---|---|---|
| 1 Hero input | Opus | `sections/hero/hero-demo.tsx`, `lib/match-demo.ts` (new), `lib/whatsapp.ts` (new) |
| 2 Clickable ERP | Opus | `sections/services/grid.tsx`, `sections/services/mocks/industry.tsx`, `sections/services/mocks/kit.tsx` |
| 3 Scroll scenes | Sonnet | `sections/build-scene/stage.tsx`, `sections/ai-day/stage.tsx` |
| 4 Results + copy | Sonnet | `sections/results/**` (new), `app/page.tsx`, `lib/site.ts`, `sections/proof/index.tsx`, `sections/compare/index.tsx` |
| 5 Polish + QA | Sonnet | `ui/pill.tsx`, `sections/tools-hub/hub.tsx`; after merge, bug fixes anywhere on the homepage |

All paths are under `web/src/` (`sections/` = `components/sections/`, `ui/` = `components/ui/`).

## Agent 1: hero input (wireframe H1)

- Replace the typewriter paragraph with a real `<input>`; the typewriter text becomes its animated placeholder.
- Four states exactly as drawn: idle, focused, match, no match.
- `matchDemo(text): number | null` in `lib/match-demo.ts`, using the keyword table in the wireframe. Pure,
  lower-cased, first match by table order.
- `whatsappLink(text)` in `lib/whatsapp.ts`. Reuse the number from `SITE.whatsapp`; do not edit `site.ts`.
- Enter triggers the button. Max 120 characters. 16px input font below `sm`.
- Keep: dot pager, strip, swipe-to-select, pause on hover/focus, the `sr-only` prompt for screen readers.
- Accept: typing "loan app" activates Core banking; typing "gym membership app" shows "Send this to an
  engineer" and the link contains that text; clearing the input and blurring resumes the cycle.

## Agent 2: clickable ERP tile (wireframe H5)

- Add `interactive?: boolean` to `ErpMock`. Only the services hero tile passes it. `hero-demo.tsx` imports
  the same mock and must keep working unchanged.
- Restructure the hero tile only: outer `<div data-tile>`, interactive mock area, text block as the `<a>`.
  The spotlight and hover lift still work.
- Click sequence and timings exactly as in "What one click does". Reset link restores the start state.
- Make the CTA link visible at all times on all eight tiles.
- Accept: the button is reachable by Tab and works with Enter/Space; no `<button>` inside an `<a>` anywhere;
  the seven other tiles still open their targets; reduced motion shows instant state changes.

## Agent 3: scroll scenes (wireframe H6 · H7)

- Change the four pinned heights to the v2 column. Change nothing in `LOG`, `STAGES`, `EVENTS`, `RECORD`.
- Stage rail items (build) and timeline rows (AI day) become buttons that scroll to that point. Use Lenis if
  the provider exposes it, else `window.scrollTo`. Phone rail segments get a 44px-tall hit area.
- Add "Skip this scene ↓" to both stages.
- Accept: scrolling at normal wheel speed shows every log entry; clicking "04 Ship" lands on week 6; clicking
  "18:00" shows 18:00 on the clock and the report screen on the phone.

## Agent 4: results strip and copy (wireframe H2 · Copy)

- New `sections/results/index.tsx`, placed in `page.tsx` between `<Hero />` and `<Proof />`. Update the
  comment in `page.tsx` to point at the v2 wireframe.
- Three tiles with the exact copy in the wireframe. Data from `STOPS` in `voyage/data.ts` (read only).
- No quotation marks and no person names on these tiles.
- Numbers count up once using `proof/count-up.tsx` (read only; if it cannot format "₹1.25 Cr" or "+52%",
  render prefix and suffix around it in your own component).
- `SITE.email` → `admin.softsolutionsai@gmail.com`.
- Copy rows marked "Waiting on Dev" are **not** shipped.
- Accept: phone shows a peek carousel with "1 / 3"; each tile links to `/samples#<slug>`; no layout shift
  when the count-up runs.

## Agent 5: polish, then QA (wireframe H9)

- Before merge: `Pill` press state; hub hover/focus/tap highlight with the four pairs in the wireframe.
- After the lead merges agents 1–4: run lint and build, then walk the whole homepage at 390, 768 and 1440
  with a real browser. Check keyboard order, reduced motion, and that nothing overflows horizontally.
- Fix what you find, list what you fixed, and list anything that still differs from the wireframe.

## Order

1. Lead: create `feat/homepage-v2`, commit this plan and the wireframe, `npm ci`, baseline build.
2. Agents 1–4 in parallel, plus agent 5's pre-merge part.
3. Lead merges; agent 5 runs QA.
4. Lead opens one pull request. Dev reviews the Vercel preview. Nothing reaches `main` without Dev.
