"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { LanguageShutterDropdown } from "@/components/brand/LanguageShutterDropdown";
import { ThemeSwatchPicker } from "@/components/brand/ThemeSwatchPicker";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";

/**
 * Clean Solid Sticky Header (APR-048, APR-051, APR-052):
 * - ZERO visible Skip-to-Content or A-/A/A+ bar!
 * - ZERO glassmorphism / backdrop-filter blur!
 * - GoI Emblem + Government of Maharashtra Seal + Horizontal JanMitra Logo
 * - Nav links, 4 big color-only theme circles, Language Shutter dropdown, Sign In CTA
 * - Responsive mobile drawer down to 320px
 */
export function SiteHeader() {
  const pathname = usePathname();
  const { t, locale } = useAppUi();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sessionUser = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isAuthPage = pathname === "/login" || pathname === "/staff/login" || pathname === "/register";
  const authHref = sessionUser && !isAuthPage ? sessionUser.workspace_path : "/login";
  const authLabel = sessionUser && !isAuthPage ? "Dashboard" : t.signIn;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const chatNavLabel = locale === "hi" ? "AI चैट" : locale === "mr" ? "AI चॅट" : "AI Chat";
  const navItems = [
    { href: "/", label: t.navHome },
    { href: "/chat", label: chatNavLabel },
    { href: "/submit/guest", label: t.navSubmit },
    { href: "/track", label: t.navTrack },
    { href: "/help", label: t.navHelp },
  ];

  return (
    <header
      className="sticky top-0 w-full border-b transition-shadow duration-150"
      style={{
        zIndex: "var(--jm-z-sticky)",
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-border-subtle)",
        boxShadow: scrolled ? "var(--jm-shadow-md)" : "var(--jm-shadow-none)",
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            aria-expanded={drawerOpen}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border lg:hidden"
            style={{
              borderColor: "var(--jm-border-subtle)",
              color: "var(--jm-text-primary)",
            }}
          >
            {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="flex min-w-0 items-center gap-2">
            {/* Government of India & Government of Maharashtra emblems (authorised assets required in prod) */}
            <span className="hidden items-center gap-1.5 border-r pr-2 sm:inline-flex" style={{ borderColor: "var(--jm-border-subtle)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/brand/india-emblem.png"
                alt="Government of India Emblem"
                className="h-9 w-auto shrink-0 object-contain"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/brand/maharashtra-seal.png"
                alt="Government of Maharashtra Seal"
                className="h-9 w-auto shrink-0 object-contain"
              />
            </span>
            <span className="hidden sm:inline-flex">
              <JanMitraLogo scrolled={scrolled} />
            </span>
            <span className="inline-flex sm:hidden">
              <JanMitraLogo compact />
            </span>
          </Link>
        </div>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              lang={locale}
              className="rounded-full px-3.5 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#f4e9dc]"
              style={{ color: "var(--jm-text-primary)" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden md:flex">
            <ThemeSwatchPicker />
          </div>
          <LanguageShutterDropdown />
          <Link
            href={authHref}
            className="hidden min-h-10 items-center justify-center whitespace-nowrap rounded-full px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:inline-flex"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            {authLabel}
          </Link>
        </div>
      </div>

      {/* Slim mobile secondary upper nav strip — circular bordered pills (mobile only, desktop unchanged) */}
      <nav
        aria-label="Mobile quick navigation"
        className="flex items-center justify-between gap-1.5 border-t px-2.5 py-2 lg:hidden"
        style={{
          backgroundColor: "var(--jm-bg-ginger-cream)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : item.href === "/submit/guest"
                ? Boolean(pathname?.startsWith("/submit"))
                : Boolean(pathname?.startsWith(item.href));
          return (
            <Link
              key={item.label}
              href={item.href}
              lang={locale}
              aria-current={isActive ? "page" : undefined}
              className="inline-flex min-h-9 flex-1 items-center justify-center whitespace-nowrap rounded-full border px-2 text-xs font-bold transition-colors"
              style={{
                backgroundColor: isActive ? "var(--jm-primary)" : "var(--jm-surface)",
                borderColor: isActive ? "var(--jm-primary)" : "var(--jm-border-strong)",
                color: isActive ? "#ffffff" : "var(--jm-text-primary)",
              }}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* True slide-over SIDEBAR drawer (overlays cleanly without pushing page down) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 flex lg:hidden"
          style={{ zIndex: "var(--jm-z-drawer)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation sidebar"
        >
          <aside
            className="flex h-full w-[280px] max-w-[84vw] flex-col justify-between border-r p-4"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border-subtle)",
              boxShadow: "var(--jm-shadow-lg)",
            }}
          >
            <div className="jm-shutter-scroll space-y-5 overflow-y-auto pr-1">
              <div
                className="flex items-center justify-between border-b pb-3"
                style={{ borderColor: "var(--jm-border-subtle)" }}
              >
                <JanMitraLogo compact />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close sidebar"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border"
                  style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 sm:hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/brand/india-emblem.png"
                  alt="Government of India Emblem"
                  className="h-8 w-auto object-contain"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/brand/maharashtra-seal.png"
                  alt="Government of Maharashtra Seal"
                  className="h-8 w-auto object-contain"
                />
                <span className="text-[11px] font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                  भारत सरकार · महाराष्ट्र शासन
                </span>
              </div>

              <nav aria-label="Sidebar navigation" className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    lang={locale}
                    onClick={() => setDrawerOpen(false)}
                    className="flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold hover:bg-[#f4e9dc]"
                    style={{ color: "var(--jm-text-primary)" }}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div
              className="space-y-4 border-t pt-4"
              style={{ borderColor: "var(--jm-border-subtle)" }}
            >
              <div className="flex items-center justify-between gap-2 md:hidden">
                <ThemeSwatchPicker />
              </div>
              <Link
                href={authHref}
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-11 w-full items-center justify-center whitespace-nowrap rounded-full px-5 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                {authLabel}
              </Link>
            </div>
          </aside>

          <button
            type="button"
            aria-label="Dismiss sidebar overlay"
            className="flex-1 bg-black/45"
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      )}
    </header>
  );
}
