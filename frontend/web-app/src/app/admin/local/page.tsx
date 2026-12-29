"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface DashboardResponse {
  scope_mode: "PERSONAL_ONLY" | "SCOPED_LEAD";
  kpis: Record<string, number>;
  permissions: string[];
  role: string;
}

/** STF-02 / ADM-01 District & Municipal Admin Dashboard — personal-only KPIs for workers! */
export default function LocalAdminDashboardPage() {
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [data, setData] = useState<DashboardResponse | null>(
    () => peekApiCache<DashboardResponse>("/api/v1/officer/dashboard")?.data ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    apiRequest<DashboardResponse>("/api/v1/officer/dashboard", { cacheTtlMs: 20_000 })
      .then((res) => setData(res.data ?? null))
      .catch((err) => setError(err instanceof Error ? err.message : "Sign in required."));
  }, [isVerifiedStaff]);

  if (error) {
    return (
      <AdminWorkspaceShell title="Local Operations" subtitle="District / Municipal Workspace">
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <p className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {error}
          </p>
          <Link
            href="/staff/login"
            className="inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            Staff / Admin Login
          </Link>
        </div>
      </AdminWorkspaceShell>
    );
  }

  if (!data) {
    return (
      <AdminWorkspaceShell title="Local Operations" subtitle="Loading metrics…">
        <div className="grid gap-3 sm:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AdminWorkspaceShell>
    );
  }

  const sidebarStats = Object.entries(data.kpis).map(([key, value]) => ({
    label: key.replace(/_/g, " "),
    value,
    href: "/admin/local/queue",
    tone: key.includes("breach") || key.includes("overdue") || key.includes("reject")
      ? ("danger" as const)
      : key.includes("pending") || key.includes("open")
        ? ("warning" as const)
        : key.includes("resolved") || key.includes("closed")
          ? ("ok" as const)
          : ("primary" as const),
  }));

  return (
    <AdminWorkspaceShell
      title="Local Operations Dashboard"
      subtitle={
        data.scope_mode === "PERSONAL_ONLY"
          ? "Field Worker Mode — Personal KPIs in sidebar"
          : "Scoped Lead / Admin Overview — Live KPIs in sidebar"
      }
      permissions={data.permissions}
      roleLabel={data.role}
      sidebarStats={sidebarStats}
    >
      <section
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div>
          <span
            className="inline-block rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
          >
            {data.scope_mode === "PERSONAL_ONLY"
              ? "Personal KPIs Only (Field Worker Mode)"
              : "Scoped Aggregate Overview (Lead / Admin)"}
          </span>
          <p className="mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
            All live counts are pinned inside the left sidebar for quick access while you work through cases.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/local/queue"
            className="inline-flex min-h-10 items-center rounded-full px-5 text-xs font-bold text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            Open Grievance Queue →
          </Link>
          <Link
            href="/admin/local/hotspots"
            className="inline-flex min-h-10 items-center rounded-full border px-4 text-xs font-bold hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-strong)" }}
          >
            Recurring Hotspots
          </Link>
        </div>
      </section>
    </AdminWorkspaceShell>
  );
}
