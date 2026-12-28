"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest } from "@/lib/apiClient";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface MainOverview {
  role: string;
  permissions: string[];
  app_profile: string;
  app_version: string;
  observability_configured: boolean;
  kpis: Record<string, number>;
  recent_audit: {
    id: string;
    action: string;
    actor_type: string;
    entity_type: string;
    outcome: string;
    occurred_at: string;
  }[];
  recent_security: {
    id: string;
    event_type: string;
    severity: string;
    occurred_at: string;
  }[];
}

const KPI_ROUTES: Record<string, string> = {
  total_grievances: "/admin/local/queue",
  total_users: "/admin/main/users",
  citizens: "/admin/main/users?role=citizen",
  local_admins: "/admin/main/users?role=district_municipal_admin",
  state_admins: "/admin/main/users?role=state_admin",
  main_admins: "/admin/main/users?role=developer_main_admin",
  departments: "/admin/main/config",
  categories: "/admin/main/config",
  active_announcements: "/admin/state/announcements",
  open_escalations: "/admin/state",
  breached_slas: "/admin/local/queue",
  ai_runs: "/admin/observability",
  audit_events: "/admin/main/audit?tab=audit",
  security_events: "/admin/main/audit?tab=security",
};

/** SA-01 Developer Main Admin System Overview. */
export default function MainAdminOverviewPage() {
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [data, setData] = useState<MainOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<MainOverview>("/api/v1/admin/main/overview");
      setData(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  if (error) {
    return (
      <AdminWorkspaceShell title="Main Admin Overview" subtitle="Developer Main Admin" navItems={MAIN_NAV_ITEMS}>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <p className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
          <Link href="/staff/login" className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full px-5 text-sm font-semibold text-white" style={{ backgroundColor: "var(--jm-primary)" }}>
            Staff / Admin Login
          </Link>
        </div>
      </AdminWorkspaceShell>
    );
  }

  if (!data) {
    return (
      <AdminWorkspaceShell title="Main Admin Overview" subtitle="Loading…" navItems={MAIN_NAV_ITEMS}>
        <SkeletonCard />
      </AdminWorkspaceShell>
    );
  }

  return (
    <AdminWorkspaceShell
      title="Developer Main Admin Overview"
      subtitle={`System Governance & Ops · v${data.app_version}`}
      permissions={data.permissions}
      roleLabel={data.role}
      navItems={MAIN_NAV_ITEMS}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {Object.entries(data.kpis).map(([k, v]) => {
          const href = KPI_ROUTES[k] ?? "/admin/main";
          return (
            <Link
              key={k}
              href={href}
              className="group block rounded-2xl border p-3.5 text-center transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc] focus-visible:outline-none focus-visible:ring-2"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <p className="tabular-nums font-display text-xl font-extrabold" style={{ color: "var(--jm-primary)" }}>{v}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider group-hover:underline" style={{ color: "var(--jm-text-muted)" }}>{k.replace(/_/g, " ")}</p>
            </Link>
          );
        })}
      </div>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
        <div className="text-sm">
          <p className="font-bold">Observability Status</p>
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            {data.observability_configured ? "Langfuse tracing connected." : "Observability not configured (local deterministic metadata active)."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/main/ops" className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold text-white" style={{ backgroundColor: "var(--jm-primary)" }}>
            Open Tech &amp; AI Ops
          </Link>
          <Link href="/admin/main/audit" className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-xs font-semibold" style={{ borderColor: "var(--jm-border-strong)" }}>
            Audit Logs
          </Link>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <h2 className="font-display text-base font-bold">Recent Audit Activity</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {data.recent_audit.map((ev) => (
              <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <div>
                  <p className="font-bold">{ev.action}</p>
                  <p style={{ color: "var(--jm-text-muted)" }}>{ev.actor_type} · {ev.entity_type} · {ev.outcome}</p>
                </div>
                <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(ev.occurred_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <h2 className="font-display text-base font-bold">Recent Security Events</h2>
          {data.recent_security.length === 0 ? (
            <p className="mt-3 text-xs" style={{ color: "var(--jm-text-muted)" }}>No security events recorded.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {data.recent_security.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: ev.severity === "HIGH" || ev.severity === "CRITICAL" ? "var(--jm-status-danger)" : "var(--jm-primary)" }}>
                      {ev.severity}
                    </span>
                    <span className="font-bold">{ev.event_type}</span>
                  </div>
                  <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(ev.occurred_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminWorkspaceShell>
  );
}
