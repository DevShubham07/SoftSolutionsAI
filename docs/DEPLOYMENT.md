# SoftSolutionsAI — Deployment & Handover Guide

Step-by-step setup guide for deploying **SoftSolutionsAI** (`web/`) to production on **Vercel** with **MongoDB Atlas**, and **Telegram notifications** (in-app bell notifications work with no extra setup).

---

## Quick Handover Checklist

- [ ] **MongoDB Atlas** cluster & database user ready (`MONGODB_URI`, `MONGODB_DB=softsolutionsai`)
- [ ] **Vercel** project imported with Root Directory set to `web`
- [ ] **Environment Variables** added in Vercel (Required + optional notifications)
- [ ] **First Admin Account** promoted in MongoDB (`users` collection → `role: "admin"`)
- [ ] **Telegram Production Bot** created via `@BotFather` & webhook registered
- [ ] **Email (SMTP)** configured in Vercel (optional — Resend, Brevo, Zoho, or Gmail App Password)
- [ ] **Post-Deploy Verification** completed (Login, Board/Admin Console, Telegram & Email **Send test**)

---

## 1. Database Setup (MongoDB Atlas)

All users, boards, tasks, comments, and audit history are stored in MongoDB (`users` and `boards` collections — created automatically on first use).

1. Open your **MongoDB Atlas** project → **Database Access** → create/verify a database user with read/write permissions.
2. Go to **Network Access** → allow your deployment IP range (for Vercel serverless functions without static IPs, allow `0.0.0.0/0` or configure Vercel Static IPs).
3. Copy the connection string (`mongodb+srv://...` or direct `mongodb://...` seedlist) for `MONGODB_URI`.
4. Set `MONGODB_DB=softsolutionsai` (default).

> **Note:** On restricted networks where SRV DNS (`_mongodb._tcp...`) is blocked, use the standard non-SRV seedlist connection string (`mongodb://...`) from Atlas.

---

## 2. Vercel Deployment

1. Import the GitHub repository in **Vercel**.
2. Set **Root Directory** to `web` (Framework Preset: **Next.js**).
3. Add the environment variables below under **Project Settings → Environment Variables** (reference: [`web/.env.example`](../web/.env.example)):

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `MONGODB_DB` | Yes | Database name (`softsolutionsai`) |
| `AUTH_SECRET` | Yes | 32+ byte random hex string for signing `HttpOnly` session cookies |
| `APP_URL` | Recommended | Live HTTPS URL (e.g. `https://softsolutionsai.com`), used for **Open issue** links in notifications |
| `TELEGRAM_BOT_TOKEN` | Optional | Bot token from `@BotFather` |
| `TELEGRAM_BOT_USERNAME` | Optional | Bot username without `@` (e.g. `SoftSolutionAibot`) |
| `TELEGRAM_WEBHOOK_SECRET` | Optional* | Random secret verifying Telegram webhook requests (*required if Telegram is enabled) |
| `SMTP_HOST` | Optional | SMTP server host (e.g. `smtp.resend.com`, `smtp.gmail.com`, or `smtp.ethereal.email`) |
| `SMTP_PORT` | Optional | SMTP port (`587` for STARTTLS, `465` for SSL/TLS; defaults to `587`) |
| `SMTP_USER` | Optional | SMTP username / login email |
| `SMTP_PASS` | Optional | SMTP password or API key / app password |
| `SMTP_FROM` | Optional | Sender header (e.g. `"SoftSolutionsAI <no-reply@softsolutionsai.com>"`) |
| `SMTP_SECURE` | Optional | `"true"` or `"false"` (auto-detected as `true` when `SMTP_PORT=465`) |

Generate `AUTH_SECRET` and `TELEGRAM_WEBHOOK_SECRET` locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

4. Click **Deploy** (or trigger a **Redeploy** whenever environment variables are changed).

---

## 3. Create the First Admin Account

1. Open `https://your-domain.com/client/signup` and sign up normally (new accounts default to `role: "client"`).
2. In **MongoDB Atlas → Browse Collections → `softsolutionsai` → `users`**, find that user document and update:
   ```json
   { "role": "admin" }
   ```
3. Sign out and sign back in — `/client` will now redirect to the **Admin Console** (`/client/admin`).

---

## 4. Telegram Bot Setup (Production)

