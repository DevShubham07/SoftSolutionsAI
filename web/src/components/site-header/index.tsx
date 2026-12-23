"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { useLenis } from "lenis/react";
import { Pill } from "@/components/ui/pill";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Fixed top bar. Phone: wordmark + "Menu" opening a native modal <dialog> (focus trap, Esc, focus return for free). */
export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const lenis = useLenis();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<"admin" | "member" | "client" | null>(null);

  const isWorkspace =
    pathname?.startsWith("/client/board") ||
    pathname?.startsWith("/client/admin") ||
    pathname?.startsWith("/client/profile") ||
    pathname?.startsWith("/client/docs");

  useEffect(() => {
    let active = true;
    fetch("/api/login", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active) {
          setLoggedIn(Boolean(data?.authenticated));
          setUserRole(data?.user?.role || null);
        }
      })
      .catch(() => {
        if (active) {
          setLoggedIn(false);
          setUserRole(null);
        }
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const dashboardHref = userRole === "admin" ? "/client/admin" : "/client/board";

  const isBoardPage = pathname.startsWith("/client/board");

  async function handleLogout() {
    setOpen(false);
    await fetch("/api/login", { method: "DELETE", credentials: "same-origin" });
    setLoggedIn(false);
    router.push("/client");
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Freeze page scroll while the mobile menu is open, and close on Esc or desktop resize.
  useEffect(() => {
    if (!open) return;
    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    wide.addEventListener("change", onWide);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      wide.removeEventListener("change", onWide);
      window.removeEventListener("keydown", onKey);
      lenis?.start();
    };
  }, [open, lenis]);

  // "/#faq" on the homepage: smooth-scroll in place instead of a router navigation.
  const onNav = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    setOpen(false);
    if (pathname !== "/" || !lenis) return;
    if (href === "/") {
      e.preventDefault();
      lenis.start();
      lenis.scrollTo(0);
    } else if (href.startsWith("/#")) {
      e.preventDefault();
      lenis.start(); // the sheet may still have it stopped this tick
      lenis.scrollTo(href.slice(1)); // clears the header via the global [id] scroll-margin-top
    }
  };

  const wordmark = (
    <Link
      href="/"
      onClick={(e) => onNav(e, "/")}
      className="-mx-2 inline-flex min-h-11 items-center rounded-full px-2 text-[18px] font-semibold tracking-[-0.02em] text-ink"
    >
      SoftSolutionsAI
    </Link>
  );

  if (isWorkspace) {
    return null;
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16">
      {/* Blur lives on a sibling layer: backdrop-filter on <header> would trap fixed descendants. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 border-b bg-paper/85 backdrop-blur-md transition-colors duration-300",
          scrolled ? "border-hair" : "border-transparent",
        )}
      />
      <div className="shell relative grid h-full grid-cols-[1fr_auto] items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
        <div>{wordmark}</div>

        {!isBoardPage ? (
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {SITE.nav.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={(e) => onNav(e, l.href)}
                    aria-current={pathname === l.href ? "page" : undefined}
                    className="inline-flex min-h-11 items-center rounded-full px-3.5 text-sm text-graphite transition-colors hover:text-ink aria-[current=page]:text-ink"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <div className="hidden lg:block" />
        )}

        <div className="flex items-center justify-end gap-2">
          {!loggedIn ? (
            <>
              <Pill href="/samples" variant="ghost" size="sm" className="hidden lg:inline-flex">
                Samples
              </Pill>
              <Pill href="/client" variant="ghost" size="sm" className="hidden md:inline-flex whitespace-nowrap">
                Login
              </Pill>
            </>
          ) : (
            <>
              {!isBoardPage && (
                <Pill href={dashboardHref} variant="ghost" size="sm" className="hidden md:inline-flex whitespace-nowrap">
                  Dashboard
                </Pill>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="hidden h-9 cursor-pointer items-center rounded-full border border-hair px-4 text-xs font-medium text-ink transition-colors hover:bg-stone md:inline-flex"
              >
                Log out
              </button>
            </>
          )}
          <Pill href={SITE.whatsapp} size="sm" className="hidden md:inline-flex whitespace-nowrap">
            Start on WhatsApp
          </Pill>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="site-menu"
            className="relative z-10 inline-flex h-11 cursor-pointer touch-manipulation items-center rounded-full border border-hair bg-paper px-[18px] text-sm font-medium text-ink transition-colors hover:bg-stone lg:hidden"
          >
            Menu
          </button>
        </div>
      </div>

      {open && (
        <div
          id="site-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-[100] h-dvh w-full bg-paper text-graphite lg:hidden"
        >
          <div className="flex h-full flex-col">
            <div className="shell flex h-16 shrink-0 items-center justify-between">
              {wordmark}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 cursor-pointer items-center rounded-full border border-hair px-[18px] text-sm font-medium text-ink transition-colors hover:bg-stone"
              >
                Close
              </button>
            </div>

          <nav aria-label="Main" className="shell mt-6 flex-1 overflow-y-auto">
            <ul className="border-t border-hair">
              {SITE.nav.map((l) => (
                <li key={l.href} className="border-b border-hair">
                  <Link
                    href={l.href}
                    onClick={(e) => onNav(e, l.href)}
                    aria-current={pathname === l.href ? "page" : undefined}
                    className="flex min-h-16 items-center justify-between text-[28px] font-medium tracking-[-0.03em] text-ink"
                  >
                    {l.label}
                    <span aria-hidden className="text-mute">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="shell flex shrink-0 flex-col gap-3 pt-6 pb-[max(24px,env(safe-area-inset-bottom))]">
            {!loggedIn ? (
              <Pill href="/client" variant="ghost" onClick={() => setOpen(false)} className="justify-center">
                Client Login
              </Pill>
            ) : (
              <>
                {!isBoardPage && (
                  <Pill href={dashboardHref} variant="ghost" onClick={() => setOpen(false)} className="justify-center">
                    Dashboard
                  </Pill>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-hair text-sm font-medium text-ink transition-colors hover:bg-stone"
                >
                  Log out
                </button>
              </>
            )}
            <Pill href={SITE.whatsapp} arrow className="justify-center">
              Start on WhatsApp
            </Pill>
            <Pill href={SITE.phone} variant="ghost" className="justify-center">
              Call {SITE.phoneDisplay}
            </Pill>
            <p className="t-eyebrow pt-2 text-center normal-case tracking-normal text-mute">{SITE.email}</p>
          </div>
        </div>
        </div>
      )}
    </header>
  );
}
