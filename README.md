# SoftSolutionsAI

Main repository for **SoftSolutionsAI** (`www.softsolutionsai.com`).

## Repository Structure

- **`web/`** — Active **Next.js 16** (React 19, Tailwind CSS v4) web application deployed to Vercel, including the **Client Boards** & **Admin Console** (`/client`, `/client/signup`, `/client/board`, `/client/admin`, and `/api/*`).
- **`docs/`** — Design tokens (`DESIGN.md`) and revamp notes.
- **`_legacy/`** — Archived static HTML site, Claude Design prototype, sample pages, Python build/SEO scripts, and older handoff notes (kept for reference).

## Running Locally

```bash
cd web
npm install
cp .env.example .env.local
# Fill in MONGODB_URI, MONGODB_DB, and AUTH_SECRET in web/.env.local
npm run dev
```

## Client Boards & Admin Console

All user accounts, boards, cards, comments, worklogs, and audit history are stored directly in **MongoDB** (`users` and `boards` collections, default database `softsolutionsai`), with `scrypt` password hashing and HMAC-SHA256 signed `HttpOnly` session cookies (`ss_client_session`).

### Key Features
- **Docked Jira-Style Workspace:** Full-screen board (`/client/board`) and admin console (`/client/admin`) with sticky left sidebar (`Kanban board`, `Issues` split-view, `Reports`, quick filters) and global search.
- **Drag & Drop + Bulk Column Moves:** Both clients and admins can drag individual tasks across/within columns or use the `Move all` handle to move an entire list at once.
- **Custom Lists:** Create, double-click to rename, or delete custom lists (tasks in a deleted custom list are safely moved to the first remaining list).
- **Task Assignment & Named Due Dates:** Assign tasks to team/client members and attach named due-date milestones (e.g., `Milestone`, `UAT`, `Launch`, or custom text).
- **Permissions & Deletion:**
  - Admins can toggle **Allow client to modify** on any task to lock it for clients (view & comment only).
  - Tasks created by a client can be deleted by both admins and clients; admin-created tasks can only be deleted or archived by admins.
- **4-Tab Activity Feed:** Ticket detail modal and dashboard Activity panel with `All`, `Comments`, `History`, and `Work log` tabs plus `Newest first / Oldest first` sorting.
- **Deep-Link Sharing:** Share direct links to any task/ticket (`?boardId=&cardId=`) or specific comment (`?boardId=&cardId=&commentId=`).
- **Admin Console (`/client/admin`):** Dashboard KPIs, Combined All-Companies Kanban Board, Projects directory, filterable cross-board Issues table, and Teams list.

## Environment Variables (Local & Vercel)

Configure these in `web/.env.local` (for local dev) and in **Vercel Project Settings → Environment Variables** (see [web/.env.example](web/.env.example)):

- `MONGODB_URI`, `MONGODB_DB`, `AUTH_SECRET` — Required database & session signing config
- `APP_URL` — Public HTTPS URL of the site (used for **Open issue** links in notifications)
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` — Optional Telegram notifications
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` — Optional SMTP email notifications

## Production Deployment & Handover

For full step-by-step instructions (MongoDB Atlas, Vercel deployment, creating the first Admin account, Telegram webhook setup, and post-deploy verification), see **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.
