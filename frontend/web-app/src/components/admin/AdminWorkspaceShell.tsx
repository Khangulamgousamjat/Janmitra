"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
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
import { ApiClientError } from "@/lib/apiClient";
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
  const [authState, setAuthState] = useState<"checking" | "verified" | "offline">(() =>
    isStaffRole(getSessionPreview()?.role) ? "verified" : "checking",
  );

  // Use cached session permissions/role immediately so sidebars NEVER collapse while page API loads!
  const effectiveNavItems = navItems ?? getNavItemsForRole(sessionPreview?.role);
  const effectivePermissions =
    permissions && permissions.length > 0
      ? permissions
      : (sessionPreview?.permissions ?? []);
  const effectiveRoleLabel =
    roleLabel && roleLabel !== "Staff"
      ? roleLabel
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

  const renderLinks = () => (
    <nav aria-label="Workspace navigation" className="space-y-1">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setDrawerOpen(false)}
            className="flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold transition-colors"
            style={{
              backgroundColor: active ? "var(--jm-primary)" : "transparent",
              color: active ? "#ffffff" : "var(--jm-text-primary)",
            }}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const renderStats = () => {
    if (!sidebarStats || sidebarStats.length === 0) return null;
    return (
      <div className="space-y-2">
        <p
          className="px-1 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: "var(--jm-text-muted)" }}
        >
          Live Summary
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {sidebarStats.map((stat, idx) => {
            const spanFull = sidebarStats.length % 2 === 1 && idx === 0;
            const inner = (
              <>
                <span
                  className="tabular-nums font-display text-base font-extrabold leading-tight"
                  style={{ color: statToneColor(stat.tone) }}
                >
                  {stat.value}
                </span>
                <span
                  className="line-clamp-1 text-[10px] font-semibold uppercase tracking-wide"
                  style={{ color: "var(--jm-text-muted)" }}
                >
                  {stat.label}
                </span>
              </>
            );
            const cls = `flex flex-col rounded-xl border px-2.5 py-2 transition-colors ${
              spanFull ? "col-span-2 flex-row items-baseline justify-between gap-2" : ""
            } ${stat.href ? "hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]" : ""}`;
            const style = {
              backgroundColor: "var(--jm-bg-cream)",
              borderColor: "var(--jm-border-subtle)",
            };
            return stat.href ? (
              <Link
                key={stat.label}
                href={stat.href}
                onClick={() => setDrawerOpen(false)}
                className={cls}
                style={style}
              >
                {inner}
              </Link>
            ) : (
              <div key={stat.label} className={cls} style={style}>
                {inner}
              </div>
            );
          })}
        </div>
      </div>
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
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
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

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[280px] space-y-4 overflow-y-auto border-r p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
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

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
          {authState === "checking" ? (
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
          ) : authState === "offline" ? (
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
            children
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
