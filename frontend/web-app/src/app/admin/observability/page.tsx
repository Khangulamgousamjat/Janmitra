"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, Cpu, Play, ShieldCheck } from "lucide-react";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

interface AgentRunSummary {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  status: string;
  started_at: string;
}

interface AgentRunStep {
  sequence_no: number;
  step_name: string;
  agent_name: string;
  status: string;
  confidence: number | null;
  output: {
    summary: string;
    uncertainty_flags: string[];
    references: string[];
  };
}

interface AgentRunDetail {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  model: string;
  status: string;
  observability_configured: boolean;
  trace_id: string | null;
  trace_url: string | null;
  steps: AgentRunStep[];
  rag_retrievals: {
    source_record_id: string;
    rank: number;
    similarity_score: number;
    evidence_summary: string;
  }[];
  duplicate_candidates_count: number;
}

/**
 * ADM-09 Agent Observability View (Staff/Admin Only):
 * - Displays 8-node LangGraph execution trace, RAG hits & Policy Gate rule IDs
 * - Strictly ZERO hidden chain-of-thought
 * - Shows honest "Observability not configured" notice when Langfuse is unset
 */
export default function AgentObservabilityPage() {
  const { showToast } = useAppUi();
  const [runs, setRuns] = useState<AgentRunSummary[]>([]);
  const [selected, setSelected] = useState<AgentRunDetail | null>(null);
  const [obsConfigured, setObsConfigured] = useState<boolean>(false);
  const [obsMessage, setObsMessage] = useState<string>("Observability not configured");
  const [activeEngine, setActiveEngine] = useState<string>("");
  const [runRefInput, setRunRefInput] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRun = useCallback(async (id: string) => {
    try {
      const res = await apiRequest<AgentRunDetail>(
        `/api/v1/agents/runs/${encodeURIComponent(id)}`,
        { csrfToken: readCsrfCookie() },
      );
      setSelected(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load agent run trace.");
    }
  }, []);

  const loadAll = useCallback(async () => {
    const [st, list] = await Promise.all([
      apiRequest<{
        llm_provider?: string;
        llm_model?: string;
        observability_configured: boolean;
        observability_message: string;
      }>("/api/v1/agents/status"),
      apiRequest<{ items: AgentRunSummary[] }>("/api/v1/agents/runs"),
    ]);
    setObsConfigured(Boolean(st.data?.observability_configured));
    setObsMessage(st.data?.observability_message ?? "Observability not configured");
    if (st.data?.llm_provider) {
      setActiveEngine(
        st.data.llm_model ? `${st.data.llm_provider} · ${st.data.llm_model}` : st.data.llm_provider,
      );
    }
    const items = list.data?.items ?? [];
    setRuns(items);
    if (items.length > 0) await loadRun(items[0]!.id);
  }, [loadRun]);

  useEffect(() => {
    loadAll()
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Staff authentication required to view agent observability.",
        );
      })
      .finally(() => setLoading(false));
  }, [loadAll]);

  if (loading) {
    return (
      <PublicPageShell
        eyebrow="Agent Observability"
        title="8-Node AI Pipeline Inspector"
        subtitle="Inspect execution steps, RAG context, and Policy Gate decisions."
      >
        <SkeletonCard />
      </PublicPageShell>
    );
  }

  if (error) {
    return (
      <PublicPageShell
        eyebrow="Agent Observability"
        title="Restricted Staff Workspace"
        subtitle="Only authorised government officials can inspect AI pipeline runs."
      >
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <p className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {error}
          </p>
          <Link
            href="/staff/login"
            className="inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            Staff / Admin Login
          </Link>
        </div>
      </PublicPageShell>
    );
  }

  return (
    <PublicPageShell
      eyebrow="Agent Observability · ADM-09"
      title="8-Node AI Pipeline Trace"
      subtitle="Zero hidden chain-of-thought — concise structured summaries, rule IDs, and RAG citations only."
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold"
        style={{
          backgroundColor: obsConfigured ? "var(--jm-status-ok-bg)" : "var(--jm-status-warn-bg)",
          borderColor: obsConfigured
            ? "var(--jm-status-ok-border)"
            : "var(--jm-status-warn-border)",
          color: obsConfigured ? "var(--jm-status-ok)" : "var(--jm-status-warn)",
        }}
      >
        <span className="inline-flex items-center gap-1.5">
          <Activity className="h-4 w-4" aria-hidden="true" />
          <span>{obsMessage}</span>
        </span>
        <span className="tabular-nums">
          {selected
            ? `Provider: ${selected.provider} · Model: ${selected.model}`
            : activeEngine
              ? `Engine: ${activeEngine}`
              : ""}
        </span>
      </div>

      {/* On-demand 8-node pipeline trigger by Grievance ID */}
      <section
        className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <input
          type="text"
          aria-label="Grievance ID to analyse"
          value={runRefInput}
          onChange={(e) => setRunRefInput(e.target.value)}
          placeholder="Enter Grievance ID (e.g. GRV-2026-A1B2C3D4)"
          className="tabular-nums min-h-10 flex-1 rounded-xl border px-3.5 text-sm uppercase"
          style={{ borderColor: "var(--jm-border-strong)" }}
        />
        <ActionButton
          size="sm"
          disabled={runRefInput.trim().length < 6}
          onAction={async () => {
            try {
              const res = await apiRequest<AgentRunDetail>(
                `/api/v1/agents/grievances/${encodeURIComponent(runRefInput.trim())}/run`,
                { method: "POST", csrfToken: readCsrfCookie() },
              );
              showToast(
                "success",
                `8-node pipeline finished (${res.data?.provider ?? "ok"} · ${res.data?.model ?? ""}).`,
              );
              setRunRefInput("");
              if (res.data) {
                setSelected(res.data);
                const list = await apiRequest<{ items: AgentRunSummary[] }>("/api/v1/agents/runs");
                setRuns(list.data?.items ?? []);
              }
            } catch (err) {
              showToast("error", err instanceof Error ? err.message : "Could not run pipeline.");
              throw err;
            }
          }}
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Run 8-Node Pipeline</span>
        </ActionButton>
      </section>

      {runs.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-sm"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          No AI pipeline runs recorded yet.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="space-y-2">
            {runs.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => void loadRun(r.id)}
                className="w-full rounded-xl border p-3 text-left text-xs transition-colors hover:bg-[#f4e9dc]"
                style={{
                  backgroundColor:
                    selected?.id === r.id ? "var(--jm-bg-ginger-cream)" : "var(--jm-surface)",
                  borderColor:
                    selected?.id === r.id ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                }}
              >
                <p className="tabular-nums font-bold">
                  {r.grievance_public_reference ?? `${r.id.slice(0, 8)}…`}
                </p>
                <p className="mt-0.5 font-semibold" style={{ color: "var(--jm-primary)" }}>
                  {r.status}
                </p>
              </button>
            ))}
          </aside>

          {selected && (
            <div className="space-y-4">
              <div
                className="rounded-2xl border p-5"
                style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display inline-flex items-center gap-2 text-lg font-bold">
                    <Cpu className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                    <span>Pipeline Execution ({selected.steps.length}/8 nodes)</span>
                  </h2>
                  <span className="tabular-nums text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                    Duplicate candidates (staff-only): {selected.duplicate_candidates_count}
                  </span>
                </div>

                <ol className="space-y-2.5">
                  {selected.steps.map((step) => {
                    const isHitl = step.output.uncertainty_flags.includes("human_review_required");
                    return (
                      <li
                        key={step.sequence_no}
                        className="rounded-xl border p-3.5 text-sm"
                        style={{
                          backgroundColor: isHitl ? "var(--jm-status-warn-bg)" : "var(--jm-bg-cream)",
                          borderColor: isHitl
                            ? "var(--jm-status-warn-border)"
                            : "var(--jm-border-subtle)",
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            {isHitl ? (
                              <AlertTriangle className="h-4 w-4" style={{ color: "var(--jm-status-warn)" }} aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" style={{ color: "var(--jm-status-ok)" }} aria-hidden="true" />
                            )}
                            <span className="tabular-nums">
                              {step.sequence_no}. {step.agent_name}
                            </span>
                          </span>
                          <span className="tabular-nums text-[11px] font-bold">
                            {step.status} · conf {step.confidence ?? "—"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs" style={{ color: "var(--jm-text-secondary)" }}>
                          {step.output.summary}
                        </p>
                        {step.output.references.length > 0 && (
                          <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-[11px] font-semibold" style={{ color: "var(--jm-primary)" }}>
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{step.output.references.join(" · ")}</span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* RAG Context Precedents Panel */}
              <div
                className="rounded-2xl border p-5"
                style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
              >
                <h3 className="font-display text-base font-bold">
                  RAG Supporting Precedents ({selected.rag_retrievals.length})
                </h3>
                {selected.rag_retrievals.length === 0 ? (
                  <p className="mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    No matching historical precedents retrieved for this run.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {selected.rag_retrievals.map((rag) => (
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
                            score {rag.similarity_score}
                          </span>
                        </div>
                        <p className="mt-1" style={{ color: "var(--jm-text-secondary)" }}>
                          {rag.evidence_summary}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </PublicPageShell>
  );
}
