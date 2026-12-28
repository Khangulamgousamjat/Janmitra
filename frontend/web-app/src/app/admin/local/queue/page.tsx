"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertTriangle, Copy, ShieldAlert, Sparkles } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest } from "@/lib/apiClient";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface QueueRow {
  public_reference: string;
  title: string;
  status: string;
  priority: string;
  sensitive: boolean;
  identity_hiding: boolean;
  auto_close_blocked?: boolean;
  department_name: string;
  resolution_due_at: string | null;
  sla_state?: string | null;
  breach_risk_forecast?: string | null;
  escalation_alerts?: { type: string; status: string; trigger_rule?: string }[];
  active_escalations_count?: number;
  has_sla_alert?: boolean;
  ai_summary?: string | null;
  sentiment?: string | null;
  ai_confidence?: number | null;
  policy_gate_decision?: string | null;
  policy_gate_reason?: string | null;
  policy_rule_refs?: string[];
  rag_cases_count?: number;
  holistic_priority_score?: number | null;
  holistic_priority_level?: string | null;
  advisory_only?: boolean;
  is_verified_fact?: boolean;
  duplicate_candidates_count?: number;
  incident_reference?: string | null;
  incident_linked_count?: number;
}

/** STF-03 Enriched Agentic Grievance Queue (AI Summary, Sentiment, Confidence, Policy Gate, Duplicates, SLA Alerts). */
export default function LocalQueuePage() {
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [items, setItems] = useState<QueueRow[]>([]);
  const [perms, setPerms] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState<"" | "sensitive" | "sla" | "dup" | "reopened">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    setLoading(true);
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (search) qs.set("search", search);
    if (chip === "sensitive") qs.set("sensitive_only", "true");
    if (chip === "sla") qs.set("sla_alert_only", "true");
    if (chip === "dup") qs.set("duplicate_only", "true");
    if (chip === "reopened") qs.set("reopened_only", "true");
    Promise.all([
      apiRequest<{ permissions: string[] }>("/api/v1/officer/dashboard"),
      apiRequest<{ items: QueueRow[] }>(`/api/v1/officer/queue?${qs.toString()}`),
    ])
      .then(([dash, q]) => {
        setPerms(dash.data?.permissions ?? []);
        setItems(q.data?.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load queue."))
      .finally(() => setLoading(false));
  }, [isVerifiedStaff, status, search, chip]);

  return (
    <AdminWorkspaceShell
      title="Agentic Grievance Queue"
      subtitle="AI summary, sentiment, confidence, policy-gate reason, duplicate groups & SLA breach/escalation alerts."
      permissions={perms}
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            aria-label="Search queue"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID or title…"
            className="min-h-10 min-w-[200px] flex-1 rounded-xl border px-3 text-sm"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
          />
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-10 rounded-xl border px-3 text-sm font-semibold"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="PENDING_OFFICER_REVIEW">Pending Review</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="REOPENED">Reopened (Disputed)</option>
            <option value="REJECTED">Rejected</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["", "All"],
              ["sensitive", "Sensitive / Protected"],
              ["sla", "SLA / Escalation Alerts"],
              ["dup", "Duplicate Groups"],
              ["reopened", "Disputed / Reopened"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setChip(val)}
              className="inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-bold"
              style={{
                backgroundColor: chip === val ? "var(--jm-primary)" : "var(--jm-surface)",
                borderColor: chip === val ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                color: chip === val ? "#fff" : "var(--jm-text-primary)",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      ) : loading ? (
        <SkeletonCard />
      ) : items.length === 0 ? (
        <EmptyState
          title="No grievances match your filters."
          description="Try clearing the status, search, or alert filter chips."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((row) => (
            <li key={row.public_reference}>
              <Link
                href={`/admin/local/grievances/${encodeURIComponent(row.public_reference)}`}
                className="block space-y-2.5 rounded-2xl border p-4 transition-colors hover:bg-[#f4e9dc]"
                style={{
                  backgroundColor: "var(--jm-surface)",
                  borderColor: row.has_sla_alert
                    ? "var(--jm-status-danger-border)"
                    : row.sensitive
                      ? "var(--jm-primary)"
                      : "var(--jm-border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold">{row.title}</p>
                      {row.sensitive && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: "var(--jm-status-danger-bg)",
                            color: "var(--jm-status-danger)",
                          }}
                        >
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                          <span>Sensitive</span>
                        </span>
                      )}
                      {row.has_sla_alert && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                          style={{
                            backgroundColor: "var(--jm-status-warn-bg)",
                            color: "var(--jm-status-warn)",
                          }}
                        >
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {row.sla_state === "BREACHED"
                              ? "SLA BREACHED"
                              : row.active_escalations_count
                                ? `ESCALATED (${row.active_escalations_count})`
                                : `RISK: ${row.breach_risk_forecast}`}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                      {row.public_reference} · {row.department_name} · {row.priority}
                      {row.resolution_due_at
                        ? ` · Due ${new Date(row.resolution_due_at).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className="rounded-full px-3 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                  >
                    {row.status.replace(/_/g, " ")}
                  </span>
                </div>

                {/* Agentic Metadata Strip: Sentiment, Confidence, Holistic Priority, RAG & Duplicate Group */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold"
                    style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Sentiment: {row.sentiment ?? "NEUTRAL"}</span>
                  </span>
                  {row.ai_confidence != null && (
                    <span
                      className="tabular-nums rounded-full border px-2.5 py-0.5 font-bold"
                      style={{ borderColor: "var(--jm-border-subtle)" }}
                    >
                      Conf: {Math.round(row.ai_confidence * 100)}%
                    </span>
                  )}
                  {row.holistic_priority_score != null && (
                    <span
                      className="tabular-nums rounded-full border px-2.5 py-0.5 font-bold"
                      style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
                    >
                      Holistic Priority: {row.holistic_priority_score}/100 ({row.holistic_priority_level}) · 0% vol
                    </span>
                  )}
                  {(row.rag_cases_count ?? 0) > 0 && (
                    <span
                      className="tabular-nums rounded-full border px-2.5 py-0.5 font-bold"
                      style={{ borderColor: "var(--jm-border-subtle)" }}
                    >
                      RAG: {row.rag_cases_count} case(s)
                    </span>
                  )}
                  {(row.incident_reference || (row.duplicate_candidates_count ?? 0) > 0) && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-bold"
                      style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-primary)" }}
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {row.incident_reference
                          ? `Group ${row.incident_reference} (${row.incident_linked_count ?? 1})`
                          : `${row.duplicate_candidates_count} duplicate match(es)`}
                      </span>
                    </span>
                  )}
                </div>

                {/* AI Summary, Policy-Gate Reason & Non-Verified Advisory Disclaimer */}
                {(row.ai_summary || row.policy_gate_reason) && (
                  <div
                    className="space-y-1 rounded-xl border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--jm-bg-cream)",
                      borderColor: "var(--jm-border-subtle)",
                    }}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                      Unverified AI Advisory — Human Decides · No Auto-Reject · No Legal Liability
                    </p>
                    {row.ai_summary && (
                      <p style={{ color: "var(--jm-text-primary)" }}>
                        <strong>AI Summary:</strong> {row.ai_summary}
                      </p>
                    )}
                    {row.policy_gate_reason && (
                      <p style={{ color: row.auto_close_blocked ? "var(--jm-status-danger)" : "var(--jm-text-muted)" }}>
                        <strong>Policy Gate:</strong> {row.policy_gate_reason}
                        {row.policy_rule_refs && row.policy_rule_refs.length > 0
                          ? ` (${row.policy_rule_refs.slice(0, 4).join(", ")})`
                          : ""}
                      </p>
                    )}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminWorkspaceShell>
  );
}
