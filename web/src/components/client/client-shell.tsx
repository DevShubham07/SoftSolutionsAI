"use client";

import { Inter } from "next/font/google";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export function ClientShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isWorkspace =
    pathname?.startsWith("/client/board") ||
    pathname?.startsWith("/client/admin") ||
    pathname?.startsWith("/client/profile") ||
    pathname?.startsWith("/client/docs");

  return (
    <div
      className={
        isWorkspace
          ? `${inter.className} min-h-screen bg-[#FAFAFA] text-[#09090B] antialiased selection:bg-[#18181B] selection:text-white`
          : "min-h-screen bg-paper pt-20 text-ink md:pt-14"
      }
    >
      {children}
    </div>
  );
}
