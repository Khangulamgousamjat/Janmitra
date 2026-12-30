"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import { Sparkles, Download, FileText } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { ThemedAudioPlayer, downloadAuthenticatedMedia } from "@/components/media/ThemedAudioPlayer";
import { ThemedVideoPlayer } from "@/components/media/ThemedVideoPlayer";
import { CaseTraceabilityChain } from "@/components/workflow/CaseTraceabilityChain";
import { EscalationLadderCard } from "@/components/workflow/EscalationLadderCard";
import { FieldVerificationPanel } from "@/components/workflow/FieldVerificationPanel";
import { SilentCitizenStatusCard } from "@/components/workflow/SilentCitizenStatusCard";
import { TaskCoordinationPanel } from "@/components/workflow/TaskCoordinationPanel";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { Conflict409Banner } from "@/components/ui/Conflict409Banner";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { ApiClientError, apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { webEnv } from "@/lib/env";
import { formatEventLabel, formatStatusLabel, humanizeText } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface RagPrecedent {
  source_record_id: string;
  rank: number;
  similarity_score: number;
  evidence_summary: string;
  taluka?: string | null;
  status?: string | null;
  resolution_text?: string | null;
  resolution_actor?: string | null;
  citizen_feedback?: string | null;
  sla_days?: number | null;
}

interface StaffDetailPayload {
  public_reference: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  sensitive: boolean;
  identity_hiding: boolean;
  department_name: string;
  category_name: string;
  version: number;
  active_assignee: { id: string; display_name: string } | null;
  incident_group?: {
    incident_reference: string;
    title: string;
    status: string;
    linked_grievances_count: number;
    peer_references: string[];
    individual_id_preserved: boolean;
  } | null;
  ai_advisory: {
    rationale_summary?: string;
    policy_rule_ref?: string | null;
    confidence?: number | null;
    sentiment?: string | null;
    duplicate_candidates_count: number;
    rag_retrieval_method?: string | null;
    rag_evidence_rationale?: string | null;
    rag_precedents?: RagPrecedent[];
    verification_disclaimer?: string;
    holistic_priority?: {
      score: number;
      level: string;
      severity_score: number;
      urgency_score: number;
      affected_population_score: number;
      rationale: string;
    } | null;
    ethics_guardrails?: {
      auto_reject_forbidden?: boolean;
      legal_liability_forbidden?: boolean;
      sensitive_auto_close_forbidden?: boolean;
      liability_cue_detected?: boolean;
    };
    explainability?: {
      confidence?: number | null;
      retrieved_cases_count?: number;
      retrieved_case_ids?: string[];
      exact_policy_rules?: string[];
      why_human_review?: string;
    };
  };
  internal_notes: { id: string; body: string; created_at: string }[];
  clarifications: { id: string; question: string; status: string }[];
  evidence?: {
    id: string;
    original_filename: string;
    file_kind: string;
    evidence_stage?: string;
    scan_status?: string;
    download_url: string;
  }[];
  before_after_evidence?: {
    before: { id: string; original_filename: string; download_url: string }[];
    after: { id: string; original_filename: string; download_url: string }[];
  };
  work_orders?: {
    external_reference: string;
    mock_mode: boolean;
    status: string;
    payload_hash: string;
  }[];
  notifications_dispatched?: {
    event_type: string;
    channel: string;
    status: string;
  }[];
  permissions: string[];
}

/** STF-04..07 Staff Review & Action Detail (flag-gated Worker vs Lead controls!). */
export default function StaffGrievanceDetailPage() {
  const params = useParams<{ id: string }>();
  const publicRef = decodeURIComponent(params?.id ?? "");
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);

  const [detail, setDetail] = useState<StaffDetailPayload | null>(null);
  const [staffList, setStaffList] = useState<{ id: string; display_name: string }[]>([]);
  const [assigneeId, setAssigneeId] = useState("");
  const [assignReason, setAssignReason] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [clarQ, setClarQ] = useState("");
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<StaffDetailPayload>(
        `/api/v1/officer/grievances/${encodeURIComponent(publicRef)}`,
      );
      const d = res.data ?? null;
      setDetail(d);
      if (d?.permissions.includes("grievance.assign")) {
        apiRequest<{ items: { id: string; display_name: string }[] }>("/api/v1/admin/local/staff-list")
          .then((s) => setStaffList(s.data?.items ?? []))
          .catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load case.");
    }
  }, [publicRef]);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  if (error || !detail) {
    return (
      <AdminWorkspaceShell title="Case Review" subtitle={publicRef}>
        {error ? (
          <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {error}
          </p>
        ) : (
          <SkeletonCard />
        )}
      </AdminWorkspaceShell>
    );
  }

  const canApproveReject = detail.permissions.includes("grievance.reject.approve");
  const canAssign = detail.permissions.includes("grievance.assign");

  const runAction = async (action: string) => {
    try {
      await apiRequest(`/api/v1/grievances/${encodeURIComponent(detail.public_reference)}/actions`, {
        method: "POST",
        csrfToken: readCsrfCookie(),
        body: {
          action,
          reason: actionReason,
          expected_version: detail.version,
        },
      });
      setConflict(false);
      setActionReason("");
      showToast("success", `Action ${action} recorded.`);
      await load();
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 409) {
        setConflict(true);
      } else {
        showToast("error", err instanceof Error ? err.message : "Action failed.");
      }
      throw err;
    }
  };

  return (
    <AdminWorkspaceShell
      title={detail.title}
      subtitle={`${detail.department_name} · ${detail.category_name}`}
      permissions={detail.permissions}
    >
      {conflict && (
        <Conflict409Banner
          unsavedDraftCopy={actionReason}
          onReloadLatest={() => {
            setConflict(false);
            void load();
          }}
        />
      )}

      {/* Main complaint */}
      <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CopyableIdPill value={detail.public_reference} />
          <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}>
            {formatStatusLabel(detail.status)} · v{detail.version}
          </span>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
          {detail.description}
        </p>
        <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          Primary Assignee: <strong>{detail.active_assignee?.display_name ?? "Unassigned"}</strong>
          {detail.identity_hiding ? " · Identity-Hidden Protected Case" : ""}
        </p>
        {detail.incident_group && (
          <div
            className="rounded-xl border px-3 py-2 text-xs font-semibold"
            style={{
              backgroundColor: "var(--jm-bg-almond)",
              borderColor: "var(--jm-border-subtle)",
              color: "var(--jm-primary)",
            }}
          >
            Root Incident: <span className="font-mono font-bold">{detail.incident_group.incident_reference}</span>{" "}
            ({detail.incident_group.linked_grievances_count} reports linked · individual ID preserved)
            {detail.incident_group.peer_references.length > 0 && (
              <span className="ml-1 font-normal" style={{ color: "var(--jm-text-secondary)" }}>
                · Peers: {detail.incident_group.peer_references.join(", ")}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Connected end-to-end Traceability Chain */}
      <CaseTraceabilityChain
        role={sessionPreview?.role}
        data={{
          public_reference: detail.public_reference,
          status: detail.status,
          version: detail.version,
          category_name: detail.category_name,
          department_name: detail.department_name,
          sensitive: detail.sensitive,
          identity_hiding: detail.identity_hiding,
          active_assignee: detail.active_assignee,
          evidence_count: detail.evidence?.length ?? 0,
          before_count: detail.before_after_evidence?.before.length ?? 0,
          after_count: detail.before_after_evidence?.after.length ?? 0,
          work_orders_count: detail.work_orders?.length ?? 0,
          notifications_count: detail.notifications_dispatched?.length ?? 0,
          policy_rule_ref: detail.ai_advisory.policy_rule_ref,
          ai_confidence: detail.ai_advisory.confidence ?? detail.ai_advisory.explainability?.confidence,
          rag_count:
            detail.ai_advisory.rag_precedents?.length ??
            detail.ai_advisory.explainability?.retrieved_cases_count ??
            0,
          exact_rules_count: detail.ai_advisory.explainability?.exact_policy_rules?.length ?? 0,
          incident_ref: detail.incident_group?.incident_reference ?? null,
        }}
      />

      {/* Citizen Voice Note Audio Attachments — custom JanMitra Audio Player + Download */}
      {(detail.evidence ?? []).some((e) => e.file_kind === "AUDIO") && (
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
        >
          <h2 className="font-display text-base font-bold">
            Citizen Voice Note ({(detail.evidence ?? []).filter((e) => e.file_kind === "AUDIO").length})
          </h2>
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Original audio recording submitted by the citizen (private authenticated stream with download).
          </p>
          <div className="space-y-2.5">
            {(detail.evidence ?? [])
              .filter((e) => e.file_kind === "AUDIO")
              .map((aud) => (
                <ThemedAudioPlayer
                  key={aud.id}
                  src={`${webEnv.apiBaseUrl}${aud.download_url}`}
                  filename={aud.original_filename}
                />
              ))}
          </div>
        </section>
      )}

      {/* Citizen Videos & Attached Documents — custom JanMitra Video Player + Download */}
      {(detail.evidence ?? []).some((e) => e.file_kind === "VIDEO" || e.file_kind === "PDF") && (
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-base font-bold">
            Attached Videos &amp; Documents (
            {(detail.evidence ?? []).filter((e) => e.file_kind === "VIDEO" || e.file_kind === "PDF").length})
          </h2>
          <div className="space-y-3">
            {(detail.evidence ?? [])
              .filter((e) => e.file_kind === "VIDEO")
              .map((vid) => (
                <ThemedVideoPlayer
                  key={vid.id}
                  src={`${webEnv.apiBaseUrl}${vid.download_url}`}
                  filename={vid.original_filename}
                />
              ))}
            {(detail.evidence ?? [])
              .filter((e) => e.file_kind === "PDF")
              .map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                  style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
                >
                  <span className="inline-flex min-w-0 items-center gap-2 text-xs font-bold">
                    <FileText className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                    <span className="truncate">{doc.original_filename}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void downloadAuthenticatedMedia(
                        `${webEnv.apiBaseUrl}${doc.download_url}`,
                        doc.original_filename,
                      ).catch(() => {
                        window.open(`${webEnv.apiBaseUrl}${doc.download_url}`, "_blank", "noopener,noreferrer");
                      });
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-full border bg-white px-3 text-[11px] font-bold hover:bg-[#f4e9dc]"
                    style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download PDF</span>
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Visibly Separate AI Advisory Panel */}
      <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-bg-ginger-cream)", borderColor: "var(--jm-border-strong)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>AI Advisory (Human Decides)</span>
          </p>
          <ActionButton
            variant="outline"
            size="sm"
            onAction={async () => {
              try {
                const res = await apiRequest<{ provider?: string; model?: string }>(
                  `/api/v1/agents/grievances/${encodeURIComponent(detail.public_reference)}/run`,
                  { method: "POST", csrfToken: readCsrfCookie() },
                );
                showToast(
                  "success",
                  `AI analysis updated (${res.data?.provider ?? "ok"} · ${res.data?.model ?? ""}).`,
                );
                await load();
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Could not run AI pipeline.");
                throw err;
              }
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Run AI Analysis</span>
          </ActionButton>
        </div>
        <p className="mt-1.5 text-sm">
          {detail.ai_advisory.rationale_summary ?? "No AI pipeline run recorded yet."}
        </p>

        {/* Section F: Safety, Ethics & Non-Verified Advisory Banner */}
        <div
          className="mt-3 space-y-2 rounded-xl border p-3 text-xs"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
        >
          <div className="flex flex-wrap gap-1.5 text-[10px] font-extrabold uppercase tracking-wider">
            <span className="rounded-full px-2.5 py-0.5 text-white" style={{ backgroundColor: "var(--jm-status-danger)" }}>
              No Auto-Reject
            </span>
            <span className="rounded-full px-2.5 py-0.5 text-white" style={{ backgroundColor: "var(--jm-status-danger)" }}>
              No Legal Liability
            </span>
            <span className="rounded-full px-2.5 py-0.5 text-white" style={{ backgroundColor: "var(--jm-primary)" }}>
              Sensitive Never Auto-Closed
            </span>
            <span className="rounded-full border px-2.5 py-0.5" style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-primary)" }}>
              Advisory Only — Not Verified Fact
            </span>
          </div>
          {detail.ai_advisory.holistic_priority && (
            <p className="tabular-nums font-semibold" style={{ color: "var(--jm-text-primary)" }}>
              Holistic Priority: {detail.ai_advisory.holistic_priority.score}/100 ({detail.ai_advisory.holistic_priority.level}) —{" "}
              Severity {detail.ai_advisory.holistic_priority.severity_score}/40 (40%) ·{" "}
              Urgency {detail.ai_advisory.holistic_priority.urgency_score}/35 (35%) ·{" "}
              Affected Population {detail.ai_advisory.holistic_priority.affected_population_score}/25 (25%) ·{" "}
              Raw Volume: 0%
            </p>
          )}
          <p style={{ color: "var(--jm-text-muted)" }}>
            {detail.ai_advisory.verification_disclaimer ??
              "AI advisory only — summaries, risk scores, priority scores, and image assessments are NOT verified facts and require human officer verification."}
          </p>
        </div>

        <p className="tabular-nums mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
          Confidence: {detail.ai_advisory.confidence != null ? `${Math.round(detail.ai_advisory.confidence * 100)}%` : "—"}
          {" "}· Rule refs: {detail.ai_advisory.policy_rule_ref ?? "—"}
          {detail.ai_advisory.sentiment ? ` · Sentiment: ${formatStatusLabel(detail.ai_advisory.sentiment)}` : ""}
          {" "}· Duplicate candidates: {detail.ai_advisory.duplicate_candidates_count}
          {detail.ai_advisory.rag_retrieval_method
            ? ` · RAG: ${formatEventLabel(detail.ai_advisory.rag_retrieval_method)}`
            : ""}
        </p>

        {detail.ai_advisory.rag_precedents && detail.ai_advisory.rag_precedents.length > 0 && (
          <div
            className="mt-3 space-y-2 rounded-xl border p-3.5 text-xs"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                Similar Past Cases ({detail.ai_advisory.rag_precedents.length} · Supporting Evidence Only)
              </p>
              <span className="font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                Not the final decision
              </span>
            </div>
            {detail.ai_advisory.rag_evidence_rationale && (
              <p style={{ color: "var(--jm-text-secondary)" }}>
                {humanizeText(detail.ai_advisory.rag_evidence_rationale)}
              </p>
            )}
            <ul className="space-y-2">
              {detail.ai_advisory.rag_precedents.map((p) => (
                <li
                  key={`${p.source_record_id}-${p.rank}`}
                  className="rounded-lg border p-2.5"
                  style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <span className="tabular-nums">
                      #{p.rank} · {p.source_record_id}
                      {p.taluka ? ` · ${p.taluka}` : ""}
                      {p.status ? ` · ${formatStatusLabel(p.status)}` : ""}
                    </span>
                    <span className="tabular-nums" style={{ color: "var(--jm-primary)" }}>
                      {Math.round(p.similarity_score * 100)}% match
                    </span>
                  </div>
                  <p className="mt-1" style={{ color: "var(--jm-text-secondary)" }}>
                    {p.resolution_text
                      ? `Past resolution (${formatEventLabel(p.resolution_actor ?? "STAFF")}): ${humanizeText(p.resolution_text)}`
                      : p.evidence_summary}
                  </p>
                  {p.citizen_feedback && (
                    <p className="mt-0.5" style={{ color: "var(--jm-text-muted)" }}>
                      Feedback: {p.citizen_feedback}
                      {p.sla_days != null ? ` · ${p.sla_days}d SLA` : ""}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Before / After Resolution Photo Verification */}
      <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
        <div>
          <h2 className="font-display text-base font-bold">Before / After Resolution Verification</h2>
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Upload JPG/PNG proof so the citizen can visually compare before confirming closure. Uploaded images are NOT auto-verified by AI — human visual inspection is required.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["RESOLUTION_BEFORE", "RESOLUTION_AFTER"] as const).map((stage) => {
            const label = stage === "RESOLUTION_BEFORE" ? "Before Photo" : "After Photo";
            const items =
              stage === "RESOLUTION_BEFORE"
                ? detail.before_after_evidence?.before ?? []
                : detail.before_after_evidence?.after ?? [];
            return (
              <div key={stage} className="space-y-2 rounded-xl border p-3" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                    {label} ({items.length})
                  </span>
                  <label className="inline-flex min-h-8 cursor-pointer items-center rounded-full border px-3 text-[11px] font-bold" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}>
                    <span>Upload {label}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          const resp = await fetch(
                            `${webEnv.apiBaseUrl}/api/v1/officer/grievances/${encodeURIComponent(detail.public_reference)}/resolution-evidence?stage=${stage}`,
                            {
                              method: "POST",
                              credentials: "include",
                              headers: readCsrfCookie()
                                ? { "X-CSRF-Token": readCsrfCookie()! }
                                : {},
                              body: fd,
                            },
                          );
                          if (!resp.ok) throw new Error("Upload rejected.");
                          showToast("success", `${label} uploaded.`);
                          await load();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Upload failed.");
                        }
                      }}
                    />
                  </label>
                </div>
                {items.length === 0 ? (
                  <p className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                    No {label.toLowerCase()} uploaded yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {items.map((img) => (
                      <div key={img.id} className="overflow-hidden rounded-lg border" style={{ borderColor: "var(--jm-border-subtle)" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`${webEnv.apiBaseUrl}${img.download_url}`}
                          alt={`${label}: ${img.original_filename}`}
                          className="h-28 w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Work Orders, Webhooks & Multi-Channel Updates */}
      <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold">Work Orders &amp; Dispatched Channels</h2>
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              PII-free webhook dispatch (n8n/Zapier or mock) + Email &amp; simulated WhatsApp status updates.
            </p>
          </div>
          <ActionButton
            size="sm"
            variant="outline"
            onAction={async () => {
              try {
                const res = await apiRequest<{ external_reference: string; status: string }>(
                  `/api/v1/grievances/${encodeURIComponent(detail.public_reference)}/work-order`,
                  { method: "POST", csrfToken: readCsrfCookie() },
                );
                showToast(
                  "success",
                  `Webhook ${res.data?.status ?? "logged"}: ${res.data?.external_reference ?? ""}`,
                );
                await load();
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Could not dispatch webhook.");
              }
            }}
          >
            Dispatch Webhook / Work Order
          </ActionButton>
        </div>
        {detail.work_orders && detail.work_orders.length > 0 && (
          <ul className="space-y-1.5 text-xs">
            {detail.work_orders.map((w) => (
              <li
                key={w.external_reference}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 font-mono"
                style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
              >
                <span>{w.external_reference}</span>
                <span className="font-bold" style={{ color: w.mock_mode ? "var(--jm-primary)" : "var(--jm-status-ok)" }}>
                  {formatStatusLabel(w.status)} ({w.mock_mode ? "Mock" : "Live"})
                </span>
              </li>
            ))}
          </ul>
        )}
        {detail.notifications_dispatched && detail.notifications_dispatched.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {detail.notifications_dispatched.slice(0, 8).map((n, idx) => (
              <span
                key={`${n.event_type}-${n.channel}-${idx}`}
                className="rounded-full border px-2.5 py-0.5 font-semibold"
                style={{ borderColor: "var(--jm-border-subtle)" }}
              >
                {formatEventLabel(n.channel)}: {formatEventLabel(n.event_type)} ({formatStatusLabel(n.status)})
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Actions Panel — Flag-Gated! */}
      <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
        <h2 className="font-display text-base font-bold">Workflow Actions</h2>
        <textarea
          value={actionReason}
          onChange={(e) => setActionReason(e.target.value)}
          placeholder="Summary / reason for action (required for Resolve, Reject, or Recommend Rejection)…"
          className="min-h-20 w-full rounded-xl border p-3 text-sm"
          style={{ borderColor: "var(--jm-border-strong)" }}
        />
        <div className="flex flex-wrap gap-2">
          <ActionButton variant="outline" size="sm" onAction={() => runAction("START_WORK")}>
            Start Work
          </ActionButton>
          <ActionButton size="sm" onAction={() => runAction("RESOLVE")}>
            Mark Resolved
          </ActionButton>
          {canApproveReject ? (
            <ActionButton variant="danger" size="sm" onAction={() => runAction("REJECT")}>
              Approve Rejection
            </ActionButton>
          ) : (
            <ActionButton variant="danger" size="sm" onAction={() => runAction("RECOMMEND_REJECTION")}>
              Recommend Rejection
            </ActionButton>
          )}
        </div>
      </section>

      {/* Lead-only Assignment / Reassignment */}
      {canAssign && (
        <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
          <h2 className="font-display text-base font-bold">Assign / Reassign (Lead Only)</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              aria-label="Select assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="min-h-10 rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              <option value="">Choose staff member…</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>{s.display_name}</option>
              ))}
            </select>
            <input
              type="text"
              value={assignReason}
              onChange={(e) => setAssignReason(e.target.value)}
              placeholder="Mandatory reason for assignment"
              className="min-h-10 rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </div>
          <ActionButton
            size="sm"
            disabled={!assigneeId || assignReason.trim().length < 3}
            onAction={async () => {
              try {
                await apiRequest(`/api/v1/grievances/${encodeURIComponent(detail.public_reference)}/assign`, {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: {
                    assignee_user_id: assigneeId,
                    assignment_type: "PRIMARY",
                    reason: assignReason,
                    expected_version: detail.version,
                  },
                });
                showToast("success", "Assigned successfully.");
                setAssignReason("");
                await load();
              } catch (err) {
                if (err instanceof ApiClientError && err.statusCode === 409) {
                  setConflict(true);
                } else {
                  showToast("error", err instanceof Error ? err.message : "Assignment failed.");
                }
                throw err;
              }
            }}
          >
            Assign Primary Owner
          </ActionButton>
        </section>
      )}

      {/* Extension 03: Multi-Department Linked Tasks, Dependencies & Hand-Off Loop Guard */}
      <div id="task-coordination" className="scroll-mt-20">
        <TaskCoordinationPanel publicRef={detail.public_reference} mode="staff" onParentRefresh={() => void load()} />
      </div>

      {/* Extension 04: Field Verification & Anti-Spoofing (Human Review Mandatory) */}
      <div id="field-verification" className="scroll-mt-20">
        <FieldVerificationPanel publicRef={detail.public_reference} />
      </div>

      {/* Extension 05: Silent Citizen Reminders & Silence ≠ Agreement Guard */}
      <SilentCitizenStatusCard publicRef={detail.public_reference} />

      {/* Extension 07: Reopening & 3-Tier SLA Escalation Ladder (Simulated Clock) */}
      <div id="escalation-ladder" className="scroll-mt-20">
        <EscalationLadderCard publicRef={detail.public_reference} />
      </div>

      {/* Clarification & Internal Note */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-2 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <h2 className="font-display text-base font-bold">Request Clarification</h2>
          <p className="text-xs" style={{ color: "var(--jm-status-warn)" }}>
            Note: Clarifications never pause, reset, or extend SLA.
          </p>
          <input
            type="text"
            value={clarQ}
            onChange={(e) => setClarQ(e.target.value)}
            placeholder="Ask citizen a specific question…"
            className="min-h-10 w-full rounded-xl border px-3 text-sm"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <ActionButton
            size="sm"
            onAction={async () => {
              try {
                await apiRequest(`/api/v1/grievances/${encodeURIComponent(detail.public_reference)}/clarifications`, {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: { question: clarQ },
                });
                setClarQ("");
                showToast("success", "Clarification sent (SLA unchanged).");
                await load();
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Could not send clarification.");
                throw err;
              }
            }}
          >
            Send Clarification
          </ActionButton>
        </section>

        <section className="space-y-2 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <h2 className="font-display text-base font-bold">Staff-Only Internal Notes</h2>
          <input
            type="text"
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            placeholder="Add private staff note…"
            className="min-h-10 w-full rounded-xl border px-3 text-sm"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <ActionButton
            size="sm"
            variant="outline"
            onAction={async () => {
              try {
                await apiRequest(`/api/v1/grievances/${encodeURIComponent(detail.public_reference)}/notes`, {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: { body: noteBody },
                });
                setNoteBody("");
                showToast("success", "Internal note saved.");
                await load();
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Could not save note.");
                throw err;
              }
            }}
          >
            Save Note
          </ActionButton>
          <ul className="space-y-1 pt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
            {detail.internal_notes.map((n) => (
              <li key={n.id} className="rounded-lg bg-[#f4e9dc] px-2.5 py-1.5">{n.body}</li>
            ))}
          </ul>
        </section>
      </div>
    </AdminWorkspaceShell>
  );
}
