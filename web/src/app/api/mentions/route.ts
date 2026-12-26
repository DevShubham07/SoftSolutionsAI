import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { listAssignableUsers, listIssueRefs } from "@/lib/client-storage";
import { isStaff } from "@/lib/roles";

/** What "@" can offer: issues on the user's own boards and, for staff, the team (names only, no emails). */
export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  try {
    const [issues, users] = await Promise.all([listIssueRefs(session), isStaff(session.role) ? listAssignableUsers() : []]);
    const people = users.filter((u) => isStaff(u.role)).map(({ id, name, role }) => ({ id, name, role }));
    return NextResponse.json({ people, issues });
  } catch (err) {
    console.error("mentions GET failed", err);
    return NextResponse.json({ error: "Couldn't load people and issues" }, { status: 500 });
  }
}
