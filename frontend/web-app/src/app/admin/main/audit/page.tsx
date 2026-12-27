"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, ShieldAlert } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { webEnv } from "@/lib/env";

interface AuditRow {
  id: string;
  actor_type: string;
  action: string;
  entity_type: string;
  entity_id: string;
  reason: string | null;
  outcome: string;
  occurred_at: string;
}

interface SecurityPayload {
  security_events: { id: string; event_type: string; severity: string; occurred_at: string }[];
  data_access_events: { id: string; actor_id: string; subject_type: string; access_type: string; purpose_code: string; occurred_at: string }[];
}

/** SA-05 Immutable Audit, Security & Data Access Logs. */
export default function MainAuditPage() {
  const { showToast } = useAppUi();
  const [tab, setTab] = useState<"audit" | "security" | "access">("audit");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (requested === "audit" || requested === "security" || requested === "access") {
      setTab(requested);
    }
  }, []);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [sec, setSec] = useState<SecurityPayload>({ security_events: [], data_access_events: [] });
  const [perms, setPerms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = actionFilter.trim() ? `?action=${encodeURIComponent(actionFilter.trim())}` : "";
      const [ov, aRes, sRes] = await Promise.all([
        apiRequest<{ permissions: string[] }>("/api/v1/admin/main/overview"),
        apiRequest<{ items: AuditRow[] }>(`/api/v1/admin/main/audit-logs${qs}`),
        apiRequest<SecurityPayload>("/api/v1/admin/main/security-logs"),
      ]);
      setPerms(ov.data?.permissions ?? []);
      setAudits(aRes.data?.items ?? []);
      setSec(sRes.data ?? { security_events: [], data_access_events: [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExportCsv = async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45_000);
    try {
      const res = await fetch(`${webEnv.apiBaseUrl}/api/v1/admin/main/audit-logs/export`, {
        method: "GET",
        credentials: "include",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Export failed (${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "janmitra-audit-logs.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("success", "Audit CSV exported (action logged).");
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      showToast(
        "error",
        isAbort
          ? "Export timed out while server woke up. Please retry."
          : err instanceof Error
            ? err.message
            : "Could not export CSV.",
      );
    } finally {
      window.clearTimeout(timer);
    }
  };

  return (
    <AdminWorkspaceShell
      title="Audit, Security & Data Access Logs (SA-05)"
      subtitle="Append-only immutable logs — viewing or exporting logs is itself recorded."
      permissions={perms}
      navItems={MAIN_NAV_ITEMS}
    >
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border p-3 text-xs font-semibold" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-border-subtle)" }}>
        <ShieldAlert className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
        <span>Tamper-protection active: audit logs and official grievance history cannot be deleted via API or UI.</span>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : loading ? (
        <SkeletonCard />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(["audit", "security", "access"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className="inline-flex min-h-9 items-center rounded-full border px-4 text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: tab === t ? "var(--jm-primary)" : "var(--jm-surface)",
                    borderColor: tab === t ? "var(--jm-primary)" : "var(--jm-border-strong)",
                    color: tab === t ? "#fff" : "var(--jm-text-primary)",
                  }}
                >
                  {t === "access" ? "Data Access" : `${t} Logs`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {tab === "audit" && (
                <input
                  type="search"
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  placeholder="Filter by action…"
                  className="min-h-9 rounded-xl border px-3 text-xs"
                  style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}
                />
              )}
              <ActionButton size="sm" onAction={handleExportCsv}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </ActionButton>
            </div>
          </div>

          {tab === "audit" && (
            <ul className="space-y-2 text-xs">
              {audits.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div>
                    <p className="font-mono font-bold">{r.action} <span style={{ color: "var(--jm-text-muted)" }}>({r.outcome})</span></p>
                    <p style={{ color: "var(--jm-text-muted)" }}>{r.actor_type} · {r.entity_type}:{r.entity_id}{r.reason ? ` — ${r.reason}` : ""}</p>
                  </div>
                  <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(r.occurred_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}

          {tab === "security" && (
            <ul className="space-y-2 text-xs">
              {sec.security_events.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: s.severity === "HIGH" || s.severity === "CRITICAL" ? "var(--jm-status-danger)" : "var(--jm-primary)" }}>{s.severity}</span>
                    <span className="font-mono font-bold">{s.event_type}</span>
                  </div>
                  <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(s.occurred_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}

          {tab === "access" && (
            <ul className="space-y-2 text-xs">
              {sec.data_access_events.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div>
                    <p className="font-bold">{d.subject_type} · {d.access_type}</p>
                    <p style={{ color: "var(--jm-text-muted)" }}>Purpose: {d.purpose_code}</p>
                  </div>
                  <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(d.occurred_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </AdminWorkspaceShell>
  );
}
