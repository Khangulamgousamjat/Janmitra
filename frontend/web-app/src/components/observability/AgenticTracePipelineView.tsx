"use client";

import { ArrowRight, CheckCircle2, Copy, ExternalLink, ShieldAlert, Sparkles } from "lucide-react";
import {
  formatAgentLabel,
  formatRoleLabel,
  formatStatusLabel,
  humanizeText,
} from "@/lib/formatLabels";

export interface TracePipelineStage {
  stage: number;
  key: string;
  title: string;
  status: string;
  confidence?: number | null;
  summary: string;
  details: string[];
}

export interface TraceHandoffItem {
  seq: number;
  from_agent: string;
  to_agent: string;
  payload_summary: string;
  decision_note: string;
  rule_ids: string[];
  confidence?: number | null;
}

export interface TraceRagItem {
  source_record_id: string;
  source_dataset?: string;
  rank: number;
  similarity_score: number;
  evidence_summary: string;
}

export interface TraceActorLog {
  actor: string;
  model: string;
  confidence: number;
  timestamp: string;
  reasoning: string;
}

export interface TracePipelineViewData {
  id: string;
  grievance_public_reference: string | null;
  provider: string;
  model: string;
  status: string;
  trace_id: string | null;
  trace_url: string | null;
  observability_configured: boolean;
  redacted_for_privacy?: boolean;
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
  } | null;
  ai_actor_log?: TraceActorLog | null;
  pipeline_flow?: TracePipelineStage[];
  handoff_chain?: TraceHandoffItem[];
  rag_retrievals?: TraceRagItem[];
}

/**
 * Shared solid-opaque 5-Stage Agentic Trace Pipeline & Inter-Agent Handoff Viewer.
 * Renders: Intake Agent (Audio/Text) -> Vector RAG Retrieval -> Policy Agent (Master Gate)
 *          -> Decision (Auto-Route / Human Queue) -> Webhook / Notification Action.
 */
