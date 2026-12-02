# SoftSolutionsAI — Style Reference
> Engineer's notebook on white paper — calm grey surfaces, real product UI doing the talking, and one indigo mark for whatever is active.

**Theme:** light (two dark "night" bands per page for contrast)

SoftSolutionsAI is a custom-software and AI-automation studio for small and mid-size businesses in India. The site
should feel like a precise, quiet workshop: a white page, warm-grey stone tiles, near-black ink, and a single
indigo accent (#7c6cff) that marks the active thing — a selected tab, a progress bar, a focus ring, the hub node.
Amber (#ef9f27) appears only as the "current step" signal. Headlines are two-tone: line one in Ink, line two in
Mute grey. The product is always shown as real, high-fidelity UI (dashboards, phones, receipts, chat) built from
a separate neutral UI palette, never as icons or stock illustration. No glows, no gradients on text, no purple
gradients, no neon. Motion is scroll-driven and calm.

## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Paper | `#ffffff` | `--color-paper` | Page background, cards on stone, button text on ink |
| Stone | `#f4f3f0` | `--color-stone` | Bento tiles, section bands, mock backdrops — the main secondary surface |
| Stone 2 | `#ebeae5` | `--color-stone-2` | Inset panels inside stone tiles, pressed states |
| Hair | `rgba(15,14,23,0.10)` | `--color-hair` | Every border, divider and hairline grid line |
| Ink | `#0f0e17` | `--color-ink` | Headlines, primary pill buttons, icons |
| Graphite | `#5b5868` | `--color-graphite` | Body text |
| Mute | `#8d8a99` | `--color-mute` | Second line of two-tone headlines, meta text, placeholders |
| Night | `#14122b` | `--color-night` | Dark bands (product-build scene, ownership section, CTA card) |
| Night 2 | `#1d1a3a` | `--color-night-2` | Raised surfaces and notification cards inside Night bands |
| Accent | `#7c6cff` | `--color-accent` | Active tab line, progress bars, hub node ring, focus ring, small chips, counter card fill |
| Accent Ink | `#5b4bdb` | `--color-accent-ink` | Accent used as text or link on white (passes AA) |
| Accent Wash | `#efecff` | `--color-accent-wash` | Selected row / chip background |
| Signal | `#ef9f27` | `--color-signal` | The single "current step" marker in timelines and stage rails. Nothing else |

**Product-mock palette** (only inside UI mockups, never in marketing chrome):

| Name | Value | Role |
|------|-------|------|
| ui-ink | `#101828` | Text inside mocks |
| ui-ink-2 | `#5b6577` | Secondary text inside mocks |
| ui-line | `#e3e7ee` | Mock borders and table lines |
| ui-panel | `#f6f7f9` | Mock sidebars and panels |
| ui-ok / bg | `#0f9d58` / `#e8faf1` | Paid, signed, deployed |
| ui-warn / bg | `#c25e00` / `#fff6e5` | Pending |
| ui-bad / bg | `#d32f2f` / `#fdecea` | Overdue, fraud alert |

## Tokens — Typography

### Space Grotesk — Display and UI face. Headlines at weight 500 with tight negative tracking feel engineered, not shouty; weight 600 only for small headings and numbers. · `--font-sans`

### Space Mono — Eyebrows, meta labels, counters, clocks, step numbers ("01 Understand", "WEEK 03 / 08", "SVC-01"). Always small, uppercase, wide tracking. · `--font-mono`

### Type Scale

| Role | Font | Size (desktop / phone) | Weight | Line height | Tracking |
|------|------|------|--------|-------------|----------|
| Display H1 | Space Grotesk | 64px / 40px | 500 | 1.02 | -0.035em |
| H2 | Space Grotesk | 48px / 32px | 500 | 1.05 | -0.03em |
| H3 (tile title) | Space Grotesk | 22px / 20px | 500 | 1.2 | -0.01em |
| Body | Space Grotesk | 17px / 16px | 400 | 1.6 | 0 |
| Small | Space Grotesk | 14px | 400 | 1.5 | 0 |
| Big number | Space Grotesk | 56px / 40px | 500 | 1 | -0.04em |
| Eyebrow / meta | Space Mono | 12px | 400 | 1.4 | 0.12em, uppercase |

Two-tone headline rule: every H1 and H2 is two short lines; line 1 Ink, line 2 Mute. Never color a word with the accent.

## Tokens — Spacing & Shapes

### Spacing Scale
4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160 px.

### Border Radius

| Element | Radius |
|---------|--------|
| Bento tiles, section cards, CTA card, framed mocks | 24px |
| Inner panels, notification cards, inputs, phone screen | 14px |
| Buttons, pills, chips, tabs | 9999px (fully round) |

One radius per family. Never mix 20/18/16 in the same group.

### Layout
- Content shell: max-width 1280px, 48px side gutters (20px on phone).
- Section spacing: 128–160px desktop, 96px phone.
- Grid gaps: 16px desktop, 12px phone. Card padding: 24–32px desktop, 20px phone.
- Body copy max 640px wide.

## Components

### Primary Navigation Bar
**Role:** Fixed, minimal top bar.
Paper at 85% opacity with backdrop blur, 1px Hair bottom border appearing after scroll. Left: "SoftSolutionsAI" wordmark in Ink, Space Grotesk 600 18px. Center: 5 links (Work, Services, Process, AI, FAQ) in Graphite 14px. Right: ghost pill "Samples" (1px Hair border, Ink text) and Ink-filled pill "Start on WhatsApp" (Paper text, 14px weight 500, 10px × 18px padding). Phone: wordmark + "Menu" pill opening a full-height sheet.

### Primary Button (Ink Pill)
**Role:** The one primary action — "Start on WhatsApp", "Show me →".
Ink background, Paper text, fully round, 12px × 20px, Space Grotesk 15px weight 500, trailing arrow. Hover: background lifts to #26243a. Never use Accent as a button fill.

### Ghost Pill
**Role:** Secondary action — "Samples", "Call now", "See it in 60 seconds".
Transparent, 1px Hair border, Ink text, fully round.

### Hero Prompt Card
**Role:** The hero's interactive centrepiece.
Paper card, 1px Hair border, 20px radius, soft ring shadow (0 1px 2px rgba(15,14,23,.04), 0 12px 32px rgba(15,14,23,.06)), max-width 560px, 20px padding. Top: Space Mono eyebrow "WHAT DO YOU NEED BUILT?". Middle: typewriter line in Ink 18px with a blinking caret, cycling prompts. Bottom row: ghost "▶ See it in 60 seconds" left, 5-dot pager (active dot is a 16px Ink capsule), Ink pill "Show me →" right.

### Demo Clip Strip
**Role:** Row of 5 short demo clips under the hero, one per prompt.
Five 24px-radius media cards in a row aligned to the bottom; the active one is taller and has a 2px Accent outline offset 3px; others at 70% opacity. Each has a Space Mono label chip at bottom-left ("RESTAURANT POS").

### Visual-first Bento Tile
**Role:** Services grid — each tile shows a tiny working UI of what we build.
Stone background, 24px radius, no border, no shadow, 24px padding. Top 60–70%: a live product mini-UI (built in the product-mock palette, on Paper sub-cards with 14px radius) that fades into the tile with a bottom mask. Bottom-left: Space Mono label ("SVC-01"), H3 title in Ink, one line of Graphite. Hover: text block lifts 8px and a "See the demo →" link in Accent Ink appears; a soft radial spotlight (Accent at 8% opacity) follows the cursor. Grid: 3 columns, fixed row height 22rem, the hero tile spans 2×2, at most two tile sizes.

### Peek Carousel Card
**Role:** Phone version of multi-card rows (demo clips, services beyond the hero tile).
Portrait 4:5 card, 24px radius, 80% of the viewport wide so the next card peeks; native scroll-snap; counter "2 / 7" in Space Mono and dots below.

### Divided Grid Cell
**Role:** Text-only facts (proof numbers, ownership claims).
No boxes: cells separated by 1px Hair lines only. Big number or icon, then title, then one Graphite line.

### Process Tabs
**Role:** Six-step "How we work" switcher.
Six equal columns; each tab = 2px top line (Hair; Ink when active, with an Accent progress fill that runs 6s) + Space Mono number + label. Below: a 24px-radius framed product mock on Stone with a phone mock overlapping its bottom-right. Phone: becomes an accordion; the open step holds its mock.

### Night Band
**Role:** Dark section for the scroll-pinned "Watch a product get built" scene and "You own every layer".
Night background full-bleed, Paper text, Mute at #8f8bb0 for secondary, Night 2 notification cards with 14px radius and 1px rgba(255,255,255,.12) border, Accent counter card, Signal for the current stage in a 6-segment rail.

### Product Mock Frame
**Role:** All dashboards, phones and receipts.
Desktop app: Paper window, ui-line borders, left sidebar on ui-panel, cards with 12px radius, Space Grotesk at 13–14px. Phone: 40px-radius device, 6px Ink bezel, status bar. Content is believable Indian SMB data (₹ amounts, Indian names, UPI, GST), never lorem ipsum.

### Footer
**Role:** Curtain footer revealed under the last section on desktop.
Paper, 4 link columns in Graphite 14px with Space Mono headings, then a giant "SoftSolutionsAI" wordmark spanning the width in Stone 2 with a subtle image clipped into the letters.

## Do's and Don'ts

### Do
- Keep one accent: Indigo marks only what is active, selected or in progress.
- Show real product UI in every feature tile; let the visual carry the card.
- Use two-tone headlines (Ink / Mute) and Space Mono eyebrows.
- Separate surfaces with Paper vs Stone and 1px Hair lines.
- Keep tiles in a row the same height; use at most two tile sizes per grid.
- On phones, turn grids into a peek carousel, accordion or scroll stack instead of stacking more than three tall cards.
- Use ₹, Indian names and Indian business contexts in mock data.

### Don't
- Don't use gradients on text, glows, neon, or purple-to-pink gradient backgrounds.
- Don't fill buttons with the Accent; primary buttons are Ink.
- Don't use drop shadows for card elevation (only the hero prompt card and floating mock snippets get a soft ring shadow).
- Don't use emoji, stock 3D blobs, or generic icon-grid feature cards.
- Don't mix border radii within one group.
- Don't invent testimonials, client logos or metrics.

## Surfaces
Paper (page) → Stone (tiles, bands) → Stone 2 (insets) → Paper again for mock sub-cards on Stone. Night and Night 2 for the two dark bands.

## Elevation
Flat. Depth comes from surface contrast and Hair lines. Exceptions: hero prompt card and floating mock snippets use one soft ring shadow (0 1px 2px rgba(15,14,23,.04), 0 12px 32px rgba(15,14,23,.06)).

## Imagery
Screen-captured or hand-built product UI from our own demos (School ERP, Restaurant POS, E-commerce, Core banking, AI tools). Photography, when used, is real work or team photography with a dark overlay on the CTA card. No stock illustrations.

## Layout
12-column grid in a 1280px shell. Hero centered; section headers left-aligned two-tone H2 with a short Graphite paragraph right-aligned on the same baseline. Desktop bento 3 columns; tablet 2; phone 1 hero tile + peek carousel.

## Agent Prompt Guide
"Light, calm, engineered marketing page for a custom-software studio. White page, warm grey (#f4f3f0) tiles with 24px radius and no shadows, near-black ink (#0f0e17), body text #5b5868, second headline line in #8d8a99. One indigo accent #7c6cff only on active states. Space Grotesk 500 headlines with tight tracking, Space Mono uppercase eyebrows. Fully round ink pill buttons. Every feature card contains a realistic mini product UI with Indian business data."

## Similar Brands
Civion (structure and calm), Linear (precision), Vercel (typeset restraint), Brex (single accent discipline).

## Quick Start

### CSS Custom Properties
```css
:root {
  --color-paper: #ffffff; --color-stone: #f4f3f0; --color-stone-2: #ebeae5;
  --color-hair: rgba(15,14,23,.10); --color-ink: #0f0e17; --color-graphite: #5b5868;
  --color-mute: #8d8a99; --color-night: #14122b; --color-night-2: #1d1a3a;
  --color-accent: #7c6cff; --color-accent-ink: #5b4bdb; --color-accent-wash: #efecff;
  --color-signal: #ef9f27;
  --font-sans: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Space Mono", ui-monospace, monospace;
  --radius-tile: 24px; --radius-panel: 14px; --radius-pill: 9999px;
  --ease-out-expo: cubic-bezier(.16,1,.3,1);
}
```

### Tailwind v4
```css
@theme {
  --color-paper: #ffffff; --color-stone: #f4f3f0; --color-stone-2: #ebeae5;
  --color-hair: rgb(15 14 23 / 0.10); --color-ink: #0f0e17; --color-graphite: #5b5868;
  --color-mute: #8d8a99; --color-night: #14122b; --color-night-2: #1d1a3a;
  --color-accent: #7c6cff; --color-accent-ink: #5b4bdb; --color-accent-wash: #efecff;
  --color-signal: #ef9f27;
  --font-sans: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Space Mono", ui-monospace, monospace;
  --radius-tile: 24px; --radius-panel: 14px;
  --ease-out-expo: cubic-bezier(.16,1,.3,1);
}
```
