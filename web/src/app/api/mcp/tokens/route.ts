import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { isStaff } from "@/lib/roles";
import {
  createApiTokenRecord,
  listUserApiTokens,
  revokeApiToken,
} from "@/lib/client-storage";

export async function GET(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!isStaff(session.role)) {
    return NextResponse.json({ error: "Admin or team access required" }, { status: 403 });
  }
  const tokens = await listUserApiTokens(session.userId);
  const origin = (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
  return NextResponse.json({
    mcpUrl: `${origin}/api/mcp`,
    tokens,
  });
}

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!isStaff(session.role)) {
    return NextResponse.json({ error: "Admin or team access required" }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { label?: string };
    const label = String(body.label || "Claude MCP").trim().slice(0, 50) || "Claude MCP";
    const rawToken = `ssai_${crypto.randomBytes(24).toString("hex")}`;
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const now = new Date().toISOString();

    const record = {
      id: `tok_${crypto.randomBytes(4).toString("hex")}`,
      userId: session.userId,
      label,
      prefix: rawToken.slice(0, 12),
      tokenHash,
      createdAt: now,
      lastUsedAt: null,
    };

    await createApiTokenRecord(record);
    const origin = (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, "");

    return NextResponse.json({
      token: rawToken,
      mcpUrl: `${origin}/api/mcp`,
      record: {
        id: record.id,
        label: record.label,
        prefix: record.prefix,
        createdAt: record.createdAt,
        lastUsedAt: null,
      },
    });
  } catch (err) {
    console.error("Create API token error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!isStaff(session.role)) {
    return NextResponse.json({ error: "Admin or team access required" }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    const tokenId = String(body.id || "").trim();
    if (!tokenId) {
      return NextResponse.json({ error: "Token id is required" }, { status: 400 });
    }
    await revokeApiToken(session.userId, tokenId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Revoke API token error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
