"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Home,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { formatRoleLabel, getNavItemsForRole, type AdminNavItem } from "@/components/admin/roleNav";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { LanguageShutterDropdown } from "@/components/brand/LanguageShutterDropdown";
import { ThemeSwatchPicker } from "@/components/brand/ThemeSwatchPicker";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { ApiClientError, apiRequest, peekApiCache } from "@/lib/apiClient";
import { fetchMe, logoutAccount } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { broadcastLogout } from "@/lib/logoutChannel";
import {
  buildStaffLoginRedirect,
  isStaffPathAllowedForRole,
  isStaffRole,
  resolvePostStaffLoginTarget,
} from "@/lib/safeRedirect";

export interface SidebarStatItem {
  label: string;
  value: number | string;
  href?: string;
  tone?: "primary" | "warning" | "danger" | "ok" | "muted";
}

function statToneColor(tone?: SidebarStatItem["tone"]): string {
  if (tone === "danger") return "var(--jm-status-danger)";
  if (tone === "warning") return "var(--jm-status-warn)";
  if (tone === "ok") return "var(--jm-status-ok)";
  if (tone === "muted") return "var(--jm-text-primary)";
  return "var(--jm-primary)";
}

/**
 * Shared solid opaque Admin Workspace shell (zero glassmorphism / blur!).
 * Sidebar dynamically filters links strictly by user permissions[].
 */
