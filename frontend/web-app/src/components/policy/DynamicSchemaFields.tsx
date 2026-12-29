"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  fetchActivePolicy,
  type PolicyFieldSpec,
  type ResolvedLocalRule,
} from "@/lib/policyLiveApi";

function toTypedValue(spec: PolicyFieldSpec, raw: string): unknown {
  if (raw === "") return "";
  if (spec.type === "boolean") return raw === "true";
  if (spec.type === "integer") {
    const n = Number.parseInt(raw, 10);
    return Number.isNaN(n) ? raw : n;
  }
  return raw;
}

/**
 * Extension 01 additive dynamic schema inputs inside the intake wizard.
 * Automatically updates live whenever the admin promotes V2 -> V3 -> V4 (no restart!).
 * Under V1 (no active bundle), renders nothing at all so V1 UX stays 100% untouched.
 */
export function DynamicSchemaFields({
  categoryId,
  talukaName,
  landmark,
  values,
  onChange,
}: {
  categoryId: string;
  talukaName: string;
  landmark: string;
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const [rule, setRule] = useState<ResolvedLocalRule | null>(null);
  const [version, setVersion] = useState<string>("V1");

  useEffect(() => {
    let cancelled = false;
    void fetchActivePolicy(categoryId, talukaName)
      .then((res) => {
        if (cancelled || !res.data) return;
        setVersion(res.data.active_version);
        setRule(res.data.bundle_active ? res.data.resolved_rule : null);
      })
      .catch(() => {
        if (!cancelled) setRule(null);
      });
    return () => {
      cancelled = true;
    };
  }, [categoryId, talukaName]);

  if (!rule) return null;

  // Don't double-ask for landmark if citizen already typed it in the location input
  const extraSpecs = rule.required_field_specs.filter(
    (s) => !(s.field_id === "landmark" && landmark.trim().length > 0),
  );

  return (
    <div
      className="space-y-3 rounded-2xl border p-4 text-xs"
      style={{
        backgroundColor: "var(--jm-surface-muted, #fbf5ee)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden />
          Live Rule ({version} · {rule.rule_source === "LOCAL_RULE" ? `${rule.taluka} override` : "default"})
        </span>
        <span className="font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
          {rule.department_id} {rule.department_name} · {rule.sla_days}d SLA
          {rule.require_review ? " · Human review" : ""}
          {rule.evidence_mode ? ` · ${rule.evidence_mode}` : ""}
          {rule.escalation_hours ? ` · esc ${rule.escalation_hours.raw}h` : ""}
        </span>
      </div>

      {extraSpecs.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {extraSpecs.map((spec) => {
            const rawVal =
              values[spec.field_id] === undefined || values[spec.field_id] === null
                ? ""
                : String(values[spec.field_id]);
            const opts =
              spec.type === "enum" && spec.constraint
                ? spec.constraint.split("|").map((o) => o.trim())
                : [];
            return (
              <div key={spec.field_id} className="space-y-1">
                <label className="block text-xs font-semibold">
                  {spec.prompt} <span className="text-red-700">*</span>
                  {spec.type === "integer" && spec.constraint && (
                    <span className="ml-1 font-normal opacity-70">({spec.constraint})</span>
                  )}
                </label>
                {spec.type === "boolean" ? (
                  <select
                    value={rawVal}
                    onChange={(e) =>
                      onChange({ ...values, [spec.field_id]: toTypedValue(spec, e.target.value) })
                    }
                    className="min-h-10 w-full rounded-xl border bg-white px-3 text-sm"
                    style={{ borderColor: "var(--jm-border-strong)" }}
                  >
                    <option value="">Select…</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                ) : spec.type === "enum" ? (
                  <select
                    value={rawVal}
                    onChange={(e) =>
                      onChange({ ...values, [spec.field_id]: toTypedValue(spec, e.target.value) })
                    }
                    className="min-h-10 w-full rounded-xl border bg-white px-3 text-sm"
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
                    value={rawVal}
                    onChange={(e) =>
                      onChange({ ...values, [spec.field_id]: toTypedValue(spec, e.target.value) })
                    }
                    placeholder={spec.constraint ? `e.g. ${spec.constraint}` : "Required answer…"}
                    className="min-h-10 w-full rounded-xl border bg-white px-3 text-sm"
                    style={{ borderColor: "var(--jm-border-strong)" }}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
