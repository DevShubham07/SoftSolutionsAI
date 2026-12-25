import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { boardsStamp, listBoardVersions } from "@/lib/client-storage";

/**
 * "Has anything changed?" Open pages ask this every few seconds, so it reads version numbers only.
 * People other than admins always get the stamp of their own boards, whatever they ask for.
 */
export async function GET(request: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  try {
    const boardId = new URL(request.url).searchParams.get("boardId")?.trim() || null;
    return NextResponse.json({ stamp: boardsStamp(await listBoardVersions(session, boardId)) });
  } catch (err) {
    console.error("Board changes error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
