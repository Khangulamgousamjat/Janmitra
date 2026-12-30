"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatStatusLabel } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface TechHealthPayload {
  components: { name: string; status: string; detail: string }[];
  observability_configured: boolean;
  observability_message: string;
  dataset_imports: {
    id: string;
    source_filename: string;
    dataset_kind: string;
    checksum_prefix: string;
    rows_total: number;
    rows_loaded: number;
    rows_quarantined: number;
    imported_at: string;
  }[];
  backup_recovery: { status: string; retention_job_count: number; note: string };
  release_info: { app_version: string; schema_version: string; app_profile: string; app_env: string; cert_in_6h_tracking: boolean };
  incidents: { id: string; severity: string; metadata: { title?: string; summary?: string; cert_in_reported?: boolean }; occurred_at: string }[];
}

/** DEV-01..DEV-06 Technical Health, Integrations, Data/Vector Ops, Backups & Incident Records. */
export default function MainOpsPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [data, setData] = useState<TechHealthPayload | null>(
    () => peekApiCache<TechHealthPayload>("/api/v1/admin/main/tech/health")?.data ?? null,
  );
  const perms = sessionPreview?.permissions ?? [];
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState("WARN");
  const [summary, setSummary] = useState("");
  const [certIn, setCertIn] = useState(false);

  const load = useCallback(async () => {
    try {
      const ops = await apiRequest<TechHealthPayload>("/api/v1/admin/main/tech/health", {
        cacheTtlMs: 20_000,
      });
      setData(ops.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  return (
    <AdminWorkspaceShell
      title="Technical & AI Ops (DEV-01 to DEV-06)"
      subtitle="Live component health, integration posture, CSV imports, vector ops, DR readiness & CERT-In incidents."
      permissions={perms}
      navItems={MAIN_NAV_ITEMS}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
            <div className="text-sm">
              <p className="font-bold">AI Workflow Monitor (DEV-02 / ADM-09)</p>
              <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>{data.observability_message}</p>
            </div>
            <Link href="/admin/observability" className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold text-white" style={{ backgroundColor: "var(--jm-primary)" }}>
              Open AI Trace Monitor
            </Link>
          </section>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.components.map((c) => {
              const isHealthy = c.status === "UP" || c.status === "CONFIGURED" || c.status === "READY" || c.status === "POSTGRES_READY";
              const isUnset = c.status === "UNSET" || c.status === "NOT_CONFIGURED" || c.status === "CHECK_PATH";
              return (
                <div key={c.name} className="rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{c.name}</p>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: "var(--jm-bg-almond)",
                        color: isHealthy ? "var(--jm-status-ok)" : isUnset ? "var(--jm-text-muted)" : "var(--jm-primary)",
                      }}
                    >
                      {formatStatusLabel(c.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--jm-text-muted)" }}>{c.detail}</p>
                </div>
              );
            })}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold">Data &amp; Vector Index Ops (DEV-04)</h2>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onAction={async () => {
                    try {
                      const res = await apiRequest<{ mode: string }>("/api/v1/admin/main/tech/vector-reindex", {
                        method: "POST",
                        csrfToken: readCsrfCookie(),
                      });
                      showToast("success", `Re-index audit recorded (${res.data?.mode ?? "ok"}).`);
                    } catch (err) {
                      showToast("error", err instanceof Error ? err.message : "Vector re-index failed.");
                    }
                  }}
                >
                  Trigger Re-index
                </ActionButton>
              </div>
              <ul className="space-y-2 text-xs">
                {data.dataset_imports.map((b) => (
                  <li key={b.id} className="rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <p className="font-bold">{b.source_filename} ({b.dataset_kind})</p>
                    <p className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>
                      Loaded {b.rows_loaded}/{b.rows_total} · Quarantined {b.rows_quarantined} · sha256:{b.checksum_prefix}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
              <h2 className="font-display text-base font-bold">Backup, DR &amp; Release Info (DEV-05/06)</h2>
              <div className="rounded-xl border p-3 text-xs" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <p className="font-bold">{data.backup_recovery.status}</p>
                <p className="mt-1" style={{ color: "var(--jm-text-muted)" }}>{data.backup_recovery.note}</p>
                <p className="tabular-nums mt-1">Retention jobs logged: {data.backup_recovery.retention_job_count}</p>
              </div>
              <div className="rounded-xl border p-3 text-xs" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <p className="font-bold">Release v{data.release_info.app_version} · Schema {data.release_info.schema_version}</p>
                <p style={{ color: "var(--jm-text-muted)" }}>Profile: {data.release_info.app_profile} · Env: {data.release_info.app_env} · CERT-In 6h tracking ready</p>
              </div>
            </section>
          </div>

          <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
            <h2 className="font-display text-base font-bold">Technical Incident Log &amp; CERT-In Tracking (DEV-06)</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Incident title" className="min-h-10 rounded-xl border px-3 text-sm sm:col-span-2" style={{ borderColor: "var(--jm-border-strong)" }} />
              <ShutterSelect
                fullWidth
                value={severity}
                onChange={setSeverity}
                ariaLabel="Incident severity"
                options={[
                  { value: "INFO", label: "INFO" },
                  { value: "WARN", label: "WARN" },
                  { value: "HIGH", label: "HIGH" },
                  { value: "CRITICAL", label: "CRITICAL" },
                ]}
              />
            </div>
            <input type="text" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summary & containment notes…" className="min-h-10 w-full rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={certIn} onChange={(e) => setCertIn(e.target.checked)} />
                <span>Marked for CERT-In 6-hour reporting</span>
              </label>
              <ActionButton
                disabled={title.trim().length < 4 || summary.trim().length < 5}
                onAction={async () => {
                  try {
                    await apiRequest("/api/v1/admin/main/tech/incidents", {
                      method: "POST",
                      csrfToken: readCsrfCookie(),
                      body: { title, severity, summary, cert_in_reported: certIn },
                    });
                    setTitle("");
                    setSummary("");
                    setCertIn(false);
                    showToast("success", "Incident record saved.");
                    await load();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Could not record incident.");
                  }
                }}
              >
                Record Incident
              </ActionButton>
            </div>
            {data.incidents.length > 0 && (
              <ul className="space-y-2 pt-2 text-xs">
                {data.incidents.map((inc) => (
                  <li key={inc.id} className="rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold">
                        [{formatStatusLabel(inc.severity)}] {inc.metadata.title ?? "Incident"}
                        {inc.metadata.cert_in_reported && (
                          <span className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-status-danger)" }}>
                            CERT-In 6h
                          </span>
                        )}
                      </p>
                      <span className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>{new Date(inc.occurred_at).toLocaleString()}</span>
                    </div>
                    <p className="mt-1" style={{ color: "var(--jm-text-muted)" }}>{inc.metadata.summary ?? ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
