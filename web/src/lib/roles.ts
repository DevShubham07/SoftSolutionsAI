/**
 * Portal roles. Safe to import from client components (no server deps).
 *  - admin:  the whole console: every board, users, settings.
 *  - member: internal team (marketing, design, devs…). Sees only the boards they're added to,
 *            but works on them as staff: can move/edit locked issues, archive, set client access.
 *  - client: a customer. Only their own boards, and only what the team leaves editable.
 */
export type UserRole = "admin" | "member" | "client";

export const USER_ROLES: readonly UserRole[] = ["admin", "member", "client"];

export function isUserRole(value: unknown): value is UserRole {
  return value === "admin" || value === "member" || value === "client";
}

/** Internal staff (admin or team member): issue-level permissions beyond a client's. */
export function isStaff(role: string | null | undefined): boolean {
  return role === "admin" || role === "member";
}

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  member: "Team",
  client: "Client",
};

/** "Admin" / "Team" / "Client" for any stored role (unknown values read as Client). */
export function roleLabel(role: string | null | undefined): string {
  return isUserRole(role) ? ROLE_LABEL[role] : ROLE_LABEL.client;
}

const ROLE_GROUP_LABEL: Record<UserRole, string> = {
  admin: "Admins",
  member: "Team",
  client: "Clients",
};

/** People split into Admins, Team, Clients (empty groups left out), e.g. for <optgroup>s. */
export function groupByRole<T extends { role: string }>(people: T[]): { role: UserRole; label: string; people: T[] }[] {
  return USER_ROLES.map((role) => ({
    role,
    label: ROLE_GROUP_LABEL[role],
    people: people.filter((p) => (isUserRole(p.role) ? p.role : "client") === role),
  })).filter((g) => g.people.length > 0);
}
