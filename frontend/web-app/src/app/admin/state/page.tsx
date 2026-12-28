"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface StateOverview {
  role: string;
  permissions: string[];
  kpis: Record<string, number>;
  by_area: { name: string; total: number; resolved: number }[];
  by_department: { name: string; total: number; resolved: number }[];
}

interface EscalationRow {
  id: string;
  grievance_public_reference: string | null;
  escalation_type: string;
  trigger_rule: string;
  status: string;
  detected_at: string;
}

interface BottlenecksPayload {
  summary: {
    total_history_analyzed: number;
    high_bottleneck_departments: number;
    at_risk_ticket_count: number;
  };
  departments: {
    department_id: string;
    department_name: string;
    configured_sla_days: number;
    history_avg_days: number | null;
    historical_breach_rate: number;
    history_cases: number;
    live_open_count: number;
    active_overdue_count: number;
    bottleneck_level: "LOW" | "MEDIUM" | "HIGH";
  }[];
  recurrence_hotspots: {
    taluka: string;
    category_name: string;
    historical_cases: number;
    live_30d: number;
  }[];
  at_risk_tickets: {
    public_reference: string;
    title: string;
    department_name: string;
    elapsed_percent: number;
    breach_risk: string;
    chronic_recurrence: boolean;
  }[];
}

const STATE_KPI_ROUTES: Record<string, string> = {
  total_grievances: "/admin/local/queue",
  open_escalations: "/admin/state#escalations",
  breached_slas: "/admin/local/queue",
  active_local_admins: "/admin/state/admins",
  active_announcements: "/admin/state/announcements",
};

