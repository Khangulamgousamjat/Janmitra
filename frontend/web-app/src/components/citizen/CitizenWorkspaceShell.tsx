"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FilePlus2,
  FileText,
  FolderKanban,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { LanguageShutterDropdown } from "@/components/brand/LanguageShutterDropdown";
import { ThemeSwatchPicker } from "@/components/brand/ThemeSwatchPicker";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { peekApiCache } from "@/lib/apiClient";
import { logoutAccount } from "@/lib/authApi";
import { fetchMyGrievances, type CitizenGrievanceSummary } from "@/lib/citizenApi";
import { broadcastLogout } from "@/lib/logoutChannel";

const CITIZEN_NAV_ITEMS = [
  { href: "/citizen", label: "Dashboard", icon: LayoutDashboard },
  { href: "/citizen/chat", label: "AI Chat & Voice Call", icon: MessageSquare },
  { href: "/submit", label: "File Grievance", icon: FilePlus2 },
  { href: "/citizen/grievances", label: "My Grievances", icon: FolderKanban },
  { href: "/citizen/drafts", label: "Saved Drafts", icon: FileText },
  { href: "/track", label: "Track by ID", icon: Search },
  { href: "/citizen/profile", label: "Profile & Link", icon: UserRound },
  { href: "/profile/security", label: "Security & Password", icon: ShieldCheck },
];

/**
 * Clean solid opaque Citizen Workspace shell (matches AdminWorkspaceShell!).
 * Shows Total / Pending / In Progress / Resolved / Rejected KPIs directly inside
 * the sticky sidebar (desktop) & slide drawer (mobile), keeping the main area clean.
 */
export function CitizenWorkspaceShell({
  title,
  subtitle,
  summary,
  fullWidth = false,
  children,
}: {
  title: string;
  subtitle: string;
  summary?: CitizenGrievanceSummary | null;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useAppUi();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [autoSummary, setAutoSummary] = useState<CitizenGrievanceSummary | null>(() => {
    const cached = peekApiCache<{ summary?: CitizenGrievanceSummary }>(
      "/api/v1/me/grievances?page=1&page_size=1",
    );
    return cached?.data?.summary ?? null;
  });
  const effectiveSummary = summary ?? autoSummary;

  useEffect(() => {
    if (summary !== undefined) return;
    let cancelled = false;
    const refreshSummary = () => {
      void fetchMyGrievances({ page: 1, pageSize: 1 })
        .then((res) => {
          if (!cancelled) setAutoSummary(res.data?.summary ?? null);
        })
        .catch(() => {
          // Keep sidebar clean even if summary fails
        });
    };
    refreshSummary();
    window.addEventListener("jm:grievance-submitted", refreshSummary);
    return () => {
      cancelled = true;
      window.removeEventListener("jm:grievance-submitted", refreshSummary);
    };
  }, [summary]);

  const handleSignOut = async () => {
    try {
      await logoutAccount();
      broadcastLogout("citizen");
      showToast("success", "Signed out.");
      router.replace("/login");
    } catch {
      showToast("error", "Could not sign out right now.");
    }
  };

  const renderStats = () => {
    if (!effectiveSummary) return null;
    const stats = [
      { label: "Total", value: effectiveSummary.total, tone: "var(--jm-primary)", full: true },
      { label: "Pending", value: effectiveSummary.pending, tone: "var(--jm-status-warn)", full: false },
      { label: "In Progress", value: effectiveSummary.in_progress, tone: "var(--jm-primary)", full: false },
      { label: "Resolved", value: effectiveSummary.resolved, tone: "var(--jm-status-ok)", full: false },
      { label: "Rejected", value: effectiveSummary.rejected, tone: "var(--jm-status-danger)", full: false },
    ];
    return (
      <div className="space-y-2">
        <p
          className="px-1 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: "var(--jm-text-muted)" }}
        >
          My Summary
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {stats.map((s) => (
            <Link
              key={s.label}
              href="/citizen/grievances"
              onClick={() => setDrawerOpen(false)}
              className={`rounded-xl border border-[var(--jm-border-subtle)] bg-[var(--jm-bg-cream)] px-2.5 py-2 transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc] ${
                s.full
                  ? "col-span-2 flex items-baseline justify-between gap-2"
                  : "flex flex-col"
              }`}
            >
              <span
                className="tabular-nums font-display text-base font-extrabold leading-tight"
                style={{ color: s.tone }}
              >
                {s.value}
              </span>
              <span
                className="text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--jm-text-muted)" }}
              >
                {s.label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    );
  };

  const renderLinks = () => (
    <nav aria-label="Citizen workspace navigation" className="space-y-1">
      {CITIZEN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setDrawerOpen(false)}
            className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
              active
                ? "bg-[var(--jm-primary)] text-white hover:bg-[var(--jm-primary-hover)]"
                : "bg-transparent text-[var(--jm-text-primary)] hover:bg-[#f4e9dc]"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh lg:flex" style={{ backgroundColor: "var(--jm-bg-cream)" }}>
      {/* Desktop sticky sidebar (272px) — logo & Home/Sign Out permanently visible */}
      <aside
        className="hidden w-[272px] shrink-0 flex-col gap-3 border-r p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-hidden"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="shrink-0 space-y-3">
          <Link href="/" className="block">
            <JanMitraLogo compact />
          </Link>
          <span
            className="inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
          >
            Citizen Portal
          </span>
        </div>

        <div className="jm-shutter-scroll min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {renderStats()}
          {renderLinks()}
        </div>

        <div className="shrink-0 space-y-2 border-t pt-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
          <Link
            href="/"
            className="flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Home Portal</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-sm font-bold hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-status-danger)" }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile slide drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="jm-shutter-scroll w-[272px] space-y-4 overflow-y-auto border-r p-4"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
          >
            <div className="flex items-center justify-between">
              <JanMitraLogo compact />
              <button type="button" aria-label="Close sidebar" onClick={() => setDrawerOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <span
              className="inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
            >
              Citizen Portal
            </span>
            {renderStats()}
            {renderLinks()}
            <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-sm font-semibold"
                style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Home Portal</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-sm font-bold"
                style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-status-danger)" }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss overlay"
            className="flex-1 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex flex-nowrap items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-6 sm:py-3"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              aria-label="Open sidebar"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border lg:hidden"
              style={{ borderColor: "var(--jm-border-subtle)" }}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="font-display truncate text-base font-extrabold sm:text-xl">{title}</h1>
              <p className="truncate text-[11px] sm:text-xs" style={{ color: "var(--jm-text-muted)" }}>
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden md:flex">
              <ThemeSwatchPicker />
            </div>
            <LanguageShutterDropdown />
          </div>
        </header>

        <main
          id="main-content"
          className={
            fullWidth
              ? "mx-auto w-full flex-1 px-3 py-3 sm:px-5 sm:py-3.5"
              : "mx-auto w-full max-w-5xl flex-1 space-y-5 p-4 sm:p-6"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
