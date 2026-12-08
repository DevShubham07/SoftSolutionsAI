import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClientShell } from "@/components/client/client-shell";

export const metadata: Metadata = {
  title: "Client Portal",
  robots: { index: false, follow: false },
};

export default function ClientLayout({ children }: { children: ReactNode }) {
  return <ClientShell>{children}</ClientShell>;
}
