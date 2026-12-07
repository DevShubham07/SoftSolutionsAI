# SoftSolutionsAI

Main repository for **SoftSolutionsAI** (`www.softsolutionsai.com`).

## Repository Structure

- **`web/`** — Active **Next.js 16** (React 19, Tailwind CSS v4) web application deployed to Vercel, including the **Client Boards** portal (`/client`, `/client/signup`, `/client/board`, and `/api/*`).
- **`Client-Boards/`** — PRD, implementation plan, and work tracker for the Trello-style Client Boards feature.
- **`docs/`** — Design tokens (`DESIGN.md`) and revamp notes.
- **`_legacy/`** — Archived static HTML site, Claude Design prototype (`project/`), sample pages, Python build/SEO scripts, and older handoff notes (kept for reference).

## Running Locally

```bash
cd web
npm install
npm run dev
```

The app runs at `http://localhost:3000`:
- Homepage: `http://localhost:3000/`
- Client Login: `http://localhost:3000/client`
- Client Sign Up: `http://localhost:3000/client/signup`
- Client Board: `http://localhost:3000/client/board`

### Client Boards Storage
- **Local dev (default):** Stores `users.json` and `boards/<boardId>.json` in `web/.local-data/` (gitignored). Sign up at `/client/signup` to create a local test board.
- **Production (GitHub private repo):** Set `GITHUB_TOKEN`, `GITHUB_DATA_REPO`, `GITHUB_DATA_BRANCH`, and `AUTH_SECRET` in Vercel (or `web/.env.local`) to persist all boards and users as commits in your private data repository.