/** ADM-03 State Admin Overview — statewide KPIs, comparisons & escalations inbox. */
export default function StateAdminOverviewPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [data, setData] = useState<StateOverview | null>(null);
  const [escalations, setEscalations] = useState<EscalationRow[]>([]);
  const [bottlenecks, setBottlenecks] = useState<BottlenecksPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [ov, esc, bn] = await Promise.all([
        apiRequest<StateOverview>("/api/v1/admin/state/overview"),
        apiRequest<{ items: EscalationRow[] }>("/api/v1/admin/state/escalations"),
        apiRequest<BottlenecksPayload>("/api/v1/admin/state/bottlenecks").catch(() => ({
          data: null,
        })),
      ]);
      setData(ov.data ?? null);
      setEscalations(esc.data?.items ?? []);
      setBottlenecks(bn.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "State Admin access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  if (error) {
    return (
      <AdminWorkspaceShell title="State Oversight" subtitle="State Admin Portal" navItems={STATE_NAV_ITEMS}>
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
      <AdminWorkspaceShell title="State Oversight" subtitle="Loading…" navItems={STATE_NAV_ITEMS}>
        <SkeletonCard />
      </AdminWorkspaceShell>
    );
  }

  return (
    <AdminWorkspaceShell
      title="Statewide Oversight Dashboard"
      subtitle="Aggregated district/department comparisons & escalated cases."
      permissions={data.permissions}
      roleLabel={data.role}
      navItems={STATE_NAV_ITEMS}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Object.entries(data.kpis).map(([k, v]) => {
          const href = STATE_KPI_ROUTES[k] ?? "/admin/state";
          return (
            <Link
              key={k}
              href={href}
              className="group block rounded-2xl border p-4 text-center transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <p className="tabular-nums font-display text-2xl font-extrabold" style={{ color: "var(--jm-primary)" }}>{v}</p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider group-hover:underline" style={{ color: "var(--jm-text-muted)" }}>{k.replace(/_/g, " ")}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <h2 className="font-display text-base font-bold">Area Comparison (Aggregated)</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.by_area.map((row) => (
              <li key={row.name} className="flex justify-between rounded-xl border px-3 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <span>{row.name}</span>
                <span className="tabular-nums font-bold">{row.resolved}/{row.total} resolved</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <h2 className="font-display text-base font-bold">Department Comparison</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.by_department.map((row) => (
              <li key={row.name} className="flex justify-between rounded-xl border px-3 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <span className="truncate pr-2">{row.name}</span>
                <span className="tabular-nums shrink-0 font-bold">{row.resolved}/{row.total} resolved</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {bottlenecks && (
        <section className="space-y-4 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Predictive Bottlenecks &amp; Chronic Recurrence</h2>
              <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
                Analyzed {bottlenecks.summary.total_history_analyzed} historical cases against configured SLAs ·{" "}
                {bottlenecks.summary.high_bottleneck_departments} high-bottleneck dept(s) ·{" "}
                {bottlenecks.summary.at_risk_ticket_count} at-risk ticket(s).
              </p>
            </div>
            <ActionButton
              size="sm"
              variant="outline"
              onAction={async () => {
                try {
                  const res = await apiRequest<{
                    predictive_risk_alerts?: number;
                    pre_breach_warnings?: number;
                    escalations_created?: number;
                  }>("/api/v1/admin/sla/run-escalations", {
                    method: "POST",
                    csrfToken: readCsrfCookie(),
                  });
                  showToast(
                    "success",
                    `Sweep done: ${res.data?.predictive_risk_alerts ?? 0} predictive, ${res.data?.pre_breach_warnings ?? 0} 75%-warnings, ${res.data?.escalations_created ?? 0} breaches.`,
                  );
                  await load();
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Sweep failed.");
                }
              }}
            >
              Run Proactive SLA Sweep
            </ActionButton>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <th className="py-1.5 pr-2 font-bold">Department</th>
                    <th className="px-2 py-1.5 font-bold">Hist vs SLA</th>
                    <th className="px-2 py-1.5 font-bold">Breach</th>
                    <th className="px-2 py-1.5 font-bold">Open</th>
                    <th className="px-2 py-1.5 font-bold">Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {bottlenecks.departments.slice(0, 6).map((d) => (
                    <tr key={d.department_id} className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                      <td className="py-1.5 pr-2 font-semibold">{d.department_name}</td>
                      <td className="tabular-nums px-2 py-1.5">
                        {d.history_avg_days != null ? `${d.history_avg_days}d` : "—"} / {d.configured_sla_days}d
                      </td>
                      <td className="tabular-nums px-2 py-1.5">{Math.round(d.historical_breach_rate * 100)}%</td>
                      <td className="tabular-nums px-2 py-1.5">{d.live_open_count}</td>
                      <td className="px-2 py-1.5 font-bold" style={{ color: d.bottleneck_level === "HIGH" ? "var(--jm-status-danger)" : d.bottleneck_level === "MEDIUM" ? "var(--jm-status-warn)" : "var(--jm-status-ok)" }}>
                        {d.bottleneck_level}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                  Top Recurrence Hotspots
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {bottlenecks.recurrence_hotspots.slice(0, 4).map((h) => (
                    <li key={`${h.taluka}-${h.category_name}`} className="flex justify-between rounded-lg border px-2.5 py-1.5" style={{ borderColor: "var(--jm-border-subtle)" }}>
                      <span>{h.taluka} · {h.category_name}</span>
                      <span className="tabular-nums font-bold">{h.historical_cases} hist · {h.live_30d} /30d</span>
                    </li>
                  ))}
                </ul>
              </div>
              {bottlenecks.at_risk_tickets.length > 0 && (
                <div>
                  <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-status-danger)" }}>
                    At-Risk Active Tickets
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {bottlenecks.at_risk_tickets.slice(0, 4).map((t) => (
                      <li key={t.public_reference} className="flex justify-between rounded-lg border px-2.5 py-1.5" style={{ backgroundColor: "var(--jm-status-warn-bg)", borderColor: "var(--jm-status-warn-border)" }}>
                        <Link href={`/admin/local/grievances/${encodeURIComponent(t.public_reference)}`} className="font-mono font-bold underline">
                          {t.public_reference}
                        </Link>
                        <span className="tabular-nums font-bold">
                          {t.elapsed_percent}% · {t.breach_risk}{t.chronic_recurrence ? " · CHRONIC" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <section id="escalations" className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
        <h2 className="font-display text-base font-bold">Escalations Inbox ({escalations.length})</h2>
        {escalations.length === 0 ? (
          <p className="mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>No escalations logged.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {escalations.map((esc) => (
              <li key={esc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <div className="tabular-nums">
                  <p className="font-bold">{esc.grievance_public_reference ?? esc.id.slice(0, 8)} · {esc.escalation_type}</p>
                  <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>{esc.trigger_rule} · {esc.status}</p>
                </div>
                {esc.status === "OPEN" && (
                  <ActionButton
                    size="sm"
                    onAction={async () => {
                      try {
                        await apiRequest(`/api/v1/admin/state/escalations/${encodeURIComponent(esc.id)}/acknowledge`, {
                          method: "POST",
                          csrfToken: readCsrfCookie(),
                        });
                        showToast("success", "Escalation acknowledged.");
                        await load();
                      } catch (err) {
                        showToast("error", err instanceof Error ? err.message : "Could not acknowledge escalation.");
                      }
                    }}
                  >
                    Acknowledge
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminWorkspaceShell>
  );
}