export function AdminWorkspaceShell({
  title,
  subtitle,
  permissions,
  roleLabel,
  navItems,
  sidebarStats,
  children,
}: {
  title: string;
  subtitle: string;
  permissions?: string[];
  roleLabel?: string;
  navItems?: AdminNavItem[];
  sidebarStats?: SidebarStatItem[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast, lastLogoutEventAt, lastLogoutDoor } = useAppUi();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const manualSignOutRef = useRef(false);
  // Snapshot logout event timestamp at mount so a PREVIOUS logout never bounces a newly signed-in user!
  const mountLogoutAtRef = useRef<number | null>(lastLogoutEventAt);
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const [authState, setAuthState] = useState<"checking" | "verified" | "offline">("checking");
  const effectiveAuthState = isStaffRole(sessionPreview?.role) ? "verified" : authState;

  // Use cached session permissions/role immediately so sidebars NEVER collapse while page API loads!
  const effectiveNavItems = navItems ?? getNavItemsForRole(sessionPreview?.role);
  const effectivePermissions =
    permissions && permissions.length > 0
      ? permissions
      : (sessionPreview?.permissions ?? []);
  const effectiveRoleLabel =
    roleLabel && roleLabel !== "Staff"
      ? formatRoleLabel(roleLabel)
      : formatRoleLabel(sessionPreview?.role);
  const permSet = new Set(effectivePermissions);
  const visibleItems = effectiveNavItems.filter(
    (item) => !item.requiredPerm || permSet.has(item.requiredPerm),
  );

  const currentNextPath = useCallback(
    () =>
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : pathname || "/admin/local",
    [pathname],
  );

  useEffect(() => {
    if (isStaffRole(sessionPreview?.role)) {
      if (!isStaffPathAllowedForRole(pathname, sessionPreview?.role)) {
        const homeTarget = resolvePostStaffLoginTarget(
          sessionPreview?.role,
          sessionPreview?.workspace_path,
          null,
        );
        router.replace(homeTarget);
        return;
      }
      setAuthState("verified");
      return;
    }

    let cancelled = false;
    setAuthState("checking");
    void fetchMe({ skipIdleRefresh: true })
      .then((res) => {
        if (cancelled) return;
        const user = res.data?.user;
        if (!user || !isStaffRole(user.role)) {
          router.replace(buildStaffLoginRedirect(currentNextPath()));
          return;
        }
        if (!isStaffPathAllowedForRole(pathname, user.role)) {
          router.replace(
            resolvePostStaffLoginTarget(user.role, user.workspace_path, null),
          );
          return;
        }
        setAuthState("verified");
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.statusCode === 401) {
          router.replace(buildStaffLoginRedirect(currentNextPath()));
          return;
        }
        if (err instanceof ApiClientError && err.statusCode === 403) {
          const preview = getSessionPreview();
          if (preview && isStaffRole(preview.role)) {
            router.replace(
              resolvePostStaffLoginTarget(preview.role, preview.workspace_path, null),
            );
            return;
          }
          router.replace(buildStaffLoginRedirect(currentNextPath()));
          return;
        }
        // Network/server unreachable: stay honest rather than falsely wiping a valid session.
        setAuthState("offline");
      });

    return () => {
      cancelled = true;
    };
  }, [sessionPreview?.role, sessionPreview?.workspace_path, pathname, router, currentNextPath]);

  useEffect(() => {
    if (lastLogoutEventAt === null || lastLogoutEventAt === mountLogoutAtRef.current) return;
    if (lastLogoutDoor === "citizen") return;
    if (manualSignOutRef.current) {
      router.replace("/staff/login");
      return;
    }
    router.replace(buildStaffLoginRedirect(currentNextPath()));
  }, [lastLogoutEventAt, lastLogoutDoor, pathname, router, currentNextPath]);

  const handleSignOut = async () => {
    manualSignOutRef.current = true;
    try {
      await logoutAccount();
      broadcastLogout("staff");
      showToast("success", "Signed out.");
      router.replace("/staff/login");
    } catch {
      manualSignOutRef.current = false;
      showToast("error", "Could not sign out right now.");
    }
  };

  const prefetchedPathsRef = useRef<Set<string>>(new Set());

  const prefetchNavTarget = useCallback(
    (href: string) => {
      if (prefetchedPathsRef.current.has(href)) return;
      prefetchedPathsRef.current.add(href);
      router.prefetch(href);

      // Warm key read-only API caches quietly on hover/focus so tab switches feel instant!
      const warm = (path: string, ttl = 25_000) => {
        if (peekApiCache(path)) return;
        void apiRequest(path, { cacheTtlMs: ttl }).catch(() => {
          // Best-effort warmup only.
        });
      };

      if (href === "/admin/main") warm("/api/v1/admin/main/overview", 20_000);
      else if (href === "/admin/state") warm("/api/v1/admin/state/overview", 20_000);
      else if (href === "/admin/state/admins") warm("/api/v1/admin/state/local-admins", 20_000);
      else if (href === "/admin/local") warm("/api/v1/officer/dashboard", 20_000);
      else if (href === "/admin/local/grievances" || href === "/admin/local/queue")
        warm("/api/v1/officer/queue?page_size=50", 15_000);
      else if (href === "/admin/local/hotspots") warm("/api/v1/hotspots/analysis", 25_000);
      else if (href === "/admin/local/insights") {
        warm("/api/v1/officer/map-summary", 20_000);
        warm("/api/v1/officer/duplicate-candidates", 20_000);
        warm("/api/v1/officer/incidents", 20_000);
      } else if (href === "/admin/observability")
        warm("/api/v1/agents/runs?include_details=true", 30_000);
      else if (href === "/traces") warm("/api/v1/public/traces?limit=20&include_details=true", 30_000);
      else if (href === "/admin/main/users") warm("/api/v1/admin/main/users?", 15_000);
      else if (href === "/admin/main/rbac") warm("/api/v1/admin/main/rbac", 25_000);
      else if (href === "/admin/main/config") warm("/api/v1/admin/main/config", 25_000);
      else if (href === "/admin/main/ops") warm("/api/v1/admin/main/tech/health", 20_000);
      else if (href === "/admin/main/audit") {
        warm("/api/v1/admin/main/audit-logs", 15_000);
        warm("/api/v1/admin/main/security-logs", 15_000);
      } else if (href === "/admin/main/policy-live") warm("/api/v1/policy/versions", 25_000);
      else if (href === "/admin/main/security-defense") warm("/api/v1/security/defense/events", 20_000);
    },
    [router],
  );

  const renderLinks = () => (
    <nav aria-label="Workspace navigation" className="space-y-1">
      {visibleItems.map((item, idx) => {
        const Icon = item.icon;
        const prevGroup = idx > 0 ? visibleItems[idx - 1]?.group : undefined;
        const showGroupHeader = Boolean(item.group && item.group !== prevGroup);
        const active =
          pathname === item.href ||
          (item.href === "/admin/local/queue" &&
            Boolean(pathname?.startsWith("/admin/local/grievances/")));
        return (
          <div key={item.href}>
            {showGroupHeader && (
              <p
                className={`px-3 text-[10px] font-extrabold uppercase tracking-widest ${
                  idx === 0 ? "pb-1 pt-0.5" : "pb-1 pt-3.5"
                }`}
                style={{ color: "var(--jm-text-muted)" }}
              >
                {item.group}
              </p>
            )}
            <Link
              href={item.href}
              onMouseEnter={() => prefetchNavTarget(item.href)}
              onFocus={() => prefetchNavTarget(item.href)}
              onClick={() => setDrawerOpen(false)}
              className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                active
                  ? "bg-[var(--jm-primary)] text-white hover:bg-[var(--jm-primary-hover)]"
                  : "bg-transparent text-[var(--jm-text-primary)] hover:bg-[#f4e9dc]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="leading-tight">{item.label}</span>
            </Link>
          </div>
        );
      })}
    </nav>
  );

function statToneBg(tone?: SidebarStatItem["tone"], isNonZero = true): string {
  if (!isNonZero) return "var(--jm-surface)";
  if (tone === "danger") return "var(--jm-status-danger-bg)";
  if (tone === "warning") return "var(--jm-status-warn-bg)";
  if (tone === "ok") return "var(--jm-status-ok-bg)";
  return "var(--jm-surface)";
}

function statToneBorder(tone?: SidebarStatItem["tone"], isNonZero = true): string {
  if (!isNonZero) return "var(--jm-border-subtle)";
  if (tone === "danger") return "var(--jm-status-danger)";
  if (tone === "warning") return "var(--jm-status-warn)";
  if (tone === "ok") return "var(--jm-status-ok-border)";
  return "var(--jm-border-subtle)";
}

  const renderDashboardStats = () => {
    if (!sidebarStats || sidebarStats.length === 0) return null;
    return (
      <section
        aria-label="Live Summary KPIs"
        className="space-y-3 rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-border-subtle)",
          boxShadow: "var(--jm-shadow-sm)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className="text-xs font-extrabold uppercase tracking-widest"
            style={{ color: "var(--jm-primary)" }}
          >
            Live Summary
          </p>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
            style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
          >
            {sidebarStats.length} metrics
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {sidebarStats.map((stat) => {
            const numericVal = typeof stat.value === "number" ? stat.value : Number(stat.value);
            const hasAlert = !Number.isNaN(numericVal) && numericVal > 0 && (stat.tone === "danger" || stat.tone === "warning");
            const inner = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="tabular-nums font-display text-2xl font-extrabold leading-none sm:text-3xl"
                    style={{
                      color:
                        stat.tone === "danger" && numericVal === 0
                          ? "var(--jm-text-primary)"
                          : statToneColor(stat.tone),
                    }}
                  >
                    {stat.value}
                  </span>
                  {stat.href && (
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100"
                      style={{ color: "var(--jm-primary)" }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span
                  className="mt-2 text-[11px] font-bold uppercase leading-snug tracking-wide"
                  style={{ color: "var(--jm-text-secondary)" }}
                >
                  {stat.label}
                </span>
              </>
            );
            const cls = `group flex min-w-0 flex-col justify-between rounded-xl border p-3.5 transition-all ${
              stat.href ? "hover:-translate-y-0.5 hover:border-[var(--jm-primary)] hover:shadow-sm" : ""
            }`;
            const style = {
              backgroundColor: hasAlert ? statToneBg(stat.tone, true) : "var(--jm-bg-cream)",
              borderColor: hasAlert ? statToneBorder(stat.tone, true) : "var(--jm-border-subtle)",
            };
            return stat.href ? (
              <Link key={stat.label} href={stat.href} className={cls} style={style}>
                {inner}
              </Link>
            ) : (
              <div key={stat.label} className={cls} style={style}>
                {inner}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-dvh lg:flex" style={{ backgroundColor: "var(--jm-bg-cream)" }}>
      {/* Desktop sticky solid sidebar (280px) — logo & Home/Sign Out permanently visible */}
      <aside
        className="hidden w-[280px] shrink-0 flex-col gap-3 border-r p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-hidden"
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
            {effectiveRoleLabel}
          </span>
          <Link
            href="/"
            className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-[var(--jm-border-subtle)] bg-[var(--jm-bg-cream)] px-3 text-sm font-semibold text-[var(--jm-text-primary)] transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]"
          >
            <Home className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <span>Home Portal</span>
          </Link>
        </div>

        <div className="jm-shutter-scroll min-h-0 flex-1 overflow-y-auto pr-1">
          {renderLinks()}
        </div>

        <div className="shrink-0 border-t pt-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-[var(--jm-border-subtle)] px-3 text-sm font-bold text-[var(--jm-status-danger)] transition-colors hover:bg-[#f4e9dc]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="jm-shutter-scroll w-[280px] space-y-4 overflow-y-auto border-r p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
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
              {effectiveRoleLabel}
            </span>
            <Link
              href="/"
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-[var(--jm-border-subtle)] bg-[var(--jm-bg-cream)] px-3 text-sm font-semibold text-[var(--jm-text-primary)] transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]"
            >
              <Home className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
              <span>Home Portal</span>
            </Link>
            {renderLinks()}
            <div className="border-t pt-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-[var(--jm-border-subtle)] px-3 text-sm font-bold text-[var(--jm-status-danger)] transition-colors hover:bg-[#f4e9dc]"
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

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
          {effectiveAuthState === "checking" ? (
            <div
              className="rounded-2xl border p-6 text-sm font-semibold"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
                color: "var(--jm-text-muted)",
              }}
            >
              Verifying official session…
            </div>
          ) : effectiveAuthState === "offline" ? (
            <div
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
              }}
            >
              <p className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
                Unable to verify your official session right now. Check your connection and retry.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {renderDashboardStats()}
              {children}
            </>
          )}
        </main>
      </div>

      <CommandPalette
        items={visibleItems.map((i) => ({
          id: i.href,
          label: i.label,
          hint: i.href,
          onSelect: () => router.push(i.href),
        }))}
      />
    </div>
  );
}
