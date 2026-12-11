import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Space_Grotesk, Space_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SITE } from "@/lib/site";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"] });
const spaceMono = Space_Mono({ variable: "--font-space-mono", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Software Development Company in India | AI Automation Agency India",
    template: "%s — SoftSolutionsAI",
  },
  description: SITE.description,
  // Next prints the root as the bare origin (no "/"); for a root URL that is the same address (RFC 3986 §6.2.3).
  alternates: { canonical: "/" },
  icons: { icon: "/favicon.png" },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    url: SITE.url,
    images: [{ url: "/og-default.png", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

// Facts mirror the JSON-LD on the current index.html / samples.html. Add nothing that isn't already published there.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE.url}/#organization`,
      name: SITE.name,
      legalName: "LABHFORCE SOLUTION PRIVATE LIMITED",
      taxID: "06AAGCL4957L1Z0",
      url: `${SITE.url}/`,
      logo: { "@type": "ImageObject", url: `${SITE.url}/favicon.png`, width: 128, height: 128 },
      image: `${SITE.url}/og-default.png`,
      telephone: SITE.phoneDisplay,
      email: SITE.email,
      address: { "@type": "PostalAddress", addressCountry: "IN" },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        telephone: "+91-9258494901",
        email: SITE.email,
        url: "https://wa.me/919258494901",
        availableLanguage: ["English", "Hindi"],
      },
      sameAs: [
        "https://x.com/SoftSolutionsAI",
        "https://www.instagram.com/softsolutions.ai",
        "https://www.facebook.com/profile.php?id=61591902207578",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}/#website`,
      url: `${SITE.url}/`,
      name: SITE.name,
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE.url}/#organization` },
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${spaceGrotesk.variable} ${spaceMono.variable}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <Providers>
          <Suspense fallback={null}>
            <SiteHeader />
          </Suspense>
          {/* Curtain: <main> sits above the footer (z-10, opaque) and scrolls away to reveal it.
              The footer is position:sticky bottom-0, so it keeps its own height in flow — no measured margin needed. */}
          <main className="relative z-10 border-b border-hair bg-paper">{children}</main>
          <Suspense fallback={null}>
            <SiteFooter />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
