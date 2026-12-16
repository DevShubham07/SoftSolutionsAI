"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/site";

type FooterLink = { label: string; href: string };

// Only real destinations: in-page sections, the samples page, live client sites, contact and socials.
const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Services", href: "/#services" },
      { label: "How we work", href: "/#process" },
      { label: "AI", href: "/#ai" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Work",
    links: [
      { label: "All samples", href: "/samples" },
      { label: "Uptownie", href: "https://uptownie.com/" },
      { label: "DhanBoost", href: "https://dhanboost.com/" },
      { label: "Swashaa", href: "https://www.swashaa.com/" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: "WhatsApp", href: SITE.whatsapp },
      { label: SITE.phoneDisplay, href: SITE.phone },
      { label: "Email", href: `mailto:${SITE.email}` },
    ],
  },
  {
    title: "Follow",
    links: [
      { label: "X", href: "https://x.com/SoftSolutionsAI" },
      { label: "Instagram", href: "https://www.instagram.com/softsolutions.ai" },
      { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61591902207578" },
    ],
  },
];

/**
 * Curtain footer. On tall-enough desktop viewports it is sticky at the bottom and sits under <main> (z-10),
 * so the page lifts off it. On phones and short screens it is a plain static footer.
 */
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith("/client")) {
    return null;
  }

  return (
    <footer className="relative z-0 overflow-hidden bg-paper [@media(min-width:768px)_and_(min-height:680px)]:sticky [@media(min-width:768px)_and_(min-height:680px)]:bottom-0">
      <div className="shell pt-16 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_2fr]">
          <div className="max-w-xs">
            <p className="text-[18px] font-semibold tracking-[-0.02em] text-ink">SoftSolutionsAI</p>
            <p className="mt-3 text-sm leading-relaxed text-graphite">
              Custom software and AI automation for Indian businesses. Talk to an engineer, not a sales team.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h2 className="t-eyebrow text-mute">{col.title}</h2>
                <ul className="mt-3">
                  {col.links.map((l) => {
                    const external = l.href.startsWith("http");
                    return (
                      <li key={l.href}>
                        <Link
                          href={l.href}
                          {...(external ? { target: "_blank", rel: "noopener" } : {})}
                          className="inline-flex min-h-11 items-center text-sm text-graphite transition-colors hover:text-ink md:min-h-9"
                        >
                          {l.label}
                          {external && <span className="sr-only"> (opens in a new tab)</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-hair pt-6 font-mono text-[12px] leading-relaxed text-mute md:flex-row md:justify-between">
          <p>© 2026 SoftSolutionsAI — talk to an engineer, not a sales team.</p>
          <p>A brand of LABHFORCE SOLUTION PRIVATE LIMITED · GSTIN 06AAGCL4957L1Z0</p>
        </div>
      </div>

      {/* A photo from the Solène build (marble + eucalyptus) clipped into the letters, washed 80% with Stone 2 so it
          reads as texture. Not a UI screenshot: its text and buttons turn into noise inside the glyphs. */}
      <Wordmark />
    </footer>
  );
}

/**
 * Rises into place while the footer is uncovered, and the photo inside the letters slides (parallax texture).
 * The footer is sticky under <main>, so its own box never moves on screen: progress comes from page scroll over
 * the last footer-height of the page, which is exactly the reveal (and, on phones, the footer scrolling in).
 */
function Wordmark() {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotionSafe();
  const { scrollY } = useScroll();
  const range = useRef<[number, number]>([0, 1]);
  useEffect(() => {
    const measure = () => {
      const footer = ref.current?.closest("footer");
      if (!footer) return;
      const end = document.documentElement.scrollHeight - window.innerHeight;
      range.current = [Math.max(0, end - footer.offsetHeight), Math.max(1, end)];
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.documentElement);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const p = useTransform(scrollY, (v) => {
    const [a, b] = range.current;
    return Math.min(1, Math.max(0, (v - a) / (b - a)));
  });
  const y = useTransform(p, [0, 1], [48, 0]);
  const bgY = useTransform(p, [0, 1], ["50% 40%", "50% 8%"]);
  return (
    <motion.p
      ref={ref}
      aria-hidden
      style={reduce ? { y: 0, backgroundPosition: "50% 8%" } : { y, backgroundPosition: bgY }}
      className="mt-6 bg-[linear-gradient(rgb(235_234_229/0.8),rgb(235_234_229/0.8)),url(/samples/sites/assets/swatch.jpg)] bg-cover bg-clip-text bg-[position:50%_8%] pt-[0.04em] text-center text-[13.6vw] leading-[0.8] font-medium tracking-[-0.055em] whitespace-nowrap text-transparent select-none md:mt-10 min-[1376px]:text-[187px]"
      >
      SoftSolutionsAI
    </motion.p>
  );
}
