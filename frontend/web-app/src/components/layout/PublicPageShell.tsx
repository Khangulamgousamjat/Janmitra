"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { formatRoleLabel, getNavItemsForRole } from "@/components/admin/roleNav";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { FooterBar } from "@/components/layout/FooterBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { COMMON_COPY } from "@/lib/i18nCopy";
import { isStaffRole } from "@/lib/safeRedirect";

interface PublicPageShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  forcePublic?: boolean;
  wide?: boolean;
  children: ReactNode;
}

/**
 * Shared solid, no-glass layout shell for informational & hybrid routes
 * (/track, /chat, /traces, /help, /submit, /privacy, /terms, /rti, /accessibility).
 *
 * Automatically preserves the user's sticky workspace sidebar (with pinned Home Portal,
 * dashboard links & Sign Out) whenever signed in as Citizen or Staff/Admin, while
 * rendering the clean public layout for guests / signed-out visitors.
 */
export function PublicPageShell({
  eyebrow,
  title,
  subtitle,
  forcePublic = false,
  wide = false,
  children,
}: PublicPageShellProps) {
  const { locale } = useAppUi();
  const c = COMMON_COPY[locale];
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );

  if (!forcePublic && sessionPreview) {
    if (isStaffRole(sessionPreview.role)) {
      return (
        <AdminWorkspaceShell
          title={title}
          subtitle={subtitle}
          permissions={sessionPreview.permissions}
          roleLabel={formatRoleLabel(sessionPreview.role)}
          navItems={getNavItemsForRole(sessionPreview.role)}
        >
          {children}
        </AdminWorkspaceShell>
      );
    }
    if (sessionPreview.role === "citizen") {
      return (
        <CitizenWorkspaceShell title={title} subtitle={subtitle}>
          {children}
        </CitizenWorkspaceShell>
      );
    }
  }

  return (
    <div id="top" className="relative flex min-h-dvh flex-col">
      <AshokaChakraBackdrop />
      <SiteHeader />

      <main
        id="main-content"
        className={`relative z-10 mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-10 ${
          wide ? "max-w-7xl" : "max-w-4xl"
        }`}
      >
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors hover:bg-[#f4e9dc]"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-primary)",
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span lang={locale}>{c.backToHome}</span>
        </Link>

        <header
          className="mt-5 rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <p
            className="text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--jm-primary)" }}
          >
            {eyebrow}
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: "var(--jm-text-muted)" }}>
            {subtitle}
          </p>
        </header>

        <div className="mt-6 space-y-5">{children}</div>
      </main>

      <FooterBar />
    </div>
  );
}

export function InfoSection({
  id,
  heading,
  children,
}: {
  id?: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border p-6"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-border-subtle)",
        boxShadow: "var(--jm-shadow-xs)",
      }}
    >
      <h2 className="font-display text-xl font-bold tracking-tight">{heading}</h2>
      <div
        className="mt-3 space-y-3 text-sm leading-relaxed"
        style={{ color: "var(--jm-text-secondary)" }}
      >
        {children}
      </div>
    </section>
  );
}
