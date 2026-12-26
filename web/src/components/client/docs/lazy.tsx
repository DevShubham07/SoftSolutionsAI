"use client";

import dynamic from "next/dynamic";

const Loading = () => (
  <div className="space-y-4 py-8" aria-busy="true">
    <div className="h-7 w-72 max-w-full animate-pulse rounded bg-[#E4E4E7]" />
    <div className="h-40 animate-pulse rounded-lg bg-[#F4F4F5]" />
  </div>
);

/** The docs screens, kept out of the board and admin bundles. */
export const DocsWorkspace = dynamic(() => import("./workspace").then((m) => m.DocsWorkspace), { ssr: false, loading: Loading });

/** Fetches that code ahead of the first click on Docs. */
export const preloadDocs = () => void import("./workspace").catch(() => {});
