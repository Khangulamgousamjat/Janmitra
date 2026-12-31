"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { formatStatusLabel, humanizeText } from "@/lib/formatLabels";

interface BoardTask {
  id: string;
  public_reference: string;
  grievance_title: string;
  grievance_priority: string;
  task_code: string;
  title: string;
  owner_department_code: string;
  owner_department_name: string;
  status: string;
  schedule_status: string;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  estimated_duration_hours: number;
  buffer_hours: number;
  due_at: string | null;
  work_type: string;
  access_mode: string;
  site_key: string | null;
  resource_tag: string | null;
  schedule_priority_score: number;
  defer_count: number;
  is_critical_path: boolean;
  schedule_locked: boolean;
}

interface BoardClash {
  id: string;
  clash_type: string;
  severity: string;
  status: string;
  task_a_code: string;
  task_a_dept: string;
  grievance_a_ref: string;
  task_b_code: string;
  task_b_dept: string;
  grievance_b_ref: string;
  overlap_start: string | null;
  overlap_end: string | null;
  site_match_reason: string | null;
  old_window_text: string | null;
  new_window_text: string | null;
  resolution_note: string | null;
}

interface ResourceLimitRow {
  department_code: string;
  department_name: string;
  resource_tag: string;
  max_concurrent: number;
  work_start_hour: number;
  work_end_hour: number;
}

interface ScheduleBoardPayload {
  summary: {
    total_active_tasks: number;
    scheduled_count: number;
    open_clashes: number;
    safety_blocks: number;
    auto_resolved_clashes: number;
    escalated_sla_risks: number;
  };
  tasks: BoardTask[];
  clashes: BoardClash[];
  resource_limits: ResourceLimitRow[];
  defaults: {
    crew_cap: number;
    equipment_cap: number;
    work_start_hour: number;
    work_end_hour: number;
    gps_clash_radius_m: number;
  };
  departments: Array<{ code: string; name: string }>;
  site_keys: string[];
}

interface AutoResolveResult {
  dry_run: boolean;
  scheduled_count: number;
  shifted_count: number;
  clashes_detected: number;
  clashes_resolved: number;
  escalated_count: number;
  proposed_changes: Array<{
    task_id: string;
    public_reference: string;
    task_code: string;
    title: string;
    department_code: string;
    priority_score: number;
    is_critical_path: boolean;
    old_window: string;
    new_window: string;
    moved_later: boolean;
    sla_risk: boolean;
    escalated: boolean;
  }>;
}

function barColor(t: BoardTask): string {
  if (t.schedule_status === "CLASH_HOLD") return "#b91c1c";
  if (t.schedule_status === "ESCALATED_CLASH") return "#9e5e12";
  if (t.schedule_status === "OVERRIDE_APPROVED") return "#6e1f2e";
  if (t.is_critical_path) return "#14475a";
  return "#1f6b4e";
}

function fmtShort(iso: string | null): string {
  if (!iso) return "Unscheduled";
  return iso.slice(5, 16).replace("T", " ") + " UTC";
}

