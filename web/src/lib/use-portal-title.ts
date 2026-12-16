"use client";

import { useEffect } from "react";

const SITE_SUFFIX = " — SoftSolutionsAI";

/** The portal a signed-in person is in, by role: what the browser tab should call it. */
export function portalTitle(role: string | null | undefined): string | null {
  if (role === "admin") return "Admin Console";
  if (role === "member") return "Team Workspace";
  if (role === "client") return "Client Portal";
  return null;
}

/**
 * Sets the browser tab title for pages shared by several roles (the static layout title can't know the role).
 * Does nothing until the role is known, so the layout's title shows while loading.
 */
export function usePortalTitle(role: string | null | undefined, detail?: string | null) {
  const portal = portalTitle(role);
  useEffect(() => {
    if (!portal) return;
    document.title = `${detail ? `${detail} · ` : ""}${portal}${SITE_SUFFIX}`;
  }, [portal, detail]);
}
