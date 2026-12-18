import type { Metadata } from "next";
import type { ReactNode } from "react";

// The admin console is admin-only, so its tab title is fixed here (the shared /client layout says "Client Portal").
export const metadata: Metadata = {
  title: "Admin Console",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