1. Open Telegram and message **`@BotFather`** → send `/newbot` and follow the prompts to create your production bot.
2. Copy the bot **token** into `TELEGRAM_BOT_TOKEN` and the **username** (without `@`) into `TELEGRAM_BOT_USERNAME` in Vercel, along with `TELEGRAM_WEBHOOK_SECRET`, then **redeploy**.
3. Register the webhook **once** against your live HTTPS domain (replace `<TOKEN>`, `<SECRET>`, and `https://your-domain.com`):

   ```bash
   curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url":"https://your-domain.com/api/telegram/webhook","secret_token":"<SECRET>"}'
   ```

4. Confirm it is active:

   ```bash
   curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
   ```
   Verify `"url"` is `https://your-domain.com/api/telegram/webhook` and there is no `last_error_message`.

### Testing Telegram Locally (`http://localhost:3000`)

Telegram cannot send webhooks directly to `localhost`. To test locally:
- Either run an HTTPS tunnel (`npx cloudflared tunnel --url http://localhost:3000`) and point `setWebhook` to `https://<tunnel-host>/api/telegram/webhook`,
- Or delete the webhook (`deleteWebhook`) and poll `getUpdates`, forwarding each update to `http://localhost:3000/api/telegram/webhook` with header `x-telegram-bot-api-secret-token`.

---

## 5. Email (SMTP) Setup (Optional)

Board notifications (issue created by a client, assigned, status moved, comments, replies, and `@mentions`) can also be delivered by email whenever `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS` are configured. If omitted, email delivery is skipped silently while in-app and Telegram notifications continue to work.

### Option A: Production Email
1. Choose an SMTP provider:
   - **Resend:** `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=587`, `SMTP_USER=resend`, `SMTP_PASS=<RESEND_API_KEY>`
   - **Brevo:** `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_USER=<BREVO_LOGIN>`, `SMTP_PASS=<SMTP_KEY>`
   - **Gmail (App Password):** Enable 2-Step Verification → create an App Password → `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=<GMAIL>`, `SMTP_PASS=<16_CHAR_APP_PASSWORD>`
2. Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` to **Vercel → Project Settings → Environment Variables** (or `web/.env.local` for local dev), then redeploy / restart `npm run dev`.

### Option B: Local Testing (Ethereal Email — no real emails sent)
1. Go to https://ethereal.email/create (one click, no signup) to generate a temporary SMTP account.
2. Put those credentials into `web/.env.local` and restart `npm run dev`:
   ```env
   SMTP_HOST=smtp.ethereal.email
   SMTP_PORT=587
   SMTP_USER=<ethereal_username>
   SMTP_PASS=<ethereal_password>
   SMTP_FROM="SoftSolutionsAI <ethereal_username>"
   ```
3. Click your name in the top-right corner (**Profile** → `/client/profile`) or the **Bell** icon → click **Send test**.
4. Ethereal catches every outgoing email safely—click **Open Ethereal email preview** in the UI banner (or check **Messages** on Ethereal) to inspect the rendered email. Users can also pause/resume email notifications anytime from their **Profile** or the **Bell** menu.

---

## 6. Post-Deploy Verification

1. **Auth & Persistence:** Sign up / sign in at `/client`, create a task, refresh the page, and confirm data persists in MongoDB.
2. **Admin Console:** Sign in as Admin at `/client/admin` and verify **Dashboard**, **All boards**, **Clients**, **All issues**, and **Team & access**.
3. **Telegram Notifications:**
   - Click the **Notifications** bell icon → **Connect Telegram** → press **Start** in Telegram.
   - Click **Send test** in the Notifications popover to confirm delivery.
   - Create an issue as a client (notifies linked admins) and assign/move/comment on an issue (notifies the linked assignee).

---

## 7. Claude MCP Integration (Optional)

The app exposes a built-in Remote MCP endpoint at **`https://your-domain.com/api/mcp`** (`POST` JSON-RPC 2.0) with tools to list boards, read tasks/comments, create tasks, move task statuses, and post comments.

1. Sign in to the portal (`/client/board` or `/client/admin`) and click **Claude MCP** in the top bar.
2. Click **Generate token** to create a personal API token (stored as a SHA-256 hash in MongoDB `api_tokens`).
3. Copy either the **Claude Code** command or the **Claude Desktop** JSON snippet shown in the modal.

## 8. Security & Handover Notes

- Never commit `web/.env.local` (already ignored by `.gitignore`).
- Before final handover, rotate any test credentials (`MONGODB_URI` password, `AUTH_SECRET`, and test `TELEGRAM_BOT_TOKEN`) and use a dedicated production bot in Vercel.
