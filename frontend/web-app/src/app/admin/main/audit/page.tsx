"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Download, ShieldAlert } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { webEnv } from "@/lib/env";
import { formatEventLabel, formatRoleLabel, formatStatusLabel } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface AiActorLog {
  actor: string;
  model: string;
  confidence: number;
  timestamp: string;
  reasoning: string;
}

interface AuditRow {
  id: string;
  actor?: string;
  actor_type: string;
  action: string;
  entity_type: string;
  entity_id: string;
  reason: string | null;
  outcome: string;
  ai_actor_log?: AiActorLog | null;
  occurred_at: string;
}

interface SecurityPayload {
  security_events: { id: string; event_type: string; severity: string; occurred_at: string }[];
  data_access_events: { id: string; actor_id: string; subject_type: string; access_type: string; purpose_code: string; occurred_at: string }[];
}

/** SA-05 Immutable Audit, Security & Data Access Logs. */
export default function MainAuditPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [tab, setTab] = useState<"audit" | "security" | "access">("audit");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (requested === "audit" || requested === "security" || requested === "access") {
      setTab(requested);
    }
  }, []);
  const [audits, setAudits] = useState<AuditRow[]>(
    () => peekApiCache<{ items: AuditRow[] }>("/api/v1/admin/main/audit-logs")?.data?.items ?? [],
  );
  const [sec, setSec] = useState<SecurityPayload>(
    () =>
      peekApiCache<SecurityPayload>("/api/v1/admin/main/security-logs")?.data ?? {
        security_events: [],
        data_access_events: [],
      },
  );
  const perms = sessionPreview?.permissions ?? [];
  const [loading, setLoading] = useState(
    () => !peekApiCache<{ items: AuditRow[] }>("/api/v1/admin/main/audit-logs"),
  );
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState("");
  const [actorFilter, setActorFilter] = useState<"" | "AI_SYSTEM" | "HUMAN">("");

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (actionFilter.trim()) params.set("action", actionFilter.trim());
      if (actorFilter) params.set("actor_type", actorFilter);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const [aRes, sRes] = await Promise.all([
        apiRequest<{ items: AuditRow[] }>(`/api/v1/admin/main/audit-logs${qs}`, {
          cacheTtlMs: 15_000,
        }),
        apiRequest<SecurityPayload>("/api/v1/admin/main/security-logs", {
          cacheTtlMs: 15_000,
        }),
      ]);
      setAudits(aRes.data?.items ?? []);
      setSec(sRes.data ?? { security_events: [], data_access_events: [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    } finally {
      setLoading(false);
    }
  }, [actionFilter, actorFilter]);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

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
            <div className="flex flex-wrap items-center gap-2">
              {tab === "audit" && (
                <>
                  {(
                    [
                      ["", "All Actors"],
                      ["AI_SYSTEM", "AI System"],
                      ["HUMAN", "Human Officers"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setActorFilter(val)}
                      className="inline-flex min-h-9 items-center rounded-full border px-3 text-[11px] font-bold"
                      style={{
                        backgroundColor:
                          actorFilter === val ? "var(--jm-primary)" : "var(--jm-surface)",
                        borderColor:
                          actorFilter === val ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                        color: actorFilter === val ? "#fff" : "var(--jm-text-primary)",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  <input
                    type="search"
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value)}
                    placeholder="Filter by action…"
                    className="min-h-9 rounded-xl border px-3 text-xs"
                    style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}
                  />
                </>
              )}
              <ActionButton size="sm" onAction={handleExportCsv}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </ActionButton>
            </div>
          </div>

          {tab === "audit" && (
            <ul className="space-y-2 text-xs">
              {audits.map((r) => {
                const isAi = r.actor_type === "AI_SYSTEM";
                return (
                  <li key={r.id} className="space-y-2 rounded-2xl border p-3.5" style={{ backgroundColor: "var(--jm-surface)", borderColor: isAi ? "var(--jm-primary)" : "var(--jm-border-subtle)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                          style={{
                            backgroundColor: isAi ? "var(--jm-primary)" : "var(--jm-bg-almond)",
                            color: isAi ? "#fff" : "var(--jm-text-primary)",
                          }}
                        >
                          {formatRoleLabel(r.actor_type)}
                        </span>
                        <p className="font-bold">{formatEventLabel(r.action)} <span style={{ color: "var(--jm-text-muted)" }}>({formatStatusLabel(r.outcome)})</span></p>
                      </div>
                      <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(r.occurred_at).toLocaleString()}</span>
                    </div>
                    <p style={{ color: "var(--jm-text-muted)" }}>{formatEventLabel(r.entity_type)} · {r.entity_id}{r.reason ? ` — ${r.reason}` : ""}</p>
                    {isAi && r.ai_actor_log && (
                      <div
                        className="overflow-hidden rounded-xl border"
                        style={{
                          backgroundColor: "var(--jm-bg-cream)",
                          borderColor: "var(--jm-border-subtle)",
                        }}
                      >
                        <pre
                          className="jm-shutter-scroll overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed"
                          style={{ color: "var(--jm-text-primary)" }}
                        >
                          {JSON.stringify(r.ai_actor_log, null, 2)}
                        </pre>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {tab === "security" && (
            <ul className="space-y-2 text-xs">
              {sec.security_events.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: s.severity === "HIGH" || s.severity === "CRITICAL" ? "var(--jm-status-danger)" : "var(--jm-primary)" }}>{formatStatusLabel(s.severity)}</span>
                    <span className="font-bold">{formatEventLabel(s.event_type)}</span>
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
                    <p className="font-bold">{formatEventLabel(d.subject_type)} · {formatEventLabel(d.access_type)}</p>
                    <p style={{ color: "var(--jm-text-muted)" }}>Purpose: {formatEventLabel(d.purpose_code)}</p>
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
