"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function ClientShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isWorkspace =
    pathname?.startsWith("/client/board") || pathname?.startsWith("/client/admin");

  return (
    <div
      className={
        isWorkspace
          ? "min-h-screen bg-white text-ink"
          : "min-h-screen bg-paper pt-20 text-ink md:pt-14"
      }
    >
      {children}
    </div>
  );
}
