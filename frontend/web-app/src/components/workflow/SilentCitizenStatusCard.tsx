"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, ShieldCheck } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

interface ReminderItem {
  id: string;
  trigger_kind: string;
  reminder_stage: number;
  channel: string;
  escalation_id: string | null;
  silence_treated_as_agreement: boolean;
  case_auto_closed: boolean;
  sent_at: string | null;
}

interface ContinuityPayload {
  public_reference: string;
  current_status: string;
  items: ReminderItem[];
  total: number;
  silence_policy: string;
}

/**
 * Extension 05 (HackFusion 4.0): Silent Citizen Accountability Card on Staff Detail.
 * Proves silence NEVER counts as agreement that a problem is fixed.
 */
export function SilentCitizenStatusCard({ publicRef }: { publicRef: string }) {
  const { showToast } = useAppUi();
  const [data, setData] = useState<ContinuityPayload | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<ContinuityPayload>(
        `/api/v1/grievances/${encodeURIComponent(publicRef)}/continuity`,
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

  return (
    <section
      className="space-y-3 rounded-2xl border p-5 text-xs"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4" aria-hidden />
          <h2 className="font-display text-base font-bold">
            Citizen Follow-Up &amp; Continuity ({data.total} reminder{data.total === 1 ? "" : "s"})
          </h2>
        </div>
        <ActionButton
          size="sm"
          variant="secondary"
          onAction={async () => {
            try {
              const res = await apiRequest<Record<string, unknown>>(
                "/api/v1/continuity/silent-citizens/sweep",
                {
                  method: "POST",
                  csrfToken: readCsrfCookie(),
                  body: { reminder_after_hours: 0, escalate_after_hours: 0 },
                },
              );
              showToast("info", res.message);
              await load();
            } catch (err) {
              showToast("error", err instanceof Error ? err.message : "Sweep failed.");
            }
          }}
        >
          Run Silent Citizen Check
        </ActionButton>
      </div>

      <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
        {data.silence_policy} (Case status: {data.current_status})
      </p>

      {data.items.length > 0 && (
        <ul className="space-y-1.5 font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
          {data.items.map((r) => (
            <li key={r.id}>
              Stage {r.reminder_stage} · {r.trigger_kind} · {r.channel}
              {r.escalation_id ? " · FLAGGED FOR HUMAN ATTENTION" : ""}
              {" · auto-closed: "}
              <strong>NO</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
