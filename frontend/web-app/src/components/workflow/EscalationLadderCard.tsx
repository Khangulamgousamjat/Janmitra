"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertOctagon, ArrowUpRight, Clock } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

interface EscalationStep {
  step_no: number;
  trigger_type: string;
  from_level: string;
  to_level: string;
  from_owner_name: string | null;
  to_owner_name: string;
  reason: string;
  previous_due_at: string | null;
  next_due_at: string | null;
  evidence_count_snapshot: number;
  flagged_human_intervention: boolean;
  triggered_at: string | null;
}

interface LadderTimeline {
  public_reference: string;
  case_status: string;
  original_submitted_at: string | null;
  original_age_hours: number;
  original_age_days: number;
  evidence_count_preserved: number;
  current_level: string;
  current_owner_name: string;
  current_due_at: string | null;
  flagged_human_intervention: boolean;
  previous_deadlines: Array<{ tier: string; due_at: string }>;
  total_escalations: number;
  steps: EscalationStep[];
}

/**
 * Extension 07 (HackFusion 4.0): Reopening & 3-Tier SLA Escalation Ladder Card.
 * Includes deterministic simulated-clock Demo Check controls.
 */
export function EscalationLadderCard({ publicRef }: { publicRef: string }) {
  const { showToast } = useAppUi();
  const [data, setData] = useState<LadderTimeline | null>(null);
  const [simClock, setSimClock] = useState<string>(() => new Date().toISOString());

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<LadderTimeline>(
        `/api/v1/grievances/${encodeURIComponent(publicRef)}/ladder/timeline`,
      );
      setData(res.data ?? null);
    } catch {
      setData(null);
    }
  }, [publicRef]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) return null;

  const advanceHours = (hrs: number): string => {
    const base = data.current_due_at ? new Date(data.current_due_at).getTime() : new Date(simClock).getTime();
    return new Date(base + hrs * 3600_000).toISOString();
  };

  return (
    <section
      className="space-y-3 rounded-2xl border p-5 text-xs"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: data.flagged_human_intervention ? "#dc2626" : "var(--jm-border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ArrowUpRight className="h-4 w-4" aria-hidden />
          <h2 className="font-display text-base font-bold">
            Escalation Ladder ({data.current_level})
          </h2>
        </div>
        <span className="font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
          Age: {data.original_age_days}d · Evidence preserved: {data.evidence_count_preserved} ·
          Owner: {data.current_owner_name}
        </span>
      </div>

      {data.flagged_human_intervention && (
        <p className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-2 font-bold text-red-900">
          <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden />
          Senior officer missed deadline — flagged for HUMAN INTERVENTION under {data.public_reference}.
        </p>
      )}

      {/* Simulated Clock Demo Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton
          size="sm"
          variant="secondary"
          onAction={async () => {
            try {
              const res = await apiRequest<LadderTimeline>(
                `/api/v1/grievances/${encodeURIComponent(publicRef)}/ladder/dispute`,
                {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: {
                    reason: "Citizen disputed the repair — issue is still present on site.",
                    trigger_ref: "demo-dispute-1",
                    simulated_now: simClock,
                  },
                },
              );
              setData(res.data ?? null);
              showToast("info", res.message);
            } catch (err) {
              showToast("error", err instanceof Error ? err.message : "Dispute failed.");
            }
          }}
        >
          1. Dispute (→ Supervisor)
        </ActionButton>
        <ActionButton
          size="sm"
          variant="outline"
          onAction={async () => {
            const nextTs = advanceHours(1);
            setSimClock(nextTs);
            try {
              const res = await apiRequest<LadderTimeline>(
                `/api/v1/grievances/${encodeURIComponent(publicRef)}/ladder/tick-clock`,
                {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: { simulated_now: nextTs },
                },
              );
              setData(res.data ?? null);
              showToast("warning", res.message);
            } catch (err) {
              showToast("error", err instanceof Error ? err.message : "Clock tick failed.");
            }
          }}
        >
          <Clock className="mr-1 h-3 w-3" aria-hidden /> 2. Miss Current Deadline (+1h past due)
        </ActionButton>
      </div>

      {/* Preserved Deadlines */}
      {data.previous_deadlines.length > 0 && (
        <div className="flex flex-wrap gap-2 font-mono text-[10px]">
          {data.previous_deadlines.map((d, i) => (
            <span key={`${d.tier}-${i}`} className="rounded-full border px-2 py-0.5">
              {d.tier}: due {d.due_at.slice(0, 16).replace("T", " ")}Z
            </span>
          ))}
        </div>
      )}

      {/* Timeline Steps */}
      {data.steps.length > 0 && (
        <ol className="space-y-1.5 border-t pt-2.5 font-mono text-[11px]" style={{ borderColor: "var(--jm-border-subtle)" }}>
          {data.steps.map((s) => (
            <li key={s.step_no}>
              #{s.step_no} [{s.trigger_type}] {s.from_level} → <strong>{s.to_level}</strong> ({s.to_owner_name}) ·{" "}
              {s.reason}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
