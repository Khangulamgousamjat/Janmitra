"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, AlertTriangle, CheckCircle2, Cpu, Play, ShieldCheck } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { formatRoleLabel, getNavItemsForRole } from "@/components/admin/roleNav";
import {
  AgenticTracePipelineView,
  type TraceHandoffItem,
  type TracePipelineStage,
} from "@/components/observability/AgenticTracePipelineView";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ApiClientError, apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import {
  formatAgentLabel,
  formatEventLabel,
  formatStatusLabel,
  humanizeText,
} from "@/lib/formatLabels";
import {
  buildStaffLoginRedirect,
  isStaffRole,
  resolvePostStaffLoginTarget,
} from "@/lib/safeRedirect";

interface AgentRunSummary {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  status: string;
  started_at: string;
  /** Preloaded trace returned by ?include_details=true for instant 0ms switching. */
  detail?: AgentRunDetail;
}

interface AgentRunStep {
  sequence_no: number;
  step_name: string;
  agent_name: string;
  status: string;
  confidence: number | null;
  output?: {
    summary?: string;
    uncertainty_flags?: string[];
    references?: string[];
  };
}

interface DelayForecast {
  advisory_priority?: string;
  breach_risk_forecast?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | string;
  breach_probability?: number;
  estimated_delay_days?: number;
  official_sla_days?: number;
  pre_breach_warning_at?: string;
  open_queue_count?: number;
  active_staff_count?: number;
  avg_resolution_hours?: number;
  historical_breach_rate?: number;
  history_avg_resolution_days?: number | null;
  history_sla_breach_rate?: number;
  chronic_recurrence_detected?: boolean;
  recurrence_count?: number;
  live_recurrence_30d?: number;
  forecast_factors?: string[];
}

interface PolicyGateSummary {
  source_of_truth?: string;
  sensitive?: boolean;
  identity_hiding?: boolean;
  auto_resolution_allowed?: boolean;
  auto_close_blocked?: boolean;
  human_review_required?: boolean;
  classification_confidence?: number;
  confidence_threshold?: number;
  confidence_passed?: boolean;
  decision?: string;
  rule_ids?: string[];
}

interface RagContextSummary {
  top_k?: number;
  retrieval_method?: string;
  embedding_model?: string;
  inbound_embedding_saved?: boolean;
  evidence_rationale?: string;
  precedent_synthesis?: {
    total_retrieved: number;
    resolved_count: number;
    human_reviewed_count: number;
    avg_resolution_days: number | null;
    sample_resolutions: string[];
  };
  hits?: {
    source_record_id: string;
    score: number;
    taluka?: string;
    status?: string;
    resolution_text?: string | null;
    resolution_actor?: string;
    citizen_feedback?: string | null;
    sla_days?: number;
  }[];
}

interface AiActorLog {
  actor: string;
  model: string;
  confidence: number;
  timestamp: string;
  reasoning: string;
}

interface AgentRunDetail {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  model: string;
  status: string;
  ai_actor_log?: AiActorLog | null;
  pipeline_flow?: TracePipelineStage[];
  handoff_chain?: TraceHandoffItem[];
  observability_configured: boolean;
  trace_id: string | null;
  trace_url: string | null;
  retrieval_method?: string | null;
  delay_forecast?: DelayForecast | null;
  policy_gate?: PolicyGateSummary | null;
  rag_context?: RagContextSummary | null;
  autonomous_action_outcome?: string | null;
  executed_tools?: {
    action_type: string;
    target_type: string;
    outcome: string;
    error_code?: string | null;
    executed_at: string;
  }[];
  work_orders?: {
    external_reference: string;
    mock_mode: boolean;
    status: string;
    payload_hash: string;
  }[];
  notifications_sent?: {
    event_type: string;
    channel: string;
    status: string;
  }[];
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
  const router = useRouter();
  const { showToast, lastLogoutEventAt, lastLogoutDoor } = useAppUi();
  const mountLogoutAtRef = useRef<number | null>(lastLogoutEventAt);
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const cachedStatus = peekApiCache<{
    llm_provider?: string;
    llm_model?: string;
    observability_configured: boolean;
    observability_message: string;
  }>("/api/v1/agents/status")?.data;
  const cachedRuns =
    peekApiCache<{ items: AgentRunSummary[] }>("/api/v1/agents/runs?include_details=true")?.data
      ?.items ?? peekApiCache<{ items: AgentRunSummary[] }>("/api/v1/agents/runs")?.data?.items;

