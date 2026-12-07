import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Client Portal",
  robots: { index: false, follow: false },
};

export default function ClientLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-[calc(100vh-140px)] bg-paper pt-20 text-ink md:pt-14">{children}</div>;
}