export default function JobScheduleBoardPage() {
  const { showToast } = useAppUi();
  const [board, setBoard] = useState<ScheduleBoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState<"site" | "department">("site");
  const [deptFilter, setDeptFilter] = useState("");
  const [siteFilter, setSiteFilter] = useState("");
  const [sevFilter, setSevFilter] = useState("");
  const [dryRunPreview, setDryRunPreview] = useState<AutoResolveResult | null>(null);
  const [overrideReasons, setOverrideReasons] = useState<Record<string, string>>({});

  // Resource cap editor state
  const [capDept, setCapDept] = useState("D001");
  const [capResource, setCapResource] = useState("EXCAVATOR");
  const [capMax, setCapMax] = useState("1");
  const [capStart, setCapStart] = useState("8");
  const [capEnd, setCapEnd] = useState("20");

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (deptFilter) qs.set("department_code", deptFilter);
      if (siteFilter) qs.set("site_key", siteFilter);
      if (sevFilter) qs.set("severity", sevFilter);
      const res = await apiRequest<ScheduleBoardPayload>(
        `/api/v1/schedule/board${qs.toString() ? `?${qs.toString()}` : ""}`,
      );
      setBoard(res.data ?? null);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not load schedule board.");
    } finally {
      setLoading(false);
    }
  }, [deptFilter, siteFilter, sevFilter, showToast]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const timelineBounds = useMemo(() => {
    const scheduled = (board?.tasks ?? []).filter((t) => t.scheduled_start_at && t.scheduled_end_at);
    if (scheduled.length === 0) return null;
    const minMs = Math.min(...scheduled.map((t) => new Date(t.scheduled_start_at!).getTime()));
    const maxMs = Math.max(...scheduled.map((t) => new Date(t.scheduled_end_at!).getTime()));
    const span = Math.max(maxMs - minMs, 6 * 3600 * 1000);
    return { minMs, maxMs: minMs + span, span };
  }, [board]);

  const groupedTasks = useMemo(() => {
    const groups: Record<string, BoardTask[]> = {};
    for (const t of board?.tasks ?? []) {
      const key =
        groupBy === "site"
          ? t.site_key || "Unassigned Zone"
          : `${t.owner_department_code} · ${t.owner_department_name}`;
      (groups[key] ??= []).push(t);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [board, groupBy]);

  const summary = board?.summary;

  return (
    <AdminWorkspaceShell
      title="Job Schedule & Clashes"
      subtitle="Prevent overlapping digs, wet-plus-live-electric hazards, road re-digging, and crew overload across departments."
    >
      <div className="space-y-5">
        {/* Top KPI Row */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: "Scheduled Jobs", value: summary?.scheduled_count ?? 0, tone: "var(--jm-primary)" },
            { label: "Open Clashes", value: summary?.open_clashes ?? 0, tone: (summary?.open_clashes ?? 0) > 0 ? "#b91c1c" : "var(--jm-status-ok)" },
            { label: "Safety Blocks", value: summary?.safety_blocks ?? 0, tone: (summary?.safety_blocks ?? 0) > 0 ? "#991b1b" : "var(--jm-status-ok)" },
            { label: "Auto-Resolved", value: summary?.auto_resolved_clashes ?? 0, tone: "#1f6b4e" },
            { label: "SLA Risks", value: summary?.escalated_sla_risks ?? 0, tone: (summary?.escalated_sla_risks ?? 0) > 0 ? "#9e5e12" : "var(--jm-text-primary)" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border p-4"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--jm-text-muted)" }}>
                {kpi.label}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold" style={{ color: kpi.tone }}>
                {kpi.value}
              </p>
            </div>
          ))}
        </section>

        {/* Action & Filter Toolbar */}
        <section
          className="space-y-3 rounded-2xl border p-4"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ActionButton
              size="sm"
              variant="outline"
              onAction={async () => {
                try {
                  const res = await apiRequest<ScheduleBoardPayload>("/api/v1/schedule/demo-scenarios", {
                    method: "POST",
                    csrfToken: readCsrfCookie(),
                  });
                  setBoard(res.data ?? null);
                  setDryRunPreview(null);
                  showToast("success", res.message);
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Could not load demo scenarios.");
                }
              }}
            >
              <FlaskConical className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Load Demo Clashes
            </ActionButton>

            <ActionButton
              size="sm"
              variant="secondary"
              onAction={async () => {
                try {
                  const res = await apiRequest<AutoResolveResult>("/api/v1/schedule/auto-resolve", {
                    method: "POST",
                    csrfToken: readCsrfCookie(),
                    body: { dry_run: true },
                  });
                  setDryRunPreview(res.data ?? null);
                  showToast("info", res.message);
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Preview failed.");
                }
              }}
            >
              Preview Shifts (Dry Run)
            </ActionButton>

            <ActionButton
              size="sm"
              onAction={async () => {
                try {
                  const res = await apiRequest<AutoResolveResult>("/api/v1/schedule/auto-resolve", {
                    method: "POST",
                    csrfToken: readCsrfCookie(),
                    body: { dry_run: false },
                  });
                  setDryRunPreview(null);
                  showToast("success", res.message);
                  await loadBoard();
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Auto-schedule failed.");
                }
              }}
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden />
              Auto-Schedule All
            </ActionButton>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadBoard()}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors hover:bg-[var(--jm-surface-muted)]"
                style={{ borderColor: "var(--jm-border-strong)" }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />
                Refresh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <ShutterSelect
              size="sm"
              fullWidth
              ariaLabel="Group timeline by"
              value={groupBy}
              onChange={(v) => setGroupBy(v === "department" ? "department" : "site")}
              options={[
                { value: "site", label: "Group by Zone / Road" },
                { value: "department", label: "Group by Department" },
              ]}
            />
            <ShutterSelect
              size="sm"
              fullWidth
              ariaLabel="Filter by department"
              value={deptFilter}
              onChange={setDeptFilter}
              options={[
                { value: "", label: "All Departments" },
                ...(board?.departments ?? []).map((d) => ({ value: d.code, label: `${d.code} · ${d.name}` })),
              ]}
            />
            <ShutterSelect
              size="sm"
              fullWidth
              ariaLabel="Filter by zone"
              value={siteFilter}
              onChange={setSiteFilter}
              options={[
                { value: "", label: "All Zones / Roads" },
                ...(board?.site_keys ?? []).map((s) => ({ value: s, label: s })),
              ]}
            />
            <ShutterSelect
              size="sm"
              fullWidth
              ariaLabel="Filter by clash severity"
              value={sevFilter}
              onChange={setSevFilter}
              options={[
                { value: "", label: "All Severities" },
                { value: "CRITICAL", label: "Critical (Safety)" },
                { value: "HIGH", label: "High (Dig / Order)" },
                { value: "MEDIUM", label: "Medium (Capacity)" },
              ]}
            />
          </div>
        </section>

        {/* Dry-Run Preview Banner */}
        {dryRunPreview && (
          <section className="space-y-2 rounded-2xl border border-sky-300 bg-sky-50 p-4 text-xs text-sky-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">
                Dry-Run Preview (Nothing Saved Yet): {dryRunPreview.clashes_detected} clash(es) found ·{" "}
                {dryRunPreview.shifted_count} job(s) will shift · {dryRunPreview.escalated_count} SLA alert(s)
              </p>
              <button
                type="button"
                onClick={() => setDryRunPreview(null)}
                className="font-bold underline"
              >
                Dismiss
              </button>
            </div>
            <div className="space-y-1">
              {dryRunPreview.proposed_changes.map((ch) => (
                <p key={ch.task_id} className="font-mono text-[11px]">
                  <strong>{ch.public_reference} {ch.task_code}</strong> ({ch.department_code}, score {ch.priority_score}):{" "}
                  {ch.old_window} → <strong>{ch.new_window}</strong>
                  {ch.moved_later ? " [SHIFTED]" : " [PINNED]"}
                  {ch.sla_risk ? " [SLA RISK]" : ""}
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Pure-CSS Timeline / Gantt Chart */}
        <section
          className="overflow-hidden rounded-2xl border"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
            style={{ borderColor: "var(--jm-border-subtle)" }}
          >
            <h2 className="flex items-center gap-2 font-display text-sm font-bold">
              <CalendarClock className="h-4 w-4" aria-hidden />
              Department Work Timeline (Gantt View)
            </h2>
            <span className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
              Working Hours: {String(board?.defaults.work_start_hour ?? 8).padStart(2, "0")}:00–
              {String(board?.defaults.work_end_hour ?? 20).padStart(2, "0")}:00 · GPS Radius:{" "}
              {board?.defaults.gps_clash_radius_m ?? 150}m
            </span>
          </div>

          <div className="jm-shutter-scroll max-h-[420px] overflow-auto p-5">
            {groupedTasks.length === 0 ? (
              <p className="py-8 text-center text-xs" style={{ color: "var(--jm-text-muted)" }}>
                No scheduled tasks yet. Click <strong>Load Demo Clashes</strong> above to simulate a multi-department road/water/electric clash instantly.
              </p>
            ) : (
              <div className="space-y-4">
                {groupedTasks.map(([groupLabel, gtasks]) => (
                  <div key={groupLabel} className="space-y-2">
                    <p
                      className="text-xs font-extrabold uppercase tracking-wide"
                      style={{ color: "var(--jm-primary)" }}
                    >
                      {groupLabel}
                    </p>
                    <div className="space-y-2">
                      {gtasks.map((t) => {
                        let leftPct = 0;
                        let widthPct = 100;
                        if (timelineBounds && t.scheduled_start_at && t.scheduled_end_at) {
                          const sMs = new Date(t.scheduled_start_at).getTime();
                          const eMs = new Date(t.scheduled_end_at).getTime();
                          leftPct = Math.max(0, ((sMs - timelineBounds.minMs) / timelineBounds.span) * 100);
                          widthPct = Math.max(8, Math.min(100 - leftPct, ((eMs - sMs) / timelineBounds.span) * 100));
                        }
                        return (
                          <div key={t.id} className="grid grid-cols-1 gap-2 md:grid-cols-[260px_1fr] md:items-center">
                            <div className="text-xs">
                              <Link
                                href={`/admin/local/grievances/${encodeURIComponent(t.public_reference)}#task-coordination`}
                                className="font-mono font-bold hover:underline"
                                style={{ color: "var(--jm-primary)" }}
                              >
                                {t.public_reference} · {t.task_code}
                              </Link>
                              <p className="truncate font-semibold">{t.title}</p>
                              <p className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                                {t.owner_department_code} · {formatStatusLabel(t.work_type)} · Score {t.schedule_priority_score}
                              </p>
                            </div>
                            <div
                              className="relative h-9 overflow-hidden rounded-lg border"
                              style={{
                                backgroundColor: "var(--jm-surface-muted)",
                                borderColor: "var(--jm-border-subtle)",
                              }}
                              title={`${t.title} | ${fmtShort(t.scheduled_start_at)} → ${fmtShort(t.scheduled_end_at)}`}
                            >
                              {t.scheduled_start_at ? (
                                <div
                                  className="absolute top-1 bottom-1 flex items-center overflow-hidden rounded-md px-2 text-[10px] font-bold text-white"
                                  style={{
                                    left: `${leftPct}%`,
                                    width: `${widthPct}%`,
                                    backgroundColor: barColor(t),
                                  }}
                                >
                                  <span className="truncate">
                                    {t.is_critical_path ? "★ " : ""}
                                    {fmtShort(t.scheduled_start_at)} ({t.estimated_duration_hours}h)
                                  </span>
                                </div>
                              ) : (
                                <span className="flex h-full items-center px-3 text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                                  Unscheduled — click Auto-Schedule All
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Clash Resolution Queue */}
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="flex items-center gap-2 font-display text-sm font-bold">
            <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden />
            Detected Clashes &amp; Resolutions ({board?.clashes.length ?? 0})
          </h2>

          {(board?.clashes.length ?? 0) === 0 ? (
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              No clashes recorded yet. Everything is cleanly separated.
            </p>
          ) : (
            <div className="space-y-2.5">
              {board!.clashes.map((c) => {
                const isOpen = c.status === "OPEN";
                return (
                  <div
                    key={c.id}
                    className={`space-y-2 rounded-xl border p-3.5 text-xs ${
                      isOpen
                        ? c.severity === "CRITICAL"
                          ? "border-red-400 bg-red-50"
                          : "border-amber-300 bg-amber-50"
                        : "border-emerald-300 bg-emerald-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {isOpen ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-red-700" aria-hidden />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden />
                        )}
                        <strong>{formatStatusLabel(c.clash_type)}</strong>
                        <span className="rounded-full border border-current px-2 py-0.5 text-[10px] font-bold">
                          {formatStatusLabel(c.severity)}
                        </span>
                        <span className="rounded-full border border-current px-2 py-0.5 text-[10px] font-bold">
                          {formatStatusLabel(c.status)}
                        </span>
                      </div>
                      <span className="font-mono text-[11px]">
                        {c.grievance_a_ref} {c.task_a_code} ({c.task_a_dept}) vs {c.grievance_b_ref} {c.task_b_code} ({c.task_b_dept})
                      </span>
                    </div>
                    <p>{humanizeText(c.site_match_reason)}</p>
                    {c.old_window_text && c.new_window_text && (
                      <p className="font-mono text-[11px]">
                        Shifted: {c.old_window_text} → <strong>{c.new_window_text}</strong>
                      </p>
                    )}
                    {c.resolution_note && <p className="text-[11px] font-semibold">{c.resolution_note}</p>}

                    {isOpen && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={overrideReasons[c.id] ?? ""}
                          onChange={(e) => setOverrideReasons((p) => ({ ...p, [c.id]: e.target.value }))}
                          placeholder="Senior override reason (min 5 chars)…"
                          className="min-h-8 min-w-52 flex-1 rounded-lg border bg-white px-2.5 text-xs"
                          style={{ borderColor: "var(--jm-border-strong)" }}
                        />
                        <ActionButton
                          size="sm"
                          variant="outline"
                          onAction={async () => {
                            try {
                              const res = await apiRequest(`/api/v1/schedule/clashes/${c.id}/override`, {
                                method: "POST",
                                csrfToken: readCsrfCookie(),
                                body: { reason: (overrideReasons[c.id] ?? "").trim(), lock_both: true },
                              });
                              showToast("success", res.message);
                              await loadBoard();
                            } catch (err) {
                              showToast("error", err instanceof Error ? err.message : "Override requires senior role.");
                            }
                          }}
                        >
                          Senior Override
                        </ActionButton>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Department Crew & Equipment Caps */}
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="flex items-center gap-2 font-display text-sm font-bold">
            <Wrench className="h-4 w-4" aria-hidden />
            Department Crew &amp; Equipment Limits
          </h2>
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Defaults: {board?.defaults.crew_cap ?? 2} concurrent crews per department,{" "}
            {board?.defaults.equipment_cap ?? 1} heavy machine per type. Senior officers can tune limits below.
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            <ShutterSelect
              size="sm"
              fullWidth
              ariaLabel="Department for cap"
              value={capDept}
              onChange={setCapDept}
              options={(board?.departments ?? [{ code: "D001", name: "PWD" }]).map((d) => ({
                value: d.code,
                label: `${d.code}`,
              }))}
            />
            <ShutterSelect
              size="sm"
              fullWidth
              ariaLabel="Resource tag"
              value={capResource}
              onChange={setCapResource}
              options={[
                { value: "CREW", label: "Crew" },
                { value: "EXCAVATOR", label: "Excavator" },
                { value: "LADDER_VAN", label: "Ladder Van" },
                { value: "JETTING_TRUCK", label: "Jetting Truck" },
                { value: "PAVER_MACHINE", label: "Paver Machine" },
              ]}
            />
            <input
              type="number"
              min={1}
              max={20}
              value={capMax}
              onChange={(e) => setCapMax(e.target.value)}
              aria-label="Max concurrent"
              className="min-h-9 rounded-lg border px-2 text-xs"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <input
              type="number"
              min={0}
              max={23}
              value={capStart}
              onChange={(e) => setCapStart(e.target.value)}
              aria-label="Start hour"
              className="min-h-9 rounded-lg border px-2 text-xs"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <input
              type="number"
              min={1}
              max={24}
              value={capEnd}
              onChange={(e) => setCapEnd(e.target.value)}
              aria-label="End hour"
              className="min-h-9 rounded-lg border px-2 text-xs"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <ActionButton
              size="sm"
              onAction={async () => {
                try {
                  const res = await apiRequest(`/api/v1/schedule/resources/${capDept}`, {
                    method: "PUT",
                    csrfToken: readCsrfCookie(),
                    body: {
                      resource_tag: capResource,
                      max_concurrent: Number(capMax) || 1,
                      work_start_hour: Number(capStart) || 8,
                      work_end_hour: Number(capEnd) || 20,
                    },
                  });
                  showToast("success", res.message);
                  await loadBoard();
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Could not update limit.");
                }
              }}
            >
              Save Cap
            </ActionButton>
          </div>

          {(board?.resource_limits.length ?? 0) > 0 && (
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              {board!.resource_limits.map((r) => (
                <span
                  key={`${r.department_code}-${r.resource_tag}`}
                  className="rounded-full border px-3 py-1 font-mono"
                  style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface-muted)" }}
                >
                  {r.department_code} · {formatStatusLabel(r.resource_tag)}: max {r.max_concurrent} ({r.work_start_hour}:00–{r.work_end_hour}:00)
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminWorkspaceShell>
  );
}
