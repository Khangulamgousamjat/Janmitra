"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest } from "@/lib/apiClient";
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
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    apiRequest<DashboardResponse>("/api/v1/officer/dashboard")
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

  return (
    <AdminWorkspaceShell
      title="Local Operations Dashboard"
      subtitle={
        data.scope_mode === "PERSONAL_ONLY"
          ? "Field Worker Mode — Personal KPIs Only"
          : "Scoped Lead / Admin Overview"
      }
      permissions={data.permissions}
      roleLabel={data.role}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="rounded-full px-3 py-1 text-xs font-bold"
          style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
        >
          {data.scope_mode === "PERSONAL_ONLY"
            ? "Personal KPIs Only (Field Worker Mode)"
            : "Scoped Aggregate Overview (Lead / Admin)"}
        </span>
        <Link
          href="/admin/local/queue"
          className="text-sm font-bold underline"
          style={{ color: "var(--jm-primary)" }}
        >
          Open Grievance Queue →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Object.entries(data.kpis).map(([key, value]) => (
          <div
            key={key}
            className="rounded-2xl border p-5 text-center"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
          >
            <p className="tabular-nums font-display text-3xl font-extrabold" style={{ color: "var(--jm-primary)" }}>
              {value}
            </p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
              {key.replace(/_/g, " ")}
            </p>
          </div>
        ))}
      </div>
    </AdminWorkspaceShell>
  );
}
