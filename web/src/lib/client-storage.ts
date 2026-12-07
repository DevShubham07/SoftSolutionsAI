import fs from "fs";
import path from "path";

export const LISTS = ["To do", "In progress", "In review", "Done"] as const;
export type BoardList = (typeof LISTS)[number];

export interface CardComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "admin" | "client";
  body: string;
  createdAt: string;
}

export interface CardHistory {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: "admin" | "client";
  action: string;
  details: string;
  timestamp: string;
}

export interface BoardCard {
  id: string;
  list: BoardList;
  position: number;
  title: string;
  description: string;
  dueDate: string | null;
  archived: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  comments: CardComment[];
  history: CardHistory[];
}

export interface BoardData {
  boardId: string;
  clientName: string;
  updatedAt: string;
  lists: readonly string[];
  cards: BoardCard[];
}

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "client";
  boardId: string | null;
  salt: string;
  passwordHash: string;
  active: boolean;
  createdAt: string;
}

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");

function useGitHubStorage(): boolean {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_DATA_REPO);
}

function getGitHubConfig() {
  return {
    token: process.env.GITHUB_TOKEN!,
    repo: process.env.GITHUB_DATA_REPO!,
    branch: process.env.GITHUB_DATA_BRANCH || "main",
  };
}

async function githubRequest(endpoint: string, options: RequestInit = {}) {
  const { token } = getGitHubConfig();
  return fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
}

function ensureLocalDataDirs() {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  const boardsDir = path.join(LOCAL_DATA_DIR, "boards");
  if (!fs.existsSync(boardsDir)) {
    fs.mkdirSync(boardsDir, { recursive: true });
  }
  const usersPath = path.join(LOCAL_DATA_DIR, "users.json");
  if (!fs.existsSync(usersPath)) {
    fs.writeFileSync(usersPath, JSON.stringify({ users: [] }, null, 2), "utf8");
  }
}

export async function readJson<T = unknown>(relPath: string): Promise<{ data: T | null; sha: string | null }> {
  if (!useGitHubStorage()) {
    ensureLocalDataDirs();
    const fullPath = path.join(LOCAL_DATA_DIR, relPath);
    if (!fs.existsSync(fullPath)) {
      return { data: null, sha: null };
    }
    const raw = fs.readFileSync(fullPath, "utf8");
    return { data: JSON.parse(raw) as T, sha: "local" };
  }

  const { repo, branch } = getGitHubConfig();
  const res = await githubRequest(
    `/repos/${repo}/contents/${encodeURIComponent(relPath).replace(/%2F/g, "/")}?ref=${encodeURIComponent(branch)}`
  );
  if (res.status === 404) {
    return { data: null, sha: null };
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub read failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { content: string; sha: string };
  const decoded = Buffer.from(json.content, "base64").toString("utf8");
  return { data: JSON.parse(decoded) as T, sha: json.sha };
}

export async function writeJson<T = unknown>(
  relPath: string,
  data: T,
  sha: string | null,
  commitMessage: string
) {
  if (!useGitHubStorage()) {
    ensureLocalDataDirs();
    const fullPath = path.join(LOCAL_DATA_DIR, relPath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), "utf8");
    return { ok: true };
  }

  const { repo, branch } = getGitHubConfig();
  const content = Buffer.from(JSON.stringify(data, null, 2), "utf8").toString("base64");
  const body: Record<string, string> = {
    message: commitMessage,
    content,
    branch,
  };
  if (sha) {
    body.sha = sha;
  }

  const res = await githubRequest(
    `/repos/${repo}/contents/${encodeURIComponent(relPath).replace(/%2F/g, "/")}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    }
  );

  if (res.status === 409) {
    const err = new Error("Conflict") as Error & { status?: number };
    err.status = 409;
    throw err;
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub write failed (${res.status}): ${text}`);
  }
  return res.json();
}

export async function updateJsonWithRetry<T = unknown>(
  relPath: string,
  mutator: (current: T | null) => T | Promise<T>,
  commitMessage: string
): Promise<T> {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { data, sha } = await readJson<T>(relPath);
    const updated = await mutator(data);
    try {
      await writeJson(relPath, updated, sha, commitMessage);
      return updated;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 409 && attempt < maxAttempts) {
        continue;
      }
      throw err;
    }
  }
  throw new Error("Max retries exceeded");
}
