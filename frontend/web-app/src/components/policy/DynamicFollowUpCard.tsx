"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { ActionButton } from "@/components/ui/ActionButton";
import { useAppUi } from "@/components/providers/AppUiProvider";
import {
  fetchCasePolicyRequirements,
  submitCaseDynamicAnswers,
  type CaseRequirementsPayload,
  type PolicyFieldSpec,
} from "@/lib/policyLiveApi";

function parseFieldInputValue(spec: PolicyFieldSpec, raw: string): unknown {
  if (spec.type === "boolean") return raw === "true";
  if (spec.type === "integer") return raw === "" ? "" : Number.parseInt(raw, 10);
  return raw;
}

/**
 * Extension 01 additive card on Citizen Grievance Detail.
 * Renders ONLY when the live policy update requires missing or corrected follow-up details.
 * Preserves the same Case ID, history, and SLA deadline (never restarts the case).
 */
export function DynamicFollowUpCard({
  publicRef,
  onUpdated,
}: {
  publicRef: string;
  onUpdated?: () => void;
}) {
  const { showToast } = useAppUi();
  const [req, setReq] = useState<CaseRequirementsPayload | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetchCasePolicyRequirements(publicRef);
      const data = res.data ?? null;
      setReq(data);
      if (data) {
        const init: Record<string, string> = {};
        for (const f of data.invalid_fields) {
          init[f.field_id] = f.current_value !== undefined ? String(f.current_value) : "";
        }
        setDraft(init);
      }
    } catch {
      // Fail quietly so existing citizen detail view is never disrupted
      setReq(null);
    }
  }, [publicRef]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!req) return null;
  const needed = [...req.missing_fields, ...req.invalid_fields];
  const hasMigrations = req.migrations.length > 0;
  if (needed.length === 0 && !hasMigrations) return null;

  return (
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: needed.length > 0 ? "var(--jm-status-warning, #c27803)" : "var(--jm-border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {needed.length > 0 ? (
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden />
          )}
          <h2 className="font-display text-base font-bold">
            Live Policy Update ({req.active_policy_version})
          </h2>
        </div>
        <span
          className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
          style={{ borderColor: "var(--jm-border-subtle)" }}
        >
          {req.department_id} · {req.department_name}
        </span>
      </div>

      <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
        Your Case ID (<strong>{req.public_reference}</strong>) and full history are preserved.
        Deadline is counted from your original submission date
        {req.resolution_due_at ? ` (${req.resolution_due_at.slice(0, 10)})` : ""}.
        {req.evidence_mode ? ` Evidence mode: ${req.evidence_mode.replace("_", " ")}.` : ""}
      </p>

      {needed.length > 0 && (
        <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: "var(--jm-border-subtle)" }}>
          <p className="text-xs font-bold">
            Only these missing or updated details are needed:
          </p>
          {error && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {needed.map((spec) => {
              const val = draft[spec.field_id] ?? "";
              const opts =
                spec.type === "enum" && spec.constraint
                  ? spec.constraint.split("|").map((s) => s.trim())
                  : [];
              return (
                <div key={spec.field_id} className="space-y-1">
                  <label className="block text-xs font-semibold">
                    {spec.prompt}
                    {spec.constraint && spec.type === "integer" && (
                      <span className="ml-1 font-normal opacity-70">({spec.constraint})</span>
                    )}
                  </label>
                  {spec.error && (
                    <p className="text-[11px] font-semibold text-amber-800">{spec.error}</p>
                  )}
                  {spec.type === "boolean" ? (
                    <select
                      value={val}
                      onChange={(e) => setDraft((p) => ({ ...p, [spec.field_id]: e.target.value }))}
                      className="min-h-10 w-full rounded-xl border px-3 text-sm"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    >
                      <option value="">Select…</option>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  ) : spec.type === "enum" ? (
                    <select
                      value={val}
                      onChange={(e) => setDraft((p) => ({ ...p, [spec.field_id]: e.target.value }))}
                      className="min-h-10 w-full rounded-xl border px-3 text-sm"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    >
                      <option value="">Select…</option>
                      {opts.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={spec.type === "integer" ? "number" : "text"}
                      value={val}
                      onChange={(e) => setDraft((p) => ({ ...p, [spec.field_id]: e.target.value }))}
                      placeholder={spec.type === "integer" ? spec.constraint ?? "Number" : "Enter answer…"}
                      className="min-h-10 w-full rounded-xl border px-3 text-sm"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <ActionButton
            size="sm"
            onAction={async () => {
              setError(null);
              const payload: Record<string, unknown> = {};
              for (const spec of needed) {
                const raw = (draft[spec.field_id] ?? "").trim();
                if (!raw) {
                  setError(`Please answer "${spec.prompt}".`);
                  return;
                }
                payload[spec.field_id] = parseFieldInputValue(spec, raw);
              }
              try {
                const res = await submitCaseDynamicAnswers(publicRef, payload);
                setReq(res.data ?? null);
                setDraft({});
                showToast("success", "Missing details saved. Same Case ID and SLA preserved.");
                onUpdated?.();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not save details.");
              }
            }}
          >
            Save Missing Details
          </ActionButton>
        </div>
      )}
    </section>
  );
}
