"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

interface CheckItem {
  code: string;
  detail: string;
}

interface VerificationReport {
  id?: string;
  label?: string;
  visual_change_score: number | null;
  hash_hamming_distance: number | null;
  crop_similarity_score: number | null;
  gps_distance_meters: number | null;
  timestamp_delta_minutes: number | null;
  matched: CheckItem[];
  suspicious: CheckItem[];
  uncertain: CheckItem[];
  recommended_outcome: string;
  explanation_summary: string;
  ai_proves_repair: boolean;
  requires_human_reviewer: boolean;
  human_review_status?: string;
  review_reason?: string | null;
}

function ReportBuckets({ report }: { report: VerificationReport }) {
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">{report.label ?? report.recommended_outcome}</span>
        <span className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold">
          {report.recommended_outcome}
        </span>
      </div>
      <p style={{ color: "var(--jm-text-muted)" }}>{report.explanation_summary}</p>
      <div className="grid gap-2 md:grid-cols-3">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
          <p className="flex items-center gap-1 font-bold text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Matched ({report.matched.length})
          </p>
          <ul className="mt-1 space-y-1 text-[11px] text-emerald-900">
            {report.matched.length === 0 ? <li>—</li> : report.matched.map((m, i) => <li key={i}>• {m.detail}</li>)}
          </ul>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-2.5">
          <p className="flex items-center gap-1 font-bold text-red-900">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> Suspicious ({report.suspicious.length})
          </p>
          <ul className="mt-1 space-y-1 text-[11px] text-red-900">
            {report.suspicious.length === 0 ? <li>None</li> : report.suspicious.map((s, i) => <li key={i}>• <strong>[{s.code}]</strong> {s.detail}</li>)}
          </ul>
        </div>
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5">
          <p className="flex items-center gap-1 font-bold text-sky-900">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden /> Uncertain ({report.uncertain.length})
          </p>
          <ul className="mt-1 space-y-1 text-[11px] text-sky-900">
            {report.uncertain.length === 0 ? <li>None</li> : report.uncertain.map((u, i) => <li key={i}>• {u.detail}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}

/**
 * Extension 04 (HackFusion 4.0): Field Verification & Anti-Spoofing Review Panel.
 * AI assessment alone can NEVER prove a repair happened — human reviewer sign-off is mandatory.
 */
export function FieldVerificationPanel({ publicRef }: { publicRef: string }) {
  const { showToast } = useAppUi();
  const [latest, setLatest] = useState<VerificationReport | null>(null);
  const [demoMode, setDemoMode] = useState<"REUSED" | "CROPPED" | "WRONG_LOCATION">("REUSED");
  const [demoPair, setDemoPair] = useState<{
    plausible_repair: VerificationReport;
    suspicious_case: VerificationReport;
  } | null>(null);
  const [reviewReason, setReviewReason] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ latest: VerificationReport | null }>(
        `/api/v1/grievances/${encodeURIComponent(publicRef)}/field-verification`,
      );
      setLatest(res.data?.latest ?? null);
    } catch {
      setLatest(null);
    }
  }, [publicRef]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4" aria-hidden />
          <h2 className="font-display text-base font-bold">
            Field Verification &amp; Anti-Spoofing
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            size="sm"
            variant="secondary"
            onAction={async () => {
              try {
                const res = await apiRequest<VerificationReport>(
                  `/api/v1/grievances/${encodeURIComponent(publicRef)}/field-verification/analyze`,
                  { method: "POST", csrfToken: readCsrfCookie(), body: {} },
                );
                setLatest(res.data ?? null);
                showToast("success", res.message);
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Upload an AFTER photo first.");
              }
            }}
          >
            Analyze Attached Photos
          </ActionButton>
        </div>
      </div>

      <p className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        AI assessment alone cannot prove a repair happened. Missing timestamps or unclear photos are
        marked Uncertain (request more evidence) — never proof of cheating.
      </p>

      {latest && (
        <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: "var(--jm-border-subtle)" }}>
          <ReportBuckets report={latest} />
          <div className="flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
            <span className="text-xs font-semibold">
              Human Review: <strong>{latest.human_review_status ?? "PENDING"}</strong>
            </span>
            <input
              type="text"
              value={reviewReason}
              onChange={(e) => setReviewReason(e.target.value)}
              placeholder="Reviewer justification (min 5 chars)…"
              className="min-h-9 min-w-52 flex-1 rounded-lg border px-2.5 text-xs"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            {(["APPROVED_REPAIR", "MORE_EVIDENCE_REQUESTED", "REJECTED_REDO"] as const).map((dec) => (
              <ActionButton
                key={dec}
                size="sm"
                variant={dec === "APPROVED_REPAIR" ? "primary" : "secondary"}
                onAction={async () => {
                  if (!latest.id) return;
                  try {
                    const res = await apiRequest<VerificationReport>(
                      `/api/v1/grievances/${encodeURIComponent(publicRef)}/field-verification/${latest.id}/review`,
                      {
                        method: "POST",
                        csrfToken: readCsrfCookie(),
                        body: {
                          decision: dec,
                          reason: reviewReason.trim() || `Human reviewer marked ${dec}.`,
                        },
                      },
                    );
                    setLatest(res.data ?? null);
                    setReviewReason("");
                    showToast("success", res.message);
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Review failed.");
                  }
                }}
              >
                {dec.replace(/_/g, " ")}
              </ActionButton>
            ))}
          </div>
        </div>
      )}

      {/* Demo Check: Side-by-side Sample Photo Comparison */}
      <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: "var(--jm-border-subtle)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold">Demo Check (Sample Photos):</span>
          <ShutterSelect
            size="sm"
            value={demoMode}
            onChange={(v) => setDemoMode(v as typeof demoMode)}
            ariaLabel="Demo photo comparison mode"
            menuMinWidth={260}
            options={[
              { value: "REUSED", label: "Plausible vs Reused Photo (SHA-256)" },
              { value: "CROPPED", label: "Plausible vs Cropped Copy (NCC)" },
              { value: "WRONG_LOCATION", label: "Plausible vs Wrong Location (7 km)" },
            ]}
          />
          <ActionButton
            size="sm"
            variant="outline"
            onAction={async () => {
              try {
                const res = await apiRequest<{
                  plausible_repair: VerificationReport;
                  suspicious_case: VerificationReport;
                }>("/api/v1/field-verification/demo-compare", {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: { suspicious_mode: demoMode },
                });
                setDemoPair(res.data ?? null);
                showToast("success", "Sample photo comparison ready.");
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Demo failed.");
              }
            }}
          >
            Run Demo Comparison
          </ActionButton>
        </div>

        {demoPair && (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-300 p-3">
              <ReportBuckets report={demoPair.plausible_repair} />
            </div>
            <div className="rounded-lg border border-red-300 p-3">
              <ReportBuckets report={demoPair.suspicious_case} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
