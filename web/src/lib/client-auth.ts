import crypto from "crypto";
import { cookies } from "next/headers";
import { getUserById } from "@/lib/client-storage";

export const COOKIE_NAME = "ss_client_session";
export const SESSION_TTL_SEC = 7 * 24 * 60 * 60; // 7 days

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
  exp: number;
}

const DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

function getSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
    throw new Error("AUTH_SECRET environment variable must be configured in production");
  }
  return DEV_EPHEMERAL_SECRET;
}

export function hashPassword(password: string, existingSalt?: string) {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const passwordHash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return { salt, passwordHash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function base64UrlEncode(str: string): string {
  return Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(str: string): string {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

export function signSession(user: {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member" | "client";
  boardId: string | null;
}): string {
  const payload: SessionUser = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    boardId: user.boardId || null,
    exp: Date.now() + SESSION_TTL_SEC * 1000,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${encoded}.${sig}`;
}

export function verifySession(token?: string | null): SessionUser | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encoded)) as SessionUser;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  const session = verifySession(token);
  if (!session) return null;

  const dbUser = await getUserById(session.userId);
  if (!dbUser || dbUser.active === false) {
    return null;
  }

  return {
    ...session,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    boardId: dbUser.boardId || null,
  };
}
