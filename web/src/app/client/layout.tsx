import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { ClientShell } from "@/components/client/client-shell";

// The workspace (board/admin) uses Inter: a neutral, highly legible UI face for dense task screens.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Client Portal",
  robots: { index: false, follow: false },
};

export default function ClientLayout({ children }: { children: ReactNode }) {
  return (
    <div className={inter.variable}>
      <Suspense fallback={children}>
        <ClientShell>{children}</ClientShell>
      </Suspense>
    </div>
  );
}
