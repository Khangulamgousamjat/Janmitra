"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Flame, Layers, RefreshCw } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatEventLabel, formatStatusLabel } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface CitedCase {
  case_id: string;
  source: string;
  category_name: string;
  submitted_on: string;
  resolved_on: string | null;
  status: string;
  location: string;
}

interface HotspotItem {
  id?: string;
  label?: string;
  taluka: string;
  locality: string;
  pattern_type: string;
  is_recurring: boolean;
  report_count: number;
  distinct_episode_count: number;
  prior_repairs_between_count: number;
  span_days: number;
  categories: string[];
  cited_cases: CitedCase[];
  root_cause_hypothesis: string;
  uncertainty_note: string;
  confidence_level: string;
  review_status?: string;
  preventive_inspection: {
    proposed_action?: string;
    target_departments?: string[];
    priority?: string;
    scope?: string;
    checklist?: string[];
  };
}

interface HotspotAnalysisResponse {
  summary: {
    localities_analyzed: number;
    recurring_hotspots_count: number;
    single_incident_bursts_count: number;
  };
  recurring_hotspots: HotspotItem[];
  single_incident_bursts: HotspotItem[];
}

function HotspotCard({
  item,
  onReview,
}: {
  item: HotspotItem;
  onReview?: (id: string, decision: "INSPECTION_APPROVED" | "DISMISSED") => Promise<void>;
}) {
  return (
    <div
      className={`space-y-3 rounded-xl border p-4 text-xs ${
        item.is_recurring ? "border-red-300 bg-red-50/40" : "border-amber-200 bg-amber-50/40"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {item.is_recurring ? (
            <Flame className="h-4 w-4 text-red-700" aria-hidden />
          ) : (
            <Layers className="h-4 w-4 text-amber-700" aria-hidden />
          )}
          <span className="text-sm font-bold">
            {item.label ?? `${item.locality}, ${item.taluka}`}
          </span>
          <span className="rounded-full border px-2 py-0.5 text-[10px] font-bold">
            {formatEventLabel(item.pattern_type)}
          </span>
        </div>
        <span className="font-mono text-[11px]">
          {item.report_count} reports · <strong>{item.distinct_episode_count} episode(s)</strong> ·{" "}
          {item.prior_repairs_between_count} prior repair(s) · {item.span_days}d span
        </span>
      </div>

      <p><strong>Possible Root Cause:</strong> {item.root_cause_hypothesis}</p>
      <p className="flex items-start gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] text-sky-950">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{item.uncertainty_note}</span>
      </p>

      {item.cited_cases.length > 0 && (
        <div>
          <p className="font-semibold">Cited Cases (Zero PII):</p>
          <ul className="mt-1 space-y-0.5 font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
            {item.cited_cases.slice(0, 8).map((c) => (
              <li key={c.case_id}>
                {c.case_id} · {c.submitted_on}
                {c.resolved_on ? ` → repaired ${c.resolved_on}` : ""} · {formatStatusLabel(c.status)} · {c.category_name} ·{" "}
                {c.location}
              </li>
            ))}
          </ul>
        </div>
      )}

      {item.preventive_inspection?.scope && (
        <div className="rounded-lg border p-2.5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
          <p className="font-bold">
            Proposed Preventive Inspection ({formatStatusLabel(item.preventive_inspection.priority ?? "MEDIUM")})
          </p>
          <p className="mt-0.5">{item.preventive_inspection.scope}</p>
          {item.preventive_inspection.target_departments && (
            <p className="mt-1 font-mono text-[10px]" style={{ color: "var(--jm-text-muted)" }}>
              Departments: {item.preventive_inspection.target_departments.join(" · ")}
            </p>
          )}
          {item.id && onReview && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold">
                Status: <strong>{formatStatusLabel(item.review_status ?? "PENDING_REVIEW")}</strong>
              </span>
              <ActionButton size="sm" onAction={() => onReview(item.id!, "INSPECTION_APPROVED")}>
                <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden /> Approve Inspection
              </ActionButton>
              <ActionButton size="sm" variant="secondary" onAction={() => onReview(item.id!, "DISMISSED")}>
                Dismiss
              </ActionButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Extension 06 (HackFusion 4.0): Recurring Hotspots & Possible Root Causes.
 */
export default function RecurringHotspotsPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);

  const [data, setData] = useState<HotspotAnalysisResponse | null>(
    () => peekApiCache<HotspotAnalysisResponse>("/api/v1/hotspots/analysis")?.data ?? null,
  );
  const [demoPair, setDemoPair] = useState<{
    single_incident_burst: HotspotItem;
    recurring_hotspot: HotspotItem;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<HotspotAnalysisResponse>("/api/v1/hotspots/analysis", {
        cacheTtlMs: 25_000,
      });
      setData(res.data ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Staff access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  const handleReview = async (id: string, decision: "INSPECTION_APPROVED" | "DISMISSED") => {
    try {
      const res = await apiRequest(`/api/v1/hotspots/${id}/review`, {
        method: "POST",
        csrfToken: readCsrfCookie(),
        body: { decision, reason: `Officer marked ${decision} after hotspot evidence review.` },
      });
      showToast("success", res.message);
      await load();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Review failed.");
    }
  };

  return (
    <AdminWorkspaceShell
      title="Recurring Hotspots"
      subtitle="Separate repeated failures over time from single-incident bursts; propose preventive inspections"
      roleLabel="Staff"
    >
      {error ? (
        <div className="rounded-2xl border p-6 text-sm" style={{ backgroundColor: "var(--jm-surface)" }}>
          <p className="font-semibold text-red-700">{error}</p>
          <Link href="/staff/login" className="mt-3 inline-block font-semibold underline">
            Sign in as Staff →
          </Link>
        </div>
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <div className="space-y-6">
          {/* Demo Check Comparison */}
          <section
            className="space-y-3 rounded-2xl border p-5"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-lg font-bold">
                Demo Check: Single Incident vs. Recurring Problem
              </h1>
              <div className="flex gap-2">
                <ActionButton
                  size="sm"
                  onAction={async () => {
                    try {
                      const res = await apiRequest<{
                        single_incident_burst: HotspotItem;
                        recurring_hotspot: HotspotItem;
                      }>("/api/v1/hotspots/demo-compare", {
                        method: "POST",
                        csrfToken: readCsrfCookie(),
                      });
                      setDemoPair(res.data ?? null);
                      showToast("success", res.message);
                    } catch (err) {
                      showToast("error", err instanceof Error ? err.message : "Demo failed.");
                    }
                  }}
                >
                  Run Demo Comparison
                </ActionButton>
                <ActionButton size="sm" variant="secondary" onAction={load}>
                  <RefreshCw className="mr-1 h-3 w-3" aria-hidden /> Refresh Analysis
                </ActionButton>
              </div>
            </div>
            {demoPair && (
              <div className="grid gap-3 md:grid-cols-2">
                <HotspotCard item={demoPair.single_incident_burst} />
                <HotspotCard item={demoPair.recurring_hotspot} />
              </div>
            )}
          </section>

          {/* Summary KPIs */}
          <section className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
              <p className="opacity-70">Localities Analyzed</p>
              <p className="mt-1 font-display text-2xl font-bold">{data.summary.localities_analyzed}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="font-semibold text-red-800">True Recurring Hotspots</p>
              <p className="mt-1 font-display text-2xl font-bold text-red-900">{data.summary.recurring_hotspots_count}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="font-semibold text-amber-800">Single-Incident Bursts</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-900">{data.summary.single_incident_bursts_count}</p>
            </div>
          </section>

          {/* True Recurring Hotspots */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold">
              Recurring Hotspots ({data.recurring_hotspots.length})
            </h2>
            {data.recurring_hotspots.slice(0, 6).map((item) => (
              <HotspotCard key={`${item.taluka}-${item.locality}`} item={item} onReview={handleReview} />
            ))}
          </section>

          {/* Single-Incident Bursts */}
          {data.single_incident_bursts.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold">
                Single-Incident Bursts — NOT Recurring ({data.single_incident_bursts.length})
              </h2>
              {data.single_incident_bursts.slice(0, 4).map((item) => (
                <HotspotCard key={`b-${item.taluka}-${item.locality}`} item={item} />
              ))}
            </section>
          )}
        </div>
      )}
    </AdminWorkspaceShell>
  );
}