export function AgenticTracePipelineView({
  trace,
  onCopyPublicLink,
  compact = false,
}: {
  trace: TracePipelineViewData;
  onCopyPublicLink?: () => void;
  compact?: boolean;
}) {
  const stages = trace.pipeline_flow ?? [];
  const handoffs = trace.handoff_chain ?? [];
  const rags = trace.rag_retrievals ?? [];

  return (
    <div className="space-y-4">
      {/* Header action bar: Langfuse link + Copy Public Trace Link + Privacy badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {trace.redacted_for_privacy && (
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-bold"
              style={{
                backgroundColor: "var(--jm-status-danger-bg)",
                borderColor: "var(--jm-status-danger-border)",
                color: "var(--jm-status-danger)",
              }}
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sensitive Content Redacted</span>
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-bold"
            style={{
              backgroundColor: "var(--jm-bg-almond)",
              borderColor: "var(--jm-border-subtle)",
              color: "var(--jm-primary)",
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {trace.provider} · {trace.model}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {trace.trace_url && (
            <a
              href={trace.trace_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--jm-status-ok-bg)",
                borderColor: "var(--jm-status-ok-border)",
                color: "var(--jm-status-ok)",
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Langfuse Trace</span>
            </a>
          )}
          {onCopyPublicLink && (
            <button
              type="button"
              onClick={onCopyPublicLink}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--jm-border-strong)] bg-[var(--jm-surface)] px-3.5 text-xs font-bold text-[var(--jm-text-primary)] transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Trace Link</span>
            </button>
          )}
        </div>
      </div>

      {/* Section F: Safety & Ethics Guardrails + Unverified Advisory Notice */}
      <div
        className="space-y-1.5 rounded-xl border px-3.5 py-2.5 text-xs"
        style={{
          backgroundColor: "var(--jm-bg-ginger-cream)",
          borderColor: "var(--jm-border-strong)",
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider">
          <span className="rounded-full px-2 py-0.5 text-white" style={{ backgroundColor: "var(--jm-status-danger)" }}>
            No Auto-Reject
          </span>
          <span className="rounded-full px-2 py-0.5 text-white" style={{ backgroundColor: "var(--jm-status-danger)" }}>
            No Legal Liability
          </span>
          <span className="rounded-full px-2 py-0.5 text-white" style={{ backgroundColor: "var(--jm-primary)" }}>
            Sensitive Never Auto-Closed
          </span>
          {trace.holistic_priority && (
            <span className="tabular-nums rounded-full border px-2 py-0.5" style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}>
              Holistic Priority: {trace.holistic_priority.score}/100 ({formatStatusLabel(trace.holistic_priority.level)}) · 0% raw volume
            </span>
          )}
        </div>
        <p style={{ color: "var(--jm-text-muted)" }}>
          {trace.verification_disclaimer ??
            "AI advisory only — summaries, risk scores, priority scores, and image assessments are NOT verified facts and require human verification."}
        </p>
      </div>

      {/* Exact 5-Stage Agentic Trace Pipeline */}
      {stages.length > 0 && (
        <div
          className="rounded-2xl border p-4 sm:p-5"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              Agentic Trace Pipeline (5 Stages)
            </h3>
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--jm-text-muted)" }}
            >
              Intake ➜ RAG ➜ Policy Gate ➜ Decision ➜ Action
            </span>
          </div>

          <ol className="mt-3 grid grid-cols-1 gap-3">
            {stages.map((st) => {
              const isGateBlocked =
                st.key === "POLICY_GATE" && st.summary.toUpperCase().includes("REJECTED");
              return (
                <li
                  key={st.key}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border p-4 text-xs sm:flex-row sm:items-start"
                  style={{
                    backgroundColor: "var(--jm-bg-cream)",
                    borderColor: isGateBlocked
                      ? "var(--jm-status-danger-border)"
                      : "var(--jm-border-subtle)",
                  }}
                >
                  <div className="flex shrink-0 items-center gap-2 sm:w-48 sm:flex-col sm:items-start sm:gap-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="tabular-nums inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                        style={{
                          backgroundColor: isGateBlocked
                            ? "var(--jm-status-danger)"
                            : "var(--jm-primary)",
                        }}
                      >
                        {st.stage}
                      </span>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                        style={{
                          borderColor: isGateBlocked
                            ? "var(--jm-status-danger-border)"
                            : "var(--jm-border-subtle)",
                          backgroundColor: isGateBlocked
                            ? "var(--jm-status-danger-bg)"
                            : "var(--jm-bg-almond)",
                          color: isGateBlocked
                            ? "var(--jm-status-danger)"
                            : "var(--jm-primary)",
                        }}
                        title={formatStatusLabel(st.status)}
                      >
                        {formatStatusLabel(st.status)}
                      </span>
                    </div>
                    <p
                      className="break-words text-[13px] font-bold leading-snug"
                      style={{ color: "var(--jm-text-primary)" }}
                    >
                      {humanizeText(st.title)}
                    </p>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 border-t pt-2.5 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <p
                      className="break-words text-xs leading-relaxed"
                      style={{ color: "var(--jm-text-secondary)" }}
                    >
                      {humanizeText(st.summary)}
                    </p>
                    {st.details.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5 text-[11px]">
                        {st.details.slice(0, 6).map((d, dIdx) => (
                          <li
                            key={dIdx}
                            className="max-w-full break-words rounded-lg border px-2.5 py-1"
                            style={{
                              backgroundColor: "var(--jm-surface)",
                              borderColor: "var(--jm-border-subtle)",
                              color: "var(--jm-text-muted)",
                            }}
                          >
                            {humanizeText(d)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Structured Inter-Agent Handoff & Decision Reasoning (CoT-Safe) */}
      {handoffs.length > 0 && (
        <div
          className="rounded-2xl border p-4 sm:p-5"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              Inter-Agent Handoffs &amp; Decision Reasoning
            </h3>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: "var(--jm-bg-almond)",
                color: "var(--jm-primary)",
              }}
            >
              Structured Trace · Zero Hidden Scratchpad
            </span>
          </div>
          <ol className="mt-3 space-y-2 text-xs">
            {handoffs.map((h) => (
              <li
                key={h.seq}
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: "var(--jm-bg-cream)",
                  borderColor: "var(--jm-border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex flex-wrap items-center gap-1.5 font-bold">
                    <span>{h.seq}.</span>
                    <span style={{ color: "var(--jm-primary)" }}>{formatAgentLabel(h.from_agent)}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    <span style={{ color: "var(--jm-primary)" }}>{formatAgentLabel(h.to_agent)}</span>
                  </span>
                  {h.confidence != null && (
                    <span
                      className="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: "var(--jm-bg-almond)",
                        color: "var(--jm-primary)",
                      }}
                    >
                      {Math.round(h.confidence * 100)}% conf
                    </span>
                  )}
                </div>
                <p className="mt-1 break-words font-semibold" style={{ color: "var(--jm-text-primary)" }}>
                  {humanizeText(h.payload_summary)}
                </p>
                <p className="mt-0.5 break-words leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
                  {humanizeText(h.decision_note)}
                </p>
                {h.rule_ids.length > 0 && (
                  <p className="mt-1 break-all font-mono text-[10px] font-bold" style={{ color: "var(--jm-primary)" }}>
                    Refs: {h.rule_ids.join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Optional compact RAG & AI_SYSTEM actor blocks (used by /traces public view) */}
      {!compact && (
        <>
          {trace.ai_actor_log && (
            <div
              className="space-y-2 rounded-2xl border p-4 sm:p-5 text-xs"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-primary)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">AI System Audit Actor Log</h3>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: "var(--jm-primary)" }}
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>{formatRoleLabel(trace.ai_actor_log.actor)}</span>
                </span>
              </div>
              <div
                className="overflow-hidden rounded-xl border"
                style={{
                  backgroundColor: "var(--jm-bg-cream)",
                  borderColor: "var(--jm-border-subtle)",
                }}
              >
                <pre
                  className="jm-shutter-scroll overflow-x-auto p-3 font-mono text-[11px] leading-relaxed"
                  style={{ color: "var(--jm-text-primary)" }}
                >
                  {JSON.stringify(trace.ai_actor_log, null, 2)}
                </pre>
              </div>
            </div>
          )}

          <div
            className="rounded-2xl border p-4 sm:p-5 text-xs"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold">
                Vector RAG Retrieved Precedents ({rags.length})
              </h3>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: "var(--jm-bg-ginger-cream)",
                  color: "var(--jm-primary)",
                }}
              >
                Supporting Evidence Only
              </span>
            </div>
            {rags.length === 0 ? (
              <p className="mt-2" style={{ color: "var(--jm-text-muted)" }}>
                No matching historical precedents retrieved for this run.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {rags.map((rag) => (
                  <li
                    key={`${rag.source_record_id}-${rag.rank}`}
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--jm-bg-cream)",
                      borderColor: "var(--jm-border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="tabular-nums">
                        #{rag.rank} · {rag.source_record_id}
                      </span>
                      <span className="tabular-nums" style={{ color: "var(--jm-primary)" }}>
                        {Math.round(rag.similarity_score * 100)}% match
                      </span>
                    </div>
                    <p className="mt-1" style={{ color: "var(--jm-text-secondary)" }}>
                      {humanizeText(rag.evidence_summary)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
