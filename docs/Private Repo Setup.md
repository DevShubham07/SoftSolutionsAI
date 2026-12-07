# Private GitHub Repo Setup — Client Boards

Per the PRD, all client board data (`boards/<boardId>.json`) and user accounts (`users.json`) live in a **separate private GitHub repository** so the public website repository never contains client data or password hashes.

---

## Where Board Data Is Stored

| Mode | Trigger | Users File | Board Files |
| :--- | :--- | :--- | :--- |
| **Local Dev (Default)** | `GITHUB_TOKEN` / `GITHUB_DATA_REPO` not set | `web/.local-data/users.json` | `web/.local-data/boards/<boardId>.json` |
| **Private GitHub Repo (Production)** | `GITHUB_TOKEN` & `GITHUB_DATA_REPO` are set | `<private-repo>/users.json` | `<private-repo>/boards/<boardId>.json` |

Implemented in [web/src/lib/client-storage.ts](../web/src/lib/client-storage.ts).

---

## Step 1: Create the Private GitHub Repository

1. Go to GitHub and create a new **Private** repository, for example:
   `DevShubham07/softsolutions-client-boards`
2. Initialize it with a `main` branch (you can add a blank `README.md` on creation).

---

## Step 2: Add Initial `users.json` (Optional)

- **For Clients:** New clients who sign up at `/client/signup` are automatically added to `users.json` and get their own `boards/<boardId>.json` created via commit.
- **For Team Admin:** Create `users.json` in the root of your private repo so your team can log in and manage all boards.

Generate a salted `scrypt` password hash (matching `web/src/lib/client-auth.ts`) by running this in your terminal inside `web/`:

```bash
node -e 'const c=require("crypto");const s=c.randomBytes(16).toString("hex");const h=c.scryptSync("YOUR_ADMIN_PASSWORD",s,64).toString("hex");console.log(JSON.stringify({salt:s,passwordHash:h},null,2));'
```

Then commit `users.json` to the private repo:

```json
{
  "users": [
    {
      "id": "usr_admin_1",
      "email": "admin@softsolutionsai.com",
      "name": "Name (Team)",
      "role": "admin",
      "boardId": null,
      "salt": "<PASTE_SALT_HERE>",
      "passwordHash": "<PASTE_HASH_HERE>",
      "active": true,
      "createdAt": "2026-12-07T00:00:00.000Z"
    }
  ]
}
```

---

## Step 3: Create a Fine-Grained GitHub Personal Access Token (PAT)

1. Open GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access:** Select **Only select repositories** → choose `softsolutions-client-boards`.
3. **Permissions → Repository permissions:**
   - **Contents:** `Read and write`
   - Leave everything else as `No access`.
4. Copy the generated token (`github_pat_...`).

---

## Step 4: Configure Environment Variables

### Option A: Vercel (Production & Preview)
In your Vercel project → **Settings → Environment Variables**, add:

| Variable | Value |
| :--- | :--- |
| `GITHUB_TOKEN` | Your fine-grained PAT (`github_pat_...`) |
| `GITHUB_DATA_REPO` | `DevShubham07/softsolutions-client-boards` *(your `owner/repo`)* |
| `GITHUB_DATA_BRANCH` | `main` |
| `AUTH_SECRET` | Random 32+ byte hex string (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |

Redeploy Vercel after saving.

### Option B: Local Testing Against the Private Repo
Create `web/.env.local` (already gitignored) with the same 4 variables:

```env
GITHUB_TOKEN=github_pat_...
GITHUB_DATA_REPO=DevShubham07/softsolutions-client-boards
GITHUB_DATA_BRANCH=main
AUTH_SECRET=replace-with-a-64-char-random-hex-string
```

Restart `npm run dev` inside `web/`.

---

## Step 5: Verify

1. Sign up a test client at `/client/signup` or log in as admin at `/client` and add a card or comment.
2. Open your private GitHub repository (`softsolutions-client-boards`) and check the commit history:
   - You should see `users.json` updated and `boards/<boardId>.json` created/updated with descriptive commit messages for every card, move, comment, and archive action.