  // In-memory map of runId -> full 8-node trace for instant 0ms switching (works even on slow/offline networks!)
  const detailsCacheRef = useRef<Map<string, AgentRunDetail>>(new Map());
  const activeRunIdRef = useRef<string | null>(null);
  const inFlightPrefetchRef = useRef<Set<string>>(new Set());

  const [runs, setRuns] = useState<AgentRunSummary[]>(() => {
    if (cachedRuns) {
      for (const r of cachedRuns) {
        if (r.detail) detailsCacheRef.current.set(r.id, r.detail);
      }
    }
    return cachedRuns ?? [];
  });
  const [selected, setSelected] = useState<AgentRunDetail | null>(() => {
    const first = cachedRuns?.[0];
    if (!first) return null;
    if (first.detail) {
      detailsCacheRef.current.set(first.id, first.detail);
      return first.detail;
    }
    const fallback = peekApiCache<AgentRunDetail>(
      `/api/v1/agents/runs/${encodeURIComponent(first.id)}`,
    )?.data;
    if (fallback) detailsCacheRef.current.set(first.id, fallback);
    return fallback ?? null;
  });
  const [activeRunId, setActiveRunId] = useState<string | null>(() => cachedRuns?.[0]?.id ?? null);
  const [loadingRunId, setLoadingRunId] = useState<string | null>(null);
  const [obsConfigured, setObsConfigured] = useState<boolean>(
    () => Boolean(cachedStatus?.observability_configured),
  );
  const [obsMessage, setObsMessage] = useState<string>(
    () => cachedStatus?.observability_message ?? "Observability not configured",
  );
  const [activeEngine, setActiveEngine] = useState<string>(() =>
    cachedStatus?.llm_provider
      ? cachedStatus.llm_model
        ? `${cachedStatus.llm_provider} · ${cachedStatus.llm_model}`
        : cachedStatus.llm_provider
      : "",
  );
  const [runRefInput, setRunRefInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(() => !cachedRuns);
  const [error, setError] = useState<string | null>(null);

  const navItems = getNavItemsForRole(sessionPreview?.role);
  const roleLabel = formatRoleLabel(sessionPreview?.role);

  const redirectToStaffLogin = useCallback(() => {
    const nextPath =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : "/admin/observability";
    router.replace(buildStaffLoginRedirect(nextPath));
  }, [router]);

  const handleObsError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        redirectToStaffLogin();
        return;
      }
      if (err instanceof ApiClientError && err.statusCode === 403) {
        const preview = getSessionPreview();
        router.replace(
          resolvePostStaffLoginTarget(preview?.role, preview?.workspace_path, null),
        );
        return;
      }
      setError(err instanceof Error ? err.message : fallbackMessage);
    },
    [redirectToStaffLogin, router],
  );

  const fetchRunDetail = useCallback(async (id: string): Promise<AgentRunDetail | null> => {
    const mem = detailsCacheRef.current.get(id);
    if (mem) return mem;
    const runPath = `/api/v1/agents/runs/${encodeURIComponent(id)}`;
    const cached = peekApiCache<AgentRunDetail>(runPath)?.data;
    if (cached) {
      detailsCacheRef.current.set(id, cached);
      return cached;
    }
    const res = await apiRequest<AgentRunDetail>(runPath, {
      csrfToken: readCsrfCookie(),
      cacheTtlMs: 60_000,
    });
    if (res.data) {
      detailsCacheRef.current.set(id, res.data);
      return res.data;
    }
    return null;
  }, []);

  const prefetchRun = useCallback(
    (id: string) => {
      if (detailsCacheRef.current.has(id) || inFlightPrefetchRef.current.has(id)) return;
      inFlightPrefetchRef.current.add(id);
      void fetchRunDetail(id)
        .catch(() => {
          // Prefetch is best-effort; errors are surfaced cleanly on explicit click.
        })
        .finally(() => {
          inFlightPrefetchRef.current.delete(id);
        });
    },
    [fetchRunDetail],
  );

  const loadRun = useCallback(
    async (id: string) => {
      activeRunIdRef.current = id;
      setActiveRunId(id);

      // 0ms synchronous instant switch when trace is already in memory (works offline & on slow 2G/3G!)
      const instant =
        detailsCacheRef.current.get(id) ??
        peekApiCache<AgentRunDetail>(`/api/v1/agents/runs/${encodeURIComponent(id)}`)?.data;
      if (instant) {
        detailsCacheRef.current.set(id, instant);
        setSelected(instant);
        setLoadingRunId(null);
        return;
      }

      setLoadingRunId(id);
      try {
        const data = await fetchRunDetail(id);
        // Ignore stale response if user already clicked another GRV ID.
        if (activeRunIdRef.current !== id) return;
        if (data) setSelected(data);
      } catch (err) {
        if (activeRunIdRef.current !== id) return;
        handleObsError(err, "Could not load agent run trace.");
      } finally {
        if (activeRunIdRef.current === id) setLoadingRunId(null);
      }
    },
    [fetchRunDetail, handleObsError],
  );

  const loadAll = useCallback(async () => {
    // Fire status & bundled runs independently so slow /status NEVER delays the GRV list or trace!
    void apiRequest<{
      llm_provider?: string;
      llm_model?: string;
      observability_configured: boolean;
      observability_message: string;
    }>("/api/v1/agents/status", { cacheTtlMs: 30_000 })
      .then((st) => {
        setObsConfigured(Boolean(st.data?.observability_configured));
        setObsMessage(st.data?.observability_message ?? "Observability not configured");
        if (st.data?.llm_provider) {
          setActiveEngine(
            st.data.llm_model
              ? `${st.data.llm_provider} · ${st.data.llm_model}`
              : st.data.llm_provider,
          );
        }
      })
      .catch(() => {
        // Status banner is non-blocking; main error handling lives on /runs below.
      });

    const list = await apiRequest<{ items: AgentRunSummary[] }>(
      "/api/v1/agents/runs?include_details=true",
      { cacheTtlMs: 30_000 },
    );
    const items = list.data?.items ?? [];
    for (const item of items) {
      if (item.detail) {
        detailsCacheRef.current.set(item.id, item.detail);
      }
    }
    setRuns(items);

    const first = items[0];
    if (first) {
      const currentActive = activeRunIdRef.current;
      const targetId =
        currentActive && items.some((r) => r.id === currentActive) ? currentActive : first.id;
      await loadRun(targetId);
    }
  }, [loadRun]);

  useEffect(() => {
    if (lastLogoutEventAt === null || lastLogoutEventAt === mountLogoutAtRef.current) return;
    if (lastLogoutDoor !== "staff") return;
    redirectToStaffLogin();
  }, [lastLogoutEventAt, lastLogoutDoor, redirectToStaffLogin]);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    let cancelled = false;
    loadAll()
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.statusCode === 401) {
          redirectToStaffLogin();
          return;
        }
        if (err instanceof ApiClientError && err.statusCode === 403) {
          const preview = getSessionPreview();
          router.replace(
            resolvePostStaffLoginTarget(preview?.role, preview?.workspace_path, null),
          );
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Could not load agent observability right now.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isVerifiedStaff, loadAll, redirectToStaffLogin, router]);

  if (loading) {
    return (
      <AdminWorkspaceShell
        title="8-Node AI Pipeline Trace"
        subtitle="Loading latest pipeline runs…"
        permissions={sessionPreview?.permissions}
        roleLabel={roleLabel}
        navItems={navItems}
      >
        <SkeletonCard />
      </AdminWorkspaceShell>
    );
  }

  if (error) {
    return (
      <AdminWorkspaceShell
        title="Restricted Staff Workspace"
        subtitle="Only authorised government officials can inspect AI pipeline runs."
        permissions={sessionPreview?.permissions}
        roleLabel={roleLabel}
        navItems={navItems}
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
      </AdminWorkspaceShell>
    );
  }

  return (
    <AdminWorkspaceShell
      title="8-Node AI Pipeline Trace"
      subtitle="ADM-09 · Zero hidden chain-of-thought — structured summaries, rule IDs, and RAG citations."
      permissions={sessionPreview?.permissions}
      roleLabel={roleLabel}
      navItems={navItems}
      sidebarStats={[
        { label: "Total Runs", value: runs.length, tone: "primary" },
        { label: "Langfuse", value: obsConfigured ? "LIVE" : "OFF", tone: obsConfigured ? "ok" : "warning" },
      ]}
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
          {selected?.trace_url && (
            <a
              href={selected.trace_url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2 underline"
            >
              Open Langfuse Trace ↗
            </a>
          )}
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
                const fresh = res.data;
                detailsCacheRef.current.set(fresh.id, fresh);
                activeRunIdRef.current = fresh.id;
                setActiveRunId(fresh.id);
                setSelected(fresh);
                setRuns((prev) => [
                  {
                    id: fresh.id,
                    grievance_public_reference: fresh.grievance_public_reference,
                    workflow_version: fresh.workflow_version,
                    provider: fresh.provider,
                    status: fresh.status,
                    started_at: new Date().toISOString(),
                    detail: fresh,
                  },
                  ...prev.filter((r) => r.id !== fresh.id),
                ]);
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
          <aside className="jm-shutter-scroll space-y-2 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-140px)] lg:overflow-y-auto lg:pr-1">
            {runs.map((r) => {
              const isActive = (activeRunId ?? selected?.id) === r.id;
              const isLoadingThis = loadingRunId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onMouseEnter={() => prefetchRun(r.id)}
                  onFocus={() => prefetchRun(r.id)}
                  onClick={() => void loadRun(r.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition-colors ${
                    isActive
                      ? "border-[var(--jm-primary)] bg-[var(--jm-bg-ginger-cream)]"
                      : "border-[var(--jm-border-subtle)] bg-[var(--jm-surface)] hover:bg-[#f4e9dc]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="tabular-nums font-bold">
                      {r.grievance_public_reference ?? `${r.id.slice(0, 8)}…`}
                    </p>
                    {isLoadingThis && (
                      <span
                        className="text-[10px] font-bold"
                        style={{ color: "var(--jm-primary)" }}
                      >
                        Loading…
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-semibold" style={{ color: "var(--jm-primary)" }}>
                    {formatStatusLabel(r.status)}
                  </p>
                </button>
              );
            })}
          </aside>

          {selected && (
            <div className="min-w-0 space-y-4">
              <div
                className="rounded-2xl border p-5"
                style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display inline-flex items-center gap-2 text-lg font-bold">
                    <Cpu className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                    <span>Pipeline Execution ({(selected.steps ?? []).length}/8 nodes)</span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    {selected.autonomous_action_outcome && (
                      <span
                        className="rounded-full px-2.5 py-0.5"
                        style={{
                          backgroundColor:
                            selected.autonomous_action_outcome === "EXECUTED_SAFE"
                              ? "var(--jm-status-ok-bg)"
                              : "var(--jm-bg-almond)",
                          color:
                            selected.autonomous_action_outcome === "EXECUTED_SAFE"
                              ? "var(--jm-status-ok)"
                              : "var(--jm-primary)",
                        }}
                      >
                        {selected.autonomous_action_outcome === "EXECUTED_SAFE"
                          ? "AUTO-EXECUTED"
                          : "HUMAN-GATED"}
                      </span>
                    )}
                    {selected.retrieval_method && (
                      <span
                        className="rounded-full px-2.5 py-0.5"
                        style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-text-primary)" }}
                      >
                        RAG: {formatEventLabel(selected.retrieval_method)}
                      </span>
                    )}
                    <span className="tabular-nums text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                      Duplicates (staff-only): {selected.duplicate_candidates_count}
                    </span>
                  </div>
                </div>

                {selected.policy_gate && (
                  <div
                    className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                    style={{
                      backgroundColor: selected.policy_gate.sensitive
                        ? "var(--jm-status-danger-bg)"
                        : selected.policy_gate.human_review_required
                          ? "var(--jm-status-warn-bg)"
                          : "var(--jm-status-ok-bg)",
                      borderColor: selected.policy_gate.sensitive
                        ? "var(--jm-status-danger)"
                        : selected.policy_gate.human_review_required
                          ? "var(--jm-status-warn-border)"
                          : "var(--jm-status-ok-border)",
                      color: selected.policy_gate.sensitive
                        ? "var(--jm-status-danger)"
                        : selected.policy_gate.human_review_required
                          ? "var(--jm-status-warn)"
                          : "var(--jm-status-ok)",
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Gatekeeper:{" "}
                        {formatStatusLabel(
                          selected.policy_gate.decision ??
                            (selected.policy_gate.sensitive
                              ? "SENSITIVE_NEVER_AUTO_CLOSE"
                              : selected.policy_gate.human_review_required
                                ? "HUMAN_REVIEW_REQUIRED"
                                : "ELIGIBLE_FOR_SAFE_ROUTING"),
                        )}
                        {selected.policy_gate.identity_hiding ? " · IDENTITY HIDDEN" : ""}
                      </span>
                    </span>
                    <span className="tabular-nums font-bold">
                      Conf:{" "}
                      {selected.policy_gate.classification_confidence != null
                        ? `${Math.round(selected.policy_gate.classification_confidence * 100)}%`
                        : "—"}
                      {selected.policy_gate.confidence_threshold != null
                        ? ` / min ${Math.round(selected.policy_gate.confidence_threshold * 100)}%`
                        : ""}
                      {selected.policy_gate.auto_close_blocked ? " · AUTO-CLOSE BLOCKED" : ""}
                    </span>
                  </div>
                )}

                {selected.delay_forecast && (
                  <div
                    className="mb-4 grid gap-3 rounded-xl border p-3.5 text-xs sm:grid-cols-4"
                    style={{
                      backgroundColor:
                        selected.delay_forecast.breach_risk_forecast === "CRITICAL" ||
                        selected.delay_forecast.breach_risk_forecast === "HIGH"
                          ? "var(--jm-status-warn-bg)"
                          : "var(--jm-bg-cream)",
                      borderColor:
                        selected.delay_forecast.breach_risk_forecast === "CRITICAL" ||
                        selected.delay_forecast.breach_risk_forecast === "HIGH"
                          ? "var(--jm-status-warn-border)"
                          : "var(--jm-border-subtle)",
                    }}
                  >
                    <div>
                      <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                        Delay Risk
                      </p>
                      <p className="tabular-nums mt-0.5 text-sm font-extrabold" style={{ color: "var(--jm-primary)" }}>
                        {selected.delay_forecast.breach_risk_forecast
                          ? formatStatusLabel(selected.delay_forecast.breach_risk_forecast)
                          : "—"}
                        {typeof selected.delay_forecast.breach_probability === "number"
                          ? ` · ${Math.round(selected.delay_forecast.breach_probability * 100)}%`
                          : ""}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                        Est. Delay
                      </p>
                      <p className="tabular-nums mt-0.5 text-sm font-extrabold">
                        +{selected.delay_forecast.estimated_delay_days ?? 0}d /{" "}
                        {selected.delay_forecast.official_sla_days ?? "—"}d SLA
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                        Dept Load
                      </p>
                      <p className="tabular-nums mt-0.5 text-sm font-extrabold">
                        {selected.delay_forecast.open_queue_count ?? "—"} open ·{" "}
                        {selected.delay_forecast.active_staff_count ?? "—"} staff
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                        Hist vs SLA
                      </p>
                      <p className="tabular-nums mt-0.5 text-sm font-extrabold">
                        {selected.delay_forecast.history_avg_resolution_days != null
                          ? `${selected.delay_forecast.history_avg_resolution_days}d / ${selected.delay_forecast.official_sla_days ?? "—"}d`
                          : selected.delay_forecast.avg_resolution_hours != null
                            ? `${selected.delay_forecast.avg_resolution_hours}h`
                            : "—"}
                        {selected.delay_forecast.chronic_recurrence_detected
                          ? ` · CHRONIC (${selected.delay_forecast.recurrence_count ?? 0})`
                          : ""}
                      </p>
                    </div>
                    {Array.isArray(selected.delay_forecast.forecast_factors) &&
                      selected.delay_forecast.forecast_factors.length > 0 && (
                        <p className="sm:col-span-4" style={{ color: "var(--jm-text-secondary)" }}>
                          <strong>Factors:</strong>{" "}
                          {selected.delay_forecast.forecast_factors.join(" · ")}
                        </p>
                      )}
                  </div>
                )}

                <ol className="space-y-2.5">
                  {(selected.steps ?? []).map((step) => {
                    const flags = Array.isArray(step.output?.uncertainty_flags)
                      ? step.output.uncertainty_flags
                      : [];
                    const refs = Array.isArray(step.output?.references)
                      ? step.output.references
                      : [];
                    const isHitl = flags.includes("human_review_required");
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
                              {step.sequence_no}. {formatAgentLabel(step.agent_name)}
                            </span>
                          </span>
                          <span className="tabular-nums text-[11px] font-bold">
                            {formatStatusLabel(step.status)} · conf {step.confidence ?? "—"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs" style={{ color: "var(--jm-text-secondary)" }}>
                          {humanizeText(step.output?.summary ?? "")}
                        </p>
                        {refs.length > 0 && (
                          <p className="mt-1 flex min-w-0 items-start gap-1.5 text-[11px] font-semibold" style={{ color: "var(--jm-primary)" }}>
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 break-all">{refs.join(" · ")}</span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* 5-Stage Agentic Trace Pipeline + Inter-Agent Handoffs + Public Trace Link */}
              <AgenticTracePipelineView
                trace={selected}
                compact
                onCopyPublicLink={() => {
                  if (typeof window === "undefined") return;
                  const url = `${window.location.origin}/traces?run=${encodeURIComponent(selected.id)}`;
                  void navigator.clipboard
                    ?.writeText(url)
                    .then(() => showToast("success", "Public trace link copied."))
                    .catch(() => showToast("info", url));
                }}
              />

              {/* Canonical AI_SYSTEM Audit Actor Log */}
              {selected.ai_actor_log && (
                <div
                  className="space-y-2 rounded-2xl border p-5 text-xs"
                  style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold">
                      AI System Audit Actor Log
                    </h3>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                      style={{ backgroundColor: "var(--jm-primary)" }}
                    >
                      {formatRoleLabel(selected.ai_actor_log.actor)}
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
                      {JSON.stringify(selected.ai_actor_log, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Executed Tools, WorkOrders & Simulated Channels */}
              {(selected.executed_tools?.length ||
                selected.work_orders?.length ||
                selected.notifications_sent?.length) ? (
                <div
                  className="space-y-3 rounded-2xl border p-5 text-xs"
                  style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
                >
                  <h3 className="font-display text-base font-bold">
                    Autonomous Tool Executions &amp; Channels
                  </h3>
                  {selected.executed_tools && selected.executed_tools.length > 0 && (
                    <ul className="space-y-1.5">
                      {selected.executed_tools.map((t, idx) => (
                        <li
                          key={`${t.action_type}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
                          style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
                        >
                          <span className="font-semibold">{formatEventLabel(t.action_type)}</span>
                          <span className="rounded-full px-2 py-0.5 font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}>
                            {formatStatusLabel(t.outcome)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {selected.work_orders && selected.work_orders.length > 0 && (
                    <div className="space-y-1">
                      <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                        Work Orders / Webhooks
                      </p>
                      <ul className="space-y-1">
                        {selected.work_orders.map((w) => (
                          <li key={w.external_reference} className="flex flex-wrap justify-between gap-2 font-mono">
                            <span>{w.external_reference}</span>
                            <span className="font-bold" style={{ color: w.mock_mode ? "var(--jm-primary)" : "var(--jm-status-ok)" }}>
                              {formatStatusLabel(w.status)} ({w.mock_mode ? "Mock" : "Live"})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selected.notifications_sent && selected.notifications_sent.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selected.notifications_sent.slice(0, 6).map((n, idx) => (
                        <span
                          key={`${n.event_type}-${n.channel}-${idx}`}
                          className="rounded-full border px-2.5 py-0.5 font-semibold"
                          style={{ borderColor: "var(--jm-border-subtle)" }}
                        >
                          {n.channel}: {n.status}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* RAG Context Precedents Panel */}
              <div
                className="rounded-2xl border p-5"
                style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold">
                    Case Memory Precedents ({(selected.rag_retrievals ?? []).length}
                    {selected.rag_context?.top_k ? ` / top-${selected.rag_context.top_k}` : ""})
                  </h3>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
                  >
                    Supporting Evidence Only
                  </span>
                </div>
                {selected.rag_context?.evidence_rationale && (
                  <p className="mt-2 text-xs" style={{ color: "var(--jm-text-secondary)" }}>
                    {selected.rag_context.evidence_rationale}
                  </p>
                )}
                {selected.rag_context?.precedent_synthesis && (
                  <p className="tabular-nums mt-1.5 text-[11px] font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                    Resolved: {selected.rag_context.precedent_synthesis.resolved_count}/
                    {selected.rag_context.precedent_synthesis.total_retrieved} · Human-reviewed:{" "}
                    {selected.rag_context.precedent_synthesis.human_reviewed_count}
                    {selected.rag_context.precedent_synthesis.avg_resolution_days != null
                      ? ` · Avg resolution: ${selected.rag_context.precedent_synthesis.avg_resolution_days}d`
                      : ""}
                    {selected.rag_context.inbound_embedding_saved
                      ? " · Inbound vector persisted"
                      : ""}
                  </p>
                )}
                {(selected.rag_retrievals ?? []).length === 0 ? (
                  <p className="mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    No matching historical precedents retrieved for this run.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {(selected.rag_retrievals ?? []).map((rag) => (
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
    </AdminWorkspaceShell>
  );
}
