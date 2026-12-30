"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { DistrictHotspotMap, type HotspotAreaItem } from "@/components/admin/DistrictHotspotMap";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatStatusLabel } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface DupCandidateRow {
  id: string;
  source_public_reference: string | null;
  source_title?: string | null;
  source_status?: string | null;
  candidate_public_reference: string | null;
  candidate_title?: string | null;
  candidate_status?: string | null;
  combined_score: number;
  semantic_score: number;
  geo_score?: number;
  temporal_score?: number;
  review_state: string;
  incident_reference?: string | null;
}

interface IncidentMember {
  public_reference: string;
  title: string;
  status: string;
  priority: string;
  department_name: string;
}

interface IncidentGroupRow {
  id: string;
  incident_reference: string;
  title: string;
  status: string;
  linked_count: number;
  members: IncidentMember[];
  created_at: string;
}

/** Lead-only privacy-safe area counts, multi-factor duplicate candidates & root IncidentGroups. */
export default function LocalInsightsPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [areas, setAreas] = useState<HotspotAreaItem[]>(
    () => peekApiCache<{ items: HotspotAreaItem[] }>("/api/v1/officer/map-summary")?.data?.items ?? [],
  );
  const [dups, setDups] = useState<DupCandidateRow[]>(
    () => peekApiCache<{ items: DupCandidateRow[] }>("/api/v1/officer/duplicate-candidates")?.data?.items ?? [],
  );
  const [incidents, setIncidents] = useState<IncidentGroupRow[]>(
    () => peekApiCache<{ items: IncidentGroupRow[] }>("/api/v1/officer/incidents")?.data?.items ?? [],
  );
  const [notifyDrafts, setNotifyDrafts] = useState<Record<string, string>>({});
  const perms = sessionPreview?.permissions ?? [];
  const [loading, setLoading] = useState(
    () => !peekApiCache<{ items: IncidentGroupRow[] }>("/api/v1/officer/incidents"),
  );
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, d, inc] = await Promise.all([
        apiRequest<{ items: HotspotAreaItem[] }>("/api/v1/officer/map-summary", { cacheTtlMs: 20_000 }),
        apiRequest<{ items: DupCandidateRow[] }>("/api/v1/officer/duplicate-candidates", { cacheTtlMs: 20_000 }),
        apiRequest<{ items: IncidentGroupRow[] }>("/api/v1/officer/incidents", { cacheTtlMs: 20_000 }),
      ]);
      setAreas(m.data?.items ?? []);
      setDups(d.data?.items ?? []);
      setIncidents(inc.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restricted to lead admins.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  return (
    <AdminWorkspaceShell
      title="Clusters, Root Incidents & Area Summary"
      subtitle="Zero silent drops: linking complaints into a root incident preserves every citizen's unique Grievance ID and individual notifications."
      permissions={perms}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      ) : loading ? (
        <SkeletonCard />
      ) : (
        <div className="space-y-4">
          <DistrictHotspotMap areas={areas} />
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
              <h2 className="font-display text-lg font-bold">Aggregated Counts by Area</h2>
              <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                Privacy-safe counts only — no private citizen coordinates or identities.
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {areas.map((a) => (
                  <li key={a.area_name} className="flex items-center justify-between rounded-xl border px-3 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <span>{a.area_name}</span>
                    <span className="tabular-nums font-bold" style={{ color: "var(--jm-primary)" }}>
                      {a.grievance_count}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
              <h2 className="font-display text-lg font-bold">Duplicate Candidates ({dups.length})</h2>
              <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                Multi-factor score: 60% Semantic + 25% GPS/Geo + 15% Time Window.
              </p>
              {dups.length === 0 ? (
                <p className="mt-3 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                  No duplicate candidate links pending review.
                </p>
              ) : (
                <ul className="mt-3 space-y-3 text-xs">
                  {dups.map((d) => (
                    <li key={d.id} className="space-y-2 rounded-xl border p-3" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                      <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                        <span>
                          <strong>{d.source_public_reference}</strong> ↔ <strong>{d.candidate_public_reference}</strong>
                        </span>
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}>
                          {d.incident_reference ? `LINKED: ${d.incident_reference}` : d.review_state}
                        </span>
                      </div>
                      <p className="tabular-nums" style={{ color: "var(--jm-text-muted)" }}>
                        Combined {Math.round(d.combined_score * 100)}% · Semantic {Math.round(d.semantic_score * 100)}%
                        {d.geo_score != null ? ` · Geo ${Math.round(d.geo_score * 100)}%` : ""}
                        {d.temporal_score != null ? ` · Time ${Math.round(d.temporal_score * 100)}%` : ""}
                      </p>
                      {(d.source_title || d.candidate_title) && (
                        <p style={{ color: "var(--jm-text-secondary)" }}>
                          {d.source_title ?? "—"} / {d.candidate_title ?? "—"}
                        </p>
                      )}
                      {d.review_state === "PENDING" && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <ActionButton
                            size="sm"
                            onAction={async () => {
                              try {
                                const res = await apiRequest<{ incident_reference: string }>(
                                  `/api/v1/officer/duplicate-candidates/${encodeURIComponent(d.id)}/link-incident`,
                                  { method: "POST", csrfToken: readCsrfCookie() },
                                );
                                showToast(
                                  "success",
                                  `Linked into ${res.data?.incident_reference ?? "incident"} — both Grievance IDs preserved & citizens notified.`,
                                );
                                await load();
                              } catch (err) {
                                showToast("error", err instanceof Error ? err.message : "Could not link incident.");
                              }
                            }}
                          >
                            Link into Root Incident
                          </ActionButton>
                          <ActionButton
                            variant="outline"
                            size="sm"
                            onAction={async () => {
                              try {
                                await apiRequest(
                                  `/api/v1/officer/duplicate-candidates/${encodeURIComponent(d.id)}/dismiss`,
                                  { method: "POST", csrfToken: readCsrfCookie() },
                                );
                                showToast("info", "Candidate dismissed.");
                                await load();
                              } catch (err) {
                                showToast("error", err instanceof Error ? err.message : "Could not dismiss candidate.");
                              }
                            }}
                          >
                            Dismiss
                          </ActionButton>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Root Incident Groups (Zero Silent Drops!) */}
          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-lg font-bold">Root Incident Groups ({incidents.length})</h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
              Every linked grievance retains its own unique tracking ID, SLA, and individual citizen notifications.
            </p>
            {incidents.length === 0 ? (
              <p className="mt-3 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                No root incident groups created yet. Link a duplicate candidate above to consolidate reports.
              </p>
            ) : (
              <ul className="mt-3 space-y-3 text-xs">
                {incidents.map((inc) => (
                  <li key={inc.id} className="space-y-2.5 rounded-xl border p-4" style={{ backgroundColor: "var(--jm-bg-ginger-cream)", borderColor: "var(--jm-border-strong)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold" style={{ color: "var(--jm-primary)" }}>
                          {inc.incident_reference}
                        </span>{" "}
                        <span className="font-bold">— {inc.title}</span>
                      </div>
                      <span className="tabular-nums rounded-full px-2.5 py-0.5 font-bold" style={{ backgroundColor: "var(--jm-surface)", color: "var(--jm-primary)" }}>
                        {inc.linked_count} individual IDs preserved
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {inc.members.map((m) => (
                        <Link
                          key={m.public_reference}
                          href={`/admin/local/grievances/${encodeURIComponent(m.public_reference)}`}
                          className="rounded-lg border border-[var(--jm-border-subtle)] bg-[var(--jm-surface)] px-2.5 py-1 font-mono font-semibold transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]"
                        >
                          {m.public_reference} · {formatStatusLabel(m.status)}
                        </Link>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        value={notifyDrafts[inc.incident_reference] ?? ""}
                        onChange={(e) =>
                          setNotifyDrafts((prev) => ({ ...prev, [inc.incident_reference]: e.target.value }))
                        }
                        placeholder="Send individual update to all linked citizens (min 5 chars)…"
                        className="min-h-9 min-w-[220px] flex-1 rounded-xl border px-3 text-xs"
                        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
                      />
                      <ActionButton
                        size="sm"
                        disabled={(notifyDrafts[inc.incident_reference] ?? "").trim().length < 5}
                        onAction={async () => {
                          const msg = (notifyDrafts[inc.incident_reference] ?? "").trim();
                          try {
                            const res = await apiRequest<{ notified_count: number }>(
                              `/api/v1/officer/incidents/${encodeURIComponent(inc.incident_reference)}/notify`,
                              { method: "POST", csrfToken: readCsrfCookie(), body: { message: msg } },
                            );
                            setNotifyDrafts((prev) => ({ ...prev, [inc.incident_reference]: "" }));
                            showToast(
                              "success",
                              `Individual update queued for ${res.data?.notified_count ?? inc.linked_count} citizen(s).`,
                            );
                          } catch (err) {
                            showToast("error", err instanceof Error ? err.message : "Could not notify citizens.");
                          }
                        }}
                      >
                        Notify All Citizens
                      </ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AdminWorkspaceShell>
  );
}
