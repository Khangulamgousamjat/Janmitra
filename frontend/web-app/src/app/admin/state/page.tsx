"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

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
  const [data, setData] = useState<StateOverview | null>(null);
  const [escalations, setEscalations] = useState<EscalationRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [ov, esc] = await Promise.all([
        apiRequest<StateOverview>("/api/v1/admin/state/overview"),
        apiRequest<{ items: EscalationRow[] }>("/api/v1/admin/state/escalations"),
      ]);
      setData(ov.data ?? null);
      setEscalations(esc.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "State Admin access required.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
