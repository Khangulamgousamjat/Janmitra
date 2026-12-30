"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  GitCompareArrows,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatEventLabel, formatStatusLabel } from "@/lib/formatLabels";
import {
  applyPolicyBundle,
  fetchCasePolicyRequirements,
  fetchPolicyVersions,
  validatePolicyBundle,
  verifyPolicyCasesBatch,
  type CaseRequirementsPayload,
  type PolicyValidationResult,
  type PolicyVersionsPayload,
  type VerifyCasesPayload,
} from "@/lib/policyLiveApi";
import { isStaffRole } from "@/lib/safeRedirect";

/**
 * Extension 01 (HackFusion 4.0): Live Policy & Schema Change Control Center.
 * Purely additive admin workspace supporting:
 * - Ordered live promotion: V1 -> V2 -> V3 -> V4 (zero restart, zero code change)
 * - Dry-run diff preview before applying
 * - Idempotent re-apply verification (zero duplicate WorkOrders)
 * - Negative testing with all 4 invalid_V3 files (keeps previous rules active)
 * - Open-case Demo Check inspector (before/after dept, deadline from original submitted_at, missing fields)
 * - Read-only 8,000-case batch verification per version
 */
export default function PolicyLivePage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);

  const perms = sessionPreview?.permissions ?? [];
  const [versionsData, setVersionsData] = useState<PolicyVersionsPayload | null>(
    () => peekApiCache<PolicyVersionsPayload>("/api/v1/policy/versions")?.data ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  const [preview, setPreview] = useState<PolicyValidationResult | null>(null);
  const [lastApplyResult, setLastApplyResult] = useState<Record<string, unknown> | null>(null);
  const [batchResult, setBatchResult] = useState<VerifyCasesPayload | null>(null);
  const [batchVersion, setBatchVersion] = useState<string>("V2");
  const [batchOnlyIssues, setBatchOnlyIssues] = useState<boolean>(true);

  const [inspectRef, setInspectRef] = useState("");
  const [inspectData, setInspectData] = useState<CaseRequirementsPayload | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const vers = await fetchPolicyVersions();
      setVersionsData(vers.data ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  if (!versionsData) {
    return (
      <AdminWorkspaceShell
        title="Live Policy & Schema"
        subtitle="Apply versioned policy & form schema updates live with zero restart"
        roleLabel="Developer Main Admin"
        navItems={MAIN_NAV_ITEMS}
        permissions={perms}
      >
        {error ? (
          <div className="rounded-2xl border p-6 text-sm" style={{ backgroundColor: "var(--jm-surface)" }}>
            <p className="font-semibold text-red-700">{error}</p>
            <Link href="/staff/login" className="mt-3 inline-block font-semibold underline">
              Sign in as Developer Main Admin →
            </Link>
          </div>
        ) : (
          <SkeletonCard />
        )}
      </AdminWorkspaceShell>
    );
  }

  const invalidFiles = versionsData.mock_packs.invalid_v3_files ?? [];

  return (
    <AdminWorkspaceShell
      title="Live Policy & Schema"
      subtitle="Apply versioned policy & form schema updates live with zero restart"
      roleLabel="Developer Main Admin"
      navItems={MAIN_NAV_ITEMS}
      permissions={perms}
    >
      <div className="space-y-6">
        {/* Active Bundle Header */}
        <section
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--jm-text-muted)" }}>
              Extension 01 · HackFusion 4.0
            </p>
            <h1 className="mt-1 flex items-center gap-2 font-display text-xl font-bold">
              <ShieldCheck className="h-5 w-5 text-emerald-700" aria-hidden />
              Active Rules Version: {versionsData.active_version}
            </h1>
            <p className="mt-1 text-xs" style={{ color: "var(--jm-text-muted)" }}>
              Changes take effect live with zero restart or code edit. Bad packs are blocked before
              touching live data, and double-applying never creates a duplicate work order.
            </p>
          </div>
          <ActionButton size="sm" variant="secondary" onAction={load}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Refresh
          </ActionButton>
        </section>

        {/* Versioned Pack Controls (V2 -> V3 -> V4) */}
        <section
          className="space-y-4 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4" aria-hidden />
            <h2 className="font-display text-lg font-bold">Promote Versioned Packs (V2 → V3 → V4)</h2>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {versionsData.mock_packs.versions.map((pack) => {
              const applied = versionsData.versions.find((v) => v.version_tag === pack.version_tag);
              return (
                <div
                  key={pack.version_tag}
                  className="space-y-3 rounded-xl border p-4"
                  style={{
                    borderColor: applied?.is_active ? "#047857" : "var(--jm-border-subtle)",
                    backgroundColor: applied?.is_active ? "#ecfdf5" : "transparent",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-bold">{pack.version_tag}</span>
                    <span className="rounded-full border px-2 py-0.5 text-[11px] font-bold">
                      {applied?.is_active ? "ACTIVE" : applied ? applied.status : "AVAILABLE"}
                    </span>
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                    {pack.files.length} files · {pack.has_policy_cases ? "Includes 8,000 policy_cases.csv" : "No policy_cases.csv"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onAction={async () => {
                        try {
                          const res = await validatePolicyBundle({
                            version_tag: pack.version_tag,
                            record_rejection: false,
                          });
                          setPreview(res.data ?? null);
                          showToast(
                            res.data?.valid ? "success" : "warning",
                            res.message,
                          );
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Validation failed.");
                        }
                      }}
                    >
                      Dry-Run Preview
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      onAction={async () => {
                        try {
                          const res = await applyPolicyBundle({
                            version_tag: pack.version_tag,
                            notes: `Live promotion via Policy Engine UI (${pack.version_tag})`,
                          });
                          setLastApplyResult(res.data ?? null);
                          showToast("success", res.message);
                          await load();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Apply rejected.");
                          await load();
                        }
                      }}
                    >
                      <Play className="mr-1 h-3 w-3" aria-hidden />
                      {applied ? `Re-Apply ${pack.version_tag} (Test Idempotency)` : `Apply ${pack.version_tag} Live`}
                    </ActionButton>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Last Apply Banner */}
          {lastApplyResult && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs">
              <p className="flex items-center gap-1.5 font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {String(lastApplyResult.status)} — {String(lastApplyResult.version_tag)}
              </p>
              <p className="mt-1 text-emerald-900">{String(lastApplyResult.message)}</p>
              <div className="mt-2 flex flex-wrap gap-4 font-mono text-[11px] text-emerald-900">
                <span>Open migrated: {String(lastApplyResult.open_cases_migrated ?? 0)}</span>
                <span>Dept changes: {String(lastApplyResult.department_changes_on_open_cases ?? 0)}</span>
                <span>WorkOrders created: {String(lastApplyResult.work_orders_created ?? 0)}</span>
                <span>Follow-up requested: {String(lastApplyResult.cases_needing_follow_up ?? 0)}</span>
              </div>
            </div>
          )}

          {/* Dry-Run Preview Report */}
          {preview && (
            <div
              className={`rounded-xl border p-4 text-xs ${
                preview.valid
                  ? "border-sky-300 bg-sky-50 text-sky-950"
                  : "border-red-300 bg-red-50 text-red-950"
              }`}
            >
              <p className="font-bold">
                {preview.valid ? "✓ Validation Passed" : `✕ Validation Rejected (${preview.error_count} error(s))`} —{" "}
                {preview.override_label ?? preview.version_tag} (Active kept: {preview.kept_active_version})
              </p>
              {preview.valid ? (
                <div className="mt-2 space-y-1.5">
                  <p>
                    Categories: <strong>{preview.diff_summary.categories_total}</strong> (+
                    {preview.diff_summary.new_categories_count} new) · Fields:{" "}
                    <strong>{preview.diff_summary.fields_total}</strong> · Local rules:{" "}
                    <strong>{preview.diff_summary.local_rules_total}</strong> · Open cases to re-evaluate:{" "}
                    <strong>{preview.diff_summary.open_cases_to_reevaluate}</strong>
                  </p>
                  {preview.diff_summary.department_changes.length > 0 && (
                    <p>
                      Dept reassignments:{" "}
                      {preview.diff_summary.department_changes
                        .map((d) => `${d.category_id} (${d.from_department}→${d.to_department})`)
                        .join(", ")}
                    </p>
                  )}
                  {preview.diff_summary.newly_sensitive_categories.length > 0 && (
                    <p>
                      Newly sensitive (human review enforced):{" "}
                      {preview.diff_summary.newly_sensitive_categories.join(", ")}
                    </p>
                  )}
                </div>
              ) : (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {preview.errors.slice(0, 10).map((e, idx) => (
                    <li key={`${e.error_code}-${idx}`}>
                      <strong>[{e.error_code}]</strong> {e.message}
                      {e.row ? ` (row ${e.row})` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Negative Safety Tests (invalid_V3) */}
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden />
            <h2 className="font-display text-lg font-bold">Invalid Update Rejection Tests (invalid_V3)</h2>
          </div>
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Test every supplied broken V3 file. Each must fail validation cleanly, log the reason,
            and keep the previous policy version (<strong>{versionsData.active_version}</strong>) active.
          </p>
          <div className="flex flex-wrap gap-2">
            {invalidFiles.map((fn) => (
              <ActionButton
                key={fn}
                size="sm"
                variant="secondary"
                onAction={async () => {
                  try {
                    const res = await validatePolicyBundle({
                      version_tag: "V3",
                      invalid_override_file: fn,
                      record_rejection: true,
                    });
                    setPreview(res.data ?? null);
                    showToast("warning", res.message);
                    await load();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Test failed.");
                  }
                }}
              >
                <AlertTriangle className="mr-1 h-3 w-3 text-amber-700" aria-hidden />
                Test {fn}
              </ActionButton>
            ))}
          </div>

          {versionsData.rejections.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <th className="py-2 pr-3">Rejected File</th>
                    <th className="py-2 pr-3">Kept Active</th>
                    <th className="py-2 pr-3">Errors</th>
                    <th className="py-2">First Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {versionsData.rejections.slice(0, 8).map((r) => (
                    <tr key={r.id} className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                      <td className="py-2 pr-3 font-mono">{r.source_filename ?? r.attempt_tag}</td>
                      <td className="py-2 pr-3 font-bold text-emerald-700">{r.kept_active_version}</td>
                      <td className="py-2 pr-3">{r.error_count}</td>
                      <td className="py-2">{r.errors[0]?.message ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Demo Check Open-Case Inspector */}
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-lg font-bold">Demo Check: Open Case Inspector</h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={inspectRef}
              onChange={(e) => setInspectRef(e.target.value)}
              placeholder="Enter Grievance ID (e.g. GRV-2026-XXXX)"
              className="min-h-10 min-w-64 flex-1 rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <ActionButton
              size="sm"
              onAction={async () => {
                setInspectError(null);
                try {
                  const res = await fetchCasePolicyRequirements(inspectRef.trim());
                  setInspectData(res.data ?? null);
                } catch (err) {
                  setInspectData(null);
                  setInspectError(err instanceof Error ? err.message : "Case not found.");
                }
              }}
            >
              Inspect Case
            </ActionButton>
          </div>
          {inspectError && <p className="text-xs font-semibold text-red-700">{inspectError}</p>}
          {inspectData && (
            <div className="space-y-2 rounded-xl border p-4 text-xs" style={{ borderColor: "var(--jm-border-subtle)" }}>
              <div className="flex flex-wrap gap-4">
                <span><strong>Case ID:</strong> {inspectData.public_reference}</span>
                <span><strong>Active Ver:</strong> {inspectData.active_policy_version}</span>
                <span><strong>Dept:</strong> {inspectData.department_id} {inspectData.department_name}</span>
                <span><strong>Submitted:</strong> {inspectData.submitted_at?.slice(0, 10) ?? "—"}</span>
                <span><strong>Deadline:</strong> {inspectData.resolution_due_at?.slice(0, 10) ?? "—"} ({inspectData.sla_days ?? "—"}d)</span>
                <span><strong>WorkOrders:</strong> {inspectData.work_order_count}</span>
              </div>
              <p>
                <strong>Missing questions:</strong>{" "}
                {inspectData.missing_fields.length > 0
                  ? inspectData.missing_fields.map((f) => formatEventLabel(f.field_id)).join(", ")
                  : "None"}
                {" · "}
                <strong>Invalid answers:</strong>{" "}
                {inspectData.invalid_fields.length > 0
                  ? inspectData.invalid_fields.map((f) => `${formatEventLabel(f.field_id)} (${f.error})`).join(", ")
                  : "None"}
              </p>
              {inspectData.migrations.length > 0 && (
                <ul className="space-y-1 font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                  {inspectData.migrations.map((m, i) => (
                    <li key={`${m.version_tag}-${i}`}>
                      {m.version_tag}: {m.old_department_code} → {m.new_department_code} | due{" "}
                      {m.old_due_at?.slice(0, 10) ?? "?"} → {m.new_due_at?.slice(0, 10) ?? "?"} | rule:{" "}
                      {formatEventLabel(m.rule_source)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Read-only 8,000-case Batch Verifier */}
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-lg font-bold">Batch Verification (8,000 policy_cases.csv)</h2>
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Read-only simulation across all 8,000 supplied rows for V2, V3, or V4 without cluttering live citizen queues.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <ShutterSelect
              value={batchVersion}
              onChange={setBatchVersion}
              ariaLabel="Batch verification version"
              menuMinWidth={190}
              options={[
                { value: "V2", label: "V2 (8,000 cases)" },
                { value: "V3", label: "V3 (8,000 cases)" },
                { value: "V4", label: "V4 (8,000 cases)" },
              ]}
            />
            <label className="flex items-center gap-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={batchOnlyIssues}
                onChange={(e) => setBatchOnlyIssues(e.target.checked)}
              />
              Show only missing/invalid rows
            </label>
            <ActionButton
              size="sm"
              onAction={async () => {
                try {
                  const res = await verifyPolicyCasesBatch({
                    version_tag: batchVersion,
                    only_issues: batchOnlyIssues,
                    page: 1,
                    page_size: 12,
                  });
                  setBatchResult(res.data ?? null);
                  showToast("success", res.message);
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Verification failed.");
                }
              }}
            >
              Run 8,000-Case Check
            </ActionButton>
          </div>
          {batchResult && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                <span className="rounded-lg border px-2 py-1">Total: {batchResult.summary.total_cases}</span>
                <span className="rounded-lg border px-2 py-1">NEW: {batchResult.summary.new_cases}</span>
                <span className="rounded-lg border px-2 py-1">OPEN: {batchResult.summary.open_cases}</span>
                <span className="rounded-lg border px-2 py-1 text-emerald-700">Ready: {batchResult.summary.ready_cases}</span>
                <span className="rounded-lg border px-2 py-1 text-amber-800">Missing req: {batchResult.summary.missing_required_cases}</span>
                <span className="rounded-lg border px-2 py-1 text-red-700">Invalid answer: {batchResult.summary.invalid_answer_cases}</span>
                <span className="rounded-lg border px-2 py-1">Local rules: {batchResult.summary.local_rule_overrides_applied}</span>
                <span className="rounded-lg border px-2 py-1">Review req: {batchResult.summary.require_review_cases}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                      <th className="py-1.5 pr-2">ID</th>
                      <th className="py-1.5 pr-2">State</th>
                      <th className="py-1.5 pr-2">Cat/Taluka</th>
                      <th className="py-1.5 pr-2">Dept/SLA</th>
                      <th className="py-1.5 pr-2">Submitted → Due</th>
                      <th className="py-1.5 pr-2">Outcome</th>
                      <th className="py-1.5">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResult.items.map((it) => (
                      <tr key={it.test_id} className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                        <td className="py-1.5 pr-2 font-mono">{it.test_id}</td>
                        <td className="py-1.5 pr-2">{it.state}</td>
                        <td className="py-1.5 pr-2">{it.category_id} / {it.taluka}</td>
                        <td className="py-1.5 pr-2 font-mono">{it.department_id} · {it.sla_days}d ({it.rule_source === "LOCAL_RULE" ? "local" : "default"})</td>
                        <td className="py-1.5 pr-2 font-mono">{it.submitted_on} → {it.due_on}</td>
                        <td className="py-1.5 pr-2 font-bold">{formatStatusLabel(it.outcome)}</td>
                        <td className="py-1.5">
                          {it.missing_fields.length > 0 ? `missing: ${it.missing_fields.map((f) => formatEventLabel(f)).join(", ")} ` : ""}
                          {it.invalid_fields.length > 0 ? `invalid: ${it.invalid_fields.map((x) => formatEventLabel(x.field_id)).join(", ")}` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminWorkspaceShell>
  );
}
