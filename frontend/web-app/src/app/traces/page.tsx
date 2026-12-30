"use client";

import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, ExternalLink, Lock, ShieldCheck } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import {
  AgenticTracePipelineView,
  type TracePipelineViewData,
} from "@/components/observability/AgenticTracePipelineView";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ApiClientError, apiRequest, peekApiCache } from "@/lib/apiClient";
import { fetchMe } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatStatusLabel } from "@/lib/formatLabels";
import { buildStaffLoginRedirect, isStaffRole } from "@/lib/safeRedirect";

interface PublicTraceSummary {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  model: string;
  status: string;
  started_at: string;
  redacted_for_privacy: boolean;
  adversarial_defense?: {
    threat_detected: boolean;
    blocked_actions?: string[];
    genuine_complaint_preserved?: boolean;
    permissions_changed?: boolean;
  } | null;
  policy_decision: string | null;
  rag_hits_count: number;
  retrieval_method: string | null;
  autonomous_action_outcome: string | null;
  trace_id: string | null;
  trace_url: string | null;
  /** Preloaded redacted detail from ?include_details=true for instant 0ms switching. */
  detail?: PublicTraceDetail;
}

interface PublicTraceDetail extends TracePipelineViewData {
  executed_tools?: { action_type: string; outcome: string; executed_at: string }[];
  work_orders?: { external_reference: string; mock_mode: boolean; status: string }[];
  notifications_sent?: { event_type: string; channel: string; status: string }[];
}

interface TraceListResponse {
  items: PublicTraceSummary[];
  observability_configured: boolean;
  observability_message: string;
  privacy_policy: string;
}

const TRACES_LIST_PATH = "/api/v1/public/traces?limit=20&include_details=true";

function StaffTracesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRunId = searchParams.get("run");
  const { showToast } = useAppUi();

  const currentPath = requestedRunId
    ? `/traces?run=${encodeURIComponent(requestedRunId)}`
    : "/traces";
  const staffLoginHref = buildStaffLoginRedirect(currentPath);

  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const previewIsStaff = isStaffRole(sessionPreview?.role);

  const cachedList =
    peekApiCache<TraceListResponse>(TRACES_LIST_PATH)?.data ??
    peekApiCache<TraceListResponse>("/api/v1/public/traces?limit=20")?.data;

  // In-memory map of runId -> redacted trace detail for instant 0ms switching (works on slow/offline networks!)
  const detailsCacheRef = useRef<Map<string, PublicTraceDetail>>(new Map());
  const activeRunIdRef = useRef<string | null>(null);
  const inFlightPrefetchRef = useRef<Set<string>>(new Set());

  const [authState, setAuthState] = useState<"checking" | "staff" | "blocked">("checking");
  const effectiveAuthState = previewIsStaff ? "staff" : authState;

  const [items, setItems] = useState<PublicTraceSummary[]>(() => {
    if (cachedList?.items) {
      for (const it of cachedList.items) {
        if (it.detail) detailsCacheRef.current.set(it.id, it.detail);
      }
      return cachedList.items;
    }
    return [];
  });
  const [selected, setSelected] = useState<PublicTraceDetail | null>(() => {
    const list = cachedList?.items;
    if (!list || list.length === 0) return null;
    const match = requestedRunId ? list.find((it) => it.id === requestedRunId) : list[0];
    const target = match ?? list[0];
    if (!target) return null;
    if (target.detail) {
      detailsCacheRef.current.set(target.id, target.detail);
      return target.detail;
    }
    const fallback = peekApiCache<PublicTraceDetail>(
      `/api/v1/public/traces/${encodeURIComponent(target.id)}`,
    )?.data;
    if (fallback) detailsCacheRef.current.set(target.id, fallback);
    return fallback ?? null;
  });
  const [activeRunId, setActiveRunId] = useState<string | null>(() => {
    const list = cachedList?.items;
    if (!list || list.length === 0) return requestedRunId ?? null;
    const match = requestedRunId ? list.find((it) => it.id === requestedRunId) : list[0];
    return match?.id ?? list[0]?.id ?? null;
  });
  const [loadingRunId, setLoadingRunId] = useState<string | null>(null);
  const [obsConfigured, setObsConfigured] = useState<boolean>(
    () => Boolean(cachedList?.observability_configured),
  );
  const [obsMessage, setObsMessage] = useState<string>(
    () => cachedList?.observability_message ?? "Observability not configured",
  );
  const [privacyPolicy, setPrivacyPolicy] = useState<string>(
    () =>
      cachedList?.privacy_policy ??
      "Authorised staff view. Sensitive and identity-hidden case text remains redacted.",
  );
  const [loading, setLoading] = useState<boolean>(() => !cachedList);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (previewIsStaff) {
      setAuthState("staff");
      return;
    }
    let cancelled = false;
    void fetchMe({ skipIdleRefresh: true })
      .then((res) => {
        if (cancelled) return;
        const role = res.data?.user?.role;
        if (isStaffRole(role)) {
          setAuthState("staff");
        } else {
          setAuthState("blocked");
          router.replace(staffLoginHref);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAuthState("blocked");
        router.replace(staffLoginHref);
      });
    return () => {
      cancelled = true;
    };
  }, [previewIsStaff, router, staffLoginHref]);

  const fetchRunDetail = useCallback(async (runId: string): Promise<PublicTraceDetail | null> => {
    const mem = detailsCacheRef.current.get(runId);
    if (mem) return mem;
    const runPath = `/api/v1/public/traces/${encodeURIComponent(runId)}`;
    const cached = peekApiCache<PublicTraceDetail>(runPath)?.data;
    if (cached) {
      detailsCacheRef.current.set(runId, cached);
      return cached;
    }
    const res = await apiRequest<PublicTraceDetail>(runPath, { cacheTtlMs: 60_000 });
    if (res.data) {
      detailsCacheRef.current.set(runId, res.data);
      return res.data;
    }
    return null;
  }, []);

  const prefetchRun = useCallback(
    (runId: string) => {
      if (detailsCacheRef.current.has(runId) || inFlightPrefetchRef.current.has(runId)) return;
      inFlightPrefetchRef.current.add(runId);
      void fetchRunDetail(runId)
        .catch(() => {
          // Best-effort prefetch; errors show cleanly on explicit click.
        })
        .finally(() => {
          inFlightPrefetchRef.current.delete(runId);
        });
    },
    [fetchRunDetail],
  );

  const loadRun = useCallback(
    async (runId: string) => {
      activeRunIdRef.current = runId;
      setActiveRunId(runId);

      // 0ms instant switch when trace is already cached in memory
      const instant =
        detailsCacheRef.current.get(runId) ??
        peekApiCache<PublicTraceDetail>(`/api/v1/public/traces/${encodeURIComponent(runId)}`)?.data;
      if (instant) {
        detailsCacheRef.current.set(runId, instant);
        setSelected(instant);
        setLoadingRunId(null);
        return;
      }

      setLoadingRunId(runId);
      try {
        const data = await fetchRunDetail(runId);
        if (activeRunIdRef.current !== runId) return;
        if (data) setSelected(data);
      } catch (err) {
        if (activeRunIdRef.current !== runId) return;
        if (err instanceof ApiClientError && err.statusCode === 401) {
          router.replace(staffLoginHref);
          return;
        }
        setError(err instanceof Error ? err.message : "Could not load selected trace.");
      } finally {
        if (activeRunIdRef.current === runId) setLoadingRunId(null);
      }
    },
    [fetchRunDetail, router, staffLoginHref],
  );

  useEffect(() => {
    if (effectiveAuthState !== "staff") return;
    let cancelled = false;
    apiRequest<TraceListResponse>(TRACES_LIST_PATH, { cacheTtlMs: 30_000 })
      .then(async (res) => {
        if (cancelled) return;
        const list = res.data?.items ?? [];
        for (const it of list) {
          if (it.detail) {
            detailsCacheRef.current.set(it.id, it.detail);
          }
        }
        setItems(list);
        setObsConfigured(Boolean(res.data?.observability_configured));
        setObsMessage(res.data?.observability_message ?? "Observability not configured");
        if (res.data?.privacy_policy) setPrivacyPolicy(res.data.privacy_policy);

        const targetId =
          requestedRunId && list.some((it) => it.id === requestedRunId)
            ? requestedRunId
            : requestedRunId || list[0]?.id;
        if (targetId) {
          await loadRun(targetId);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.statusCode === 401) {
          router.replace(staffLoginHref);
          return;
        }
        setError(err instanceof Error ? err.message : "Could not load live agent traces.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveAuthState, loadRun, requestedRunId, router, staffLoginHref]);

  const handleCopyStaffLink = (runId: string) => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/traces?run=${encodeURIComponent(runId)}`;
    void navigator.clipboard
      ?.writeText(url)
      .then(() => showToast("success", "Staff trace link copied."))
      .catch(() => showToast("info", url));
  };

  if (effectiveAuthState === "checking") {
    return (
      <div
        className="flex min-h-dvh items-center justify-center p-6"
        style={{ backgroundColor: "var(--jm-bg-cream)" }}
      >
        <div className="w-full max-w-md space-y-3 text-center">
          <p className="text-sm font-semibold" style={{ color: "var(--jm-text-muted)" }}>
            Verifying staff session…
          </p>
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (effectiveAuthState === "blocked") {
    return (
      <div
        className="flex min-h-dvh items-center justify-center p-6"
        style={{ backgroundColor: "var(--jm-bg-cream)" }}
      >
        <div
          className="w-full max-w-md space-y-4 rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <span
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <Lock className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="font-display text-xl font-extrabold">Staff Login Required</h1>
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            AI pipeline traces are restricted to authorised officials. Sign in to return straight to
            this trace page.
          </p>
          <Link
            href={staffLoginHref}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            Go to Staff Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminWorkspaceShell
      title="Agentic AI Trace Log"
      subtitle="Staff-only live trace explorer showing Intake ➜ Vector RAG ➜ Policy Gate ➜ Decision ➜ Webhook/Notification Action."
    >
      {/* Observability + Privacy Status Strip */}
      <div className="space-y-2">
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
          {selected?.trace_url && (
            <a
              href={selected.trace_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline"
            >
              <span>Langfuse Dashboard</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border px-4 py-2 text-xs"
          style={{
            backgroundColor: "var(--jm-bg-almond)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-text-primary)",
          }}
        >
          <ShieldCheck
            className="h-4 w-4 shrink-0"
            style={{ color: "var(--jm-primary)" }}
            aria-hidden="true"
          />
          <span>{privacyPolicy}</span>
        </div>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : error ? (
        <div
          className="rounded-2xl border p-6 text-sm font-semibold"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-status-danger)",
          }}
        >
          {error}
        </div>
      ) : items.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-sm"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-text-muted)",
          }}
        >
          No pipeline traces have been recorded yet. Submit a grievance to generate a live trace.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
          {/* Recent Runs List */}
          <ul className="jm-shutter-scroll space-y-2 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-140px)] lg:overflow-y-auto lg:pr-1">
            {items.map((r) => {
              const active = (activeRunId ?? selected?.id) === r.id;
              const isLoadingThis = loadingRunId === r.id;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onMouseEnter={() => prefetchRun(r.id)}
                    onFocus={() => prefetchRun(r.id)}
                    onClick={() => void loadRun(r.id)}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition-colors ${
                      active
                        ? "border-[var(--jm-primary)] bg-[var(--jm-bg-almond)]"
                        : "border-[var(--jm-border-subtle)] bg-[var(--jm-surface)] hover:bg-[#f4e9dc]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="tabular-nums font-bold">
                        {r.grievance_public_reference ?? "Pipeline Run"}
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
                      {formatStatusLabel(r.policy_decision ?? r.status)}
                    </p>
                    <p className="mt-0.5 text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                      {r.provider} · RAG: {r.rag_hits_count}
                      {r.redacted_for_privacy ? " · Redacted" : ""}
                    </p>
                    {r.adversarial_defense?.threat_detected && (
                      <p className="mt-1 inline-block rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        Injection Blocked · Permissions Unchanged
                      </p>
                    )}
                    <p
                      className="tabular-nums mt-0.5 text-[10px]"
                      style={{ color: "var(--jm-text-muted)" }}
                    >
                      {new Date(r.started_at).toLocaleString()}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Selected Trace Detail */}
          {selected && (
            <div className="min-w-0 space-y-4">
              <AgenticTracePipelineView
                trace={selected}
                onCopyPublicLink={() => handleCopyStaffLink(selected.id)}
              />

              {selected.executed_tools?.length ||
              selected.work_orders?.length ||
              selected.notifications_sent?.length ? (
                <div
                  className="space-y-2 rounded-2xl border p-4 text-xs"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border-subtle)",
                  }}
                >
                  <h3 className="font-display text-base font-bold">
                    Webhook &amp; Notification Actions
                  </h3>
                  {selected.work_orders && selected.work_orders.length > 0 && (
                    <ul className="space-y-1 font-mono">
                      {selected.work_orders.map((w) => (
                        <li
                          key={w.external_reference}
                          className="flex flex-wrap justify-between gap-2"
                        >
                          <span>{w.external_reference}</span>
                          <span className="font-bold" style={{ color: "var(--jm-primary)" }}>
                            {formatStatusLabel(w.status)} ({w.mock_mode ? "Mock" : "Live"})
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {selected.notifications_sent && selected.notifications_sent.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selected.notifications_sent.slice(0, 6).map((n, idx) => (
                        <span
                          key={`${n.event_type}-${n.channel}-${idx}`}
                          className="rounded-full border px-2.5 py-0.5 font-semibold"
                          style={{ borderColor: "var(--jm-border-subtle)" }}
                        >
                          {formatStatusLabel(n.channel)}: {formatStatusLabel(n.status)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </AdminWorkspaceShell>
  );
}

export default function PublicTracesPage() {
  return (
    <Suspense
      fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}
    >
      <StaffTracesContent />
    </Suspense>
  );
}
