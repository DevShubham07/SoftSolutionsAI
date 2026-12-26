import { getSessionFromCookies } from "@/lib/client-auth";

/** Without a host: the server may know itself by another name than the browser does. */
const redirectTo = (path: string) => new Response(null, { status: 307, headers: { Location: path } });

/**
 * Docs open inside the admin console or the board page, so the sidebar and header stay put.
 * Links to /client/docs (shared pages, the Claude connector) are sent on to the right one.
 */
export async function GET(request: Request) {
  const { search, searchParams } = new URL(request.url);
  const session = await getSessionFromCookies();
  if (!session) return redirectTo(`/client?next=${encodeURIComponent(`/client/docs${search}`)}`);
  const params = new URLSearchParams(session.role === "admin" ? { tab: "docs" } : { view: "docs" });
  for (const key of ["page", "space"]) {
    const value = searchParams.get(key);
    if (value) params.set(key, value);
  }
  return redirectTo(`${session.role === "admin" ? "/client/admin" : "/client/board"}?${params}`);
}
