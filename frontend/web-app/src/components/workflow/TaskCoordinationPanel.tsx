"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  GitBranch,
  Play,
  Sparkles,
} from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { formatStatusLabel, humanizeText } from "@/lib/formatLabels";

interface TaskTransferItem {
  hop_no: number;
  from_department_code: string;
  to_department_code: string;
  reason: string;
  progress_made: boolean;
  outcome: string;
  transferred_at: string | null;
}

interface TaskOpenClash {
  id: string;
  clash_type: string;
  severity: string;
  reason: string | null;
}

interface LinkedTaskItem {
  id: string;
  task_code: string;
  title: string;
  description: string | null;
  required: boolean;
  owner_department_code: string;
  owner_department_name: string;
  senior_department_code: string | null;
  senior_owner_name: string | null;
  status: string;
  due_at: string | null;
  depends_on: string[];
  waiting_on: string[];
  can_start_now: boolean;
  progress_note: string | null;
  transfer_count: number;
  loop_detected: boolean;
  escalation_id: string | null;
  transfers: TaskTransferItem[];
  // Extension 03 Update: Job scheduling fields
  scheduled_start_at?: string | null;
  scheduled_end_at?: string | null;
  estimated_duration_hours?: number;
  buffer_hours?: number;
  work_type?: string;
  access_mode?: string;
  site_key?: string | null;
  resource_tag?: string | null;
  schedule_priority_score?: number;
  defer_count?: number;
  is_critical_path?: boolean;
  schedule_status?: string;
  schedule_locked?: boolean;
  open_clashes?: TaskOpenClash[];
}

interface TasksPayload {
  public_reference: string;
  parent_status: string;
  total_tasks: number;
  can_close_parent: boolean;
  incomplete_required_count: number;
  tasks: LinkedTaskItem[];
}

interface SchedulePreviewResult {
  dry_run: boolean;
  task_code: string;
  requested_window: string;
  recommended_window: string;
  clash_count: number;
  clashes: Array<{
    clash_type: string;
    severity: string;
    other_task_code: string;
    other_public_reference: string;
    other_department_code: string;
    reason: string | null;
  }>;
}

const STATUS_STYLE: Record<string, string> = {
  READY: "border-emerald-300 bg-emerald-50 text-emerald-900",
  BLOCKED: "border-amber-300 bg-amber-50 text-amber-900",
  IN_PROGRESS: "border-sky-300 bg-sky-50 text-sky-900",
  COMPLETED: "border-emerald-500 bg-emerald-100 text-emerald-950",
  ESCALATED_LOOP_STOPPED: "border-red-400 bg-red-50 text-red-950",
  CANCELLED_BY_SENIOR: "border-stone-300 bg-stone-100 text-stone-700",
};

const WORK_TYPE_OPTIONS = [
  { value: "GENERAL", label: "General Work" },
  { value: "WATER_EXCAVATION", label: "Water Excavation" },
  { value: "UNDERGROUND_UTILITY", label: "Underground Utility" },
  { value: "LIVE_ELECTRICAL", label: "Live Electrical" },
  { value: "ROAD_PAVING", label: "Road Paving" },
  { value: "SANITATION", label: "Sanitation" },
];

const ACCESS_MODE_OPTIONS = [
  { value: "SHARED_SITE", label: "Shared Site" },
  { value: "EXCLUSIVE_DIG", label: "Exclusive Dig Lock" },
  { value: "NON_INTRUSIVE", label: "Non-Intrusive" },
];

const RESOURCE_OPTIONS = [
  { value: "", label: "Crew Only" },
  { value: "EXCAVATOR", label: "Excavator" },
  { value: "LADDER_VAN", label: "Ladder Van" },
  { value: "JETTING_TRUCK", label: "Jetting Truck" },
  { value: "PAVER_MACHINE", label: "Paver Machine" },
];

function fmtSlot(start?: string | null, end?: string | null): string {
  if (!start || !end) return "Not scheduled yet";
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return "Not scheduled yet";
  const d = s.toISOString().slice(0, 10);
  const st = s.toISOString().slice(11, 16);
  const et = e.toISOString().slice(11, 16);
  const ed = e.toISOString().slice(0, 10);
  return ed === d ? `${d} · ${st}–${et} UTC` : `${d} ${st} → ${ed} ${et} UTC`;
}

/**
 * Extension 03 (HackFusion 4.0): Multi-Department Task Coordination, Loop Guard & Job Scheduling.
 * - Staff mode: full board with Auto-Schedule, clash checks, Start/Complete, Transfer & Loop Guard.
 * - Citizen mode: clean read-only window & status view (zero cross-case IDs or internal details).
 */
export function TaskCoordinationPanel({
  publicRef,
  mode = "staff",
  onParentRefresh,
}: {
  publicRef: string;
  mode?: "staff" | "citizen";
  onParentRefresh?: () => void;
}) {
  const { showToast } = useAppUi();
  const [data, setData] = useState<TasksPayload | null>(null);
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [transferReasons, setTransferReasons] = useState<Record<string, string>>({});
  const [actionNotes, setActionNotes] = useState<Record<string, string>>({});
  const [openSchedulerCode, setOpenSchedulerCode] = useState<string | null>(null);
  const [schedDraft, setSchedDraft] = useState({
    start: "",
    duration: "4",
    buffer: "2",
    workType: "GENERAL",
    accessMode: "SHARED_SITE",
    siteKey: "",
    resourceTag: "",
  });
  const [previewResult, setPreviewResult] = useState<SchedulePreviewResult | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<TasksPayload>(
        `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks`,
      );
      setData(res.data ?? null);
    } catch {
      setData(null);
    }
  }, [publicRef]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditorFor = (t: LinkedTaskItem) => {
    setPreviewResult(null);
    if (openSchedulerCode === t.task_code) {
      setOpenSchedulerCode(null);
      return;
    }
    const defaultStart = t.scheduled_start_at
      ? t.scheduled_start_at.slice(0, 16)
      : new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16);
    setSchedDraft({
      start: defaultStart,
      duration: String(t.estimated_duration_hours ?? 4),
      buffer: String(t.buffer_hours ?? 2),
      workType: t.work_type ?? "GENERAL",
      accessMode: t.access_mode ?? "SHARED_SITE",
      siteKey: t.site_key ?? "",
      resourceTag: t.resource_tag ?? "",
    });
    setOpenSchedulerCode(t.task_code);
  };

  if (!data) return null;
  if (mode === "citizen" && data.total_tasks === 0) return null;

  return (
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <GitBranch className="h-4 w-4" aria-hidden />
          <h2 className="font-display text-base font-bold">
            Multi-Department Tasks ({data.total_tasks})
          </h2>
          {data.total_tasks > 0 && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                data.can_close_parent
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
            >
              {data.can_close_parent
                ? "All required tasks complete — ready to close"
                : `${data.incomplete_required_count} required task(s) open — grievance stays open`}
            </span>
          )}
        </div>

        {mode === "staff" && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/local/schedule"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors hover:bg-[var(--jm-surface-muted)]"
              style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-primary)" }}
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden />
              Job Schedule Board
            </Link>
            {data.total_tasks > 0 && (
              <ActionButton
                size="sm"
                onAction={async () => {
                  try {
                    const res = await apiRequest<{ scheduled_count: number; clashes_resolved: number }>(
                      "/api/v1/schedule/auto-resolve",
                      {
                        method: "POST",
                        csrfToken: readCsrfCookie(),
                        body: { public_ref: publicRef, dry_run: false },
                      },
                    );
                    showToast("success", res.message);
                    await load();
                    onParentRefresh?.();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Auto-schedule failed.");
                  }
                }}
              >
                <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />
                Auto-Schedule Case
              </ActionButton>
            )}
            {data.total_tasks === 0 && (
              <ActionButton
                size="sm"
                onAction={async () => {
                  try {
                    const res = await apiRequest<TasksPayload>(
                      `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks/demo-burst-pipe`,
                      { method: "POST", csrfToken: readCsrfCookie() },
                    );
                    setData(res.data ?? null);
                    showToast("success", res.message);
                    onParentRefresh?.();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Could not create tasks.");
                  }
                }}
              >
                Create Burst Pipe Demo Tasks
              </ActionButton>
            )}
          </div>
        )}
      </div>

      {data.total_tasks === 0 ? (
        <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          No linked multi-department tasks yet. Use the button above to create the Burst Pipe
          coordination workflow (Water &amp; Electricity start in parallel; Road repairs wait on Water).
        </p>
      ) : (
        <div className="space-y-3">
          {data.tasks.map((t) => (
            <div
              key={t.id}
              className="space-y-2.5 rounded-xl border p-4 text-xs"
              style={{
                borderColor: t.loop_detected || (t.open_clashes?.length ?? 0) > 0
                  ? "#dc2626"
                  : "var(--jm-border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold">{t.task_code}</span>
                  <span className="text-sm font-bold">{t.title}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      STATUS_STYLE[t.status] ?? "border-stone-300"
                    }`}
                  >
                    {t.status === "COMPLETED" && <CheckCircle2 className="h-3 w-3" aria-hidden />}
                    {t.status === "BLOCKED" && <Clock className="h-3 w-3" aria-hidden />}
                    {t.status === "ESCALATED_LOOP_STOPPED" && (
                      <AlertOctagon className="h-3 w-3" aria-hidden />
                    )}
                    {formatStatusLabel(t.status)}
                  </span>
                  {mode === "staff" && t.is_critical_path && (
                    <span className="rounded-full border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-900">
                      Critical Path
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                  Owner: {t.owner_department_code} {t.owner_department_name}
                  {t.due_at ? ` · Due ${t.due_at.slice(0, 10)}` : ""}
                </span>
              </div>

              {/* Scheduled Time Slot & Coordination Metadata */}
              <div
                className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-[11px]"
                style={{
                  backgroundColor: "var(--jm-surface-muted)",
                  borderColor: "var(--jm-border-subtle)",
                }}
              >
                <CalendarClock className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden />
                <span className="font-semibold">
                  {mode === "citizen" ? "Planned Window:" : "Slot:"}{" "}
                  {fmtSlot(t.scheduled_start_at, t.scheduled_end_at)}
                </span>
                {mode === "staff" && (
                  <>
                    <span className="rounded-full border px-2 py-0.5" style={{ borderColor: "var(--jm-border-strong)" }}>
                      {formatStatusLabel(t.work_type ?? "GENERAL")}
                    </span>
                    <span className="rounded-full border px-2 py-0.5" style={{ borderColor: "var(--jm-border-strong)" }}>
                      {formatStatusLabel(t.access_mode ?? "SHARED_SITE")}
                    </span>
                    {t.site_key && (
                      <span className="rounded-full border px-2 py-0.5 font-mono" style={{ borderColor: "var(--jm-border-strong)" }}>
                        Zone: {t.site_key}
                      </span>
                    )}
                    {t.resource_tag && (
                      <span className="rounded-full border px-2 py-0.5" style={{ borderColor: "var(--jm-border-strong)" }}>
                        {formatStatusLabel(t.resource_tag)}
                      </span>
                    )}
                    {(t.schedule_priority_score ?? 0) > 0 && (
                      <span className="rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 font-bold text-sky-900">
                        Priority Score {t.schedule_priority_score}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditorFor(t)}
                      className="ml-auto font-bold underline-offset-2 hover:underline"
                      style={{ color: "var(--jm-primary)" }}
                    >
                      {openSchedulerCode === t.task_code ? "Close Scheduler" : "Schedule / Check Clashes"}
                    </button>
                  </>
                )}
              </div>

              {t.waiting_on.length > 0 && (
                <p className="font-semibold text-amber-800">
                  Waiting for prerequisite task(s): {t.waiting_on.join(", ")}
                </p>
              )}

              {(t.open_clashes?.length ?? 0) > 0 && (
                <div className="space-y-1 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-red-900">
                  {t.open_clashes!.map((c) => (
                    <p key={c.id} className="flex items-start gap-1.5 font-semibold">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>
                        {mode === "citizen"
                          ? "Rescheduled due to municipal utility coordination in your area."
                          : `${formatStatusLabel(c.clash_type)} (${formatStatusLabel(c.severity)}): ${humanizeText(c.reason)}`}
                      </span>
                    </p>
                  ))}
                </div>
              )}

              {t.loop_detected && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 font-semibold text-red-900">
                  Hand-off loop stopped! Responsible Senior Officer:{" "}
                  {t.senior_owner_name ?? t.senior_department_code ?? "Coordination Cell (D020)"}
                </p>
              )}

              {mode === "staff" && openSchedulerCode === t.task_code && (
                <div
                  className="space-y-2.5 rounded-xl border p-3.5"
                  style={{ backgroundColor: "var(--jm-surface-muted)", borderColor: "var(--jm-border-strong)" }}
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold">Start (UTC)</span>
                      <input
                        type="datetime-local"
                        value={schedDraft.start}
                        onChange={(e) => setSchedDraft((p) => ({ ...p, start: e.target.value }))}
                        className="min-h-9 w-full rounded-lg border px-2 text-xs"
                        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold">Duration (hrs)</span>
                      <input
                        type="number"
                        min={1}
                        max={72}
                        value={schedDraft.duration}
                        onChange={(e) => setSchedDraft((p) => ({ ...p, duration: e.target.value }))}
                        className="min-h-9 w-full rounded-lg border px-2 text-xs"
                        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold">Buffer After (hrs)</span>
                      <input
                        type="number"
                        min={0}
                        max={48}
                        value={schedDraft.buffer}
                        onChange={(e) => setSchedDraft((p) => ({ ...p, buffer: e.target.value }))}
                        className="min-h-9 w-full rounded-lg border px-2 text-xs"
                        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold">Work Type</span>
                      <ShutterSelect
                        size="sm"
                        fullWidth
                        ariaLabel="Work type"
                        value={schedDraft.workType}
                        onChange={(val) => setSchedDraft((p) => ({ ...p, workType: val }))}
                        options={WORK_TYPE_OPTIONS}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold">Access Mode</span>
                      <ShutterSelect
                        size="sm"
                        fullWidth
                        ariaLabel="Access mode"
                        value={schedDraft.accessMode}
                        onChange={(val) => setSchedDraft((p) => ({ ...p, accessMode: val }))}
                        options={ACCESS_MODE_OPTIONS}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold">Equipment</span>
                      <ShutterSelect
                        size="sm"
                        fullWidth
                        ariaLabel="Equipment tag"
                        value={schedDraft.resourceTag}
                        onChange={(val) => setSchedDraft((p) => ({ ...p, resourceTag: val }))}
                        options={RESOURCE_OPTIONS}
                      />
                    </div>
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold">Zone / Site Key</span>
                      <input
                        type="text"
                        value={schedDraft.siteKey}
                        onChange={(e) => setSchedDraft((p) => ({ ...p, siteKey: e.target.value }))}
                        placeholder="WARD-5:STATION-ROAD"
                        className="min-h-9 w-full rounded-lg border px-2 font-mono text-xs"
                        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onAction={async () => {
                        try {
                          const res = await apiRequest<SchedulePreviewResult>(
                            `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks/${t.task_code}/schedule`,
                            {
                              method: "POST",
                              csrfToken: readCsrfCookie(),
                              body: {
                                scheduled_start_at: schedDraft.start ? `${schedDraft.start}:00Z` : undefined,
                                estimated_duration_hours: Number(schedDraft.duration) || 4,
                                buffer_hours: Number(schedDraft.buffer) || 2,
                                work_type: schedDraft.workType,
                                access_mode: schedDraft.accessMode,
                                site_key: schedDraft.siteKey.trim() || undefined,
                                resource_tag: schedDraft.resourceTag || undefined,
                                dry_run: true,
                              },
                            },
                          );
                          setPreviewResult(res.data ?? null);
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Clash check failed.");
                        }
                      }}
                    >
                      Dry-Run Clash Check
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      onAction={async () => {
                        try {
                          const res = await apiRequest<SchedulePreviewResult>(
                            `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks/${t.task_code}/schedule`,
                            {
                              method: "POST",
                              csrfToken: readCsrfCookie(),
                              body: {
                                scheduled_start_at: schedDraft.start ? `${schedDraft.start}:00Z` : undefined,
                                estimated_duration_hours: Number(schedDraft.duration) || 4,
                                buffer_hours: Number(schedDraft.buffer) || 2,
                                work_type: schedDraft.workType,
                                access_mode: schedDraft.accessMode,
                                site_key: schedDraft.siteKey.trim() || undefined,
                                resource_tag: schedDraft.resourceTag || undefined,
                                dry_run: false,
                              },
                            },
                          );
                          showToast(res.data?.clash_count ? "warning" : "success", res.message);
                          setPreviewResult(res.data ?? null);
                          await load();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Could not save slot.");
                        }
                      }}
                    >
                      Save Slot
                    </ActionButton>
                  </div>
                  {previewResult && previewResult.task_code === t.task_code && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-[11px] ${
                        previewResult.clash_count > 0
                          ? "border-amber-300 bg-amber-50 text-amber-950"
                          : "border-emerald-300 bg-emerald-50 text-emerald-950"
                      }`}
                    >
                      <p className="font-bold">
                        {previewResult.dry_run ? "Dry-Run Preview: " : "Saved: "}
                        {previewResult.clash_count} clash(es) · Requested {previewResult.requested_window}
                        {previewResult.clash_count > 0 && ` · Suggested Safe Slot: ${previewResult.recommended_window}`}
                      </p>
                      {previewResult.clashes.map((c, idx) => (
                        <p key={`${c.clash_type}-${idx}`} className="mt-1">
                          • {formatStatusLabel(c.clash_type)} ({formatStatusLabel(c.severity)}) vs{" "}
                          {c.other_public_reference} {c.other_task_code} ({c.other_department_code}):{" "}
                          {humanizeText(c.reason)}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {mode === "staff" && t.status !== "COMPLETED" && t.status !== "CANCELLED_BY_SENIOR" && (
                <div className="space-y-2 border-t pt-2.5" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={actionNotes[t.task_code] ?? ""}
                      onChange={(e) =>
                        setActionNotes((p) => ({ ...p, [t.task_code]: e.target.value }))
                      }
                      placeholder="Work/completion note…"
                      className="min-h-9 min-w-48 flex-1 rounded-lg border px-2.5 text-xs"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    />
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onAction={async () => {
                        try {
                          const res = await apiRequest<TasksPayload>(
                            `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks/${t.task_code}/status`,
                            {
                              method: "POST",
                              csrfToken: readCsrfCookie(),
                              body: {
                                action: "START",
                                note: actionNotes[t.task_code] ?? "",
                              },
                            },
                          );
                          setData(res.data ?? null);
                          showToast("success", res.message);
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Blocked.");
                        }
                      }}
                    >
                      <Play className="mr-1 h-3 w-3" aria-hidden /> Start
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      onAction={async () => {
                        try {
                          const res = await apiRequest<TasksPayload>(
                            `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks/${t.task_code}/status`,
                            {
                              method: "POST",
                              csrfToken: readCsrfCookie(),
                              body: {
                                action: "COMPLETE",
                                note: actionNotes[t.task_code] || "Task completed and verified.",
                              },
                            },
                          );
                          setData(res.data ?? null);
                          showToast("success", res.message);
                          onParentRefresh?.();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Blocked.");
                        }
                      }}
                    >
                      Complete
                    </ActionButton>
                  </div>

                  {t.status !== "ESCALATED_LOOP_STOPPED" && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={transferTargets[t.task_code] ?? ""}
                        onChange={(e) =>
                          setTransferTargets((p) => ({ ...p, [t.task_code]: e.target.value }))
                        }
                        placeholder="Target dept (e.g. D001)"
                        className="min-h-9 w-40 rounded-lg border px-2.5 font-mono text-xs"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                      <input
                        type="text"
                        value={transferReasons[t.task_code] ?? ""}
                        onChange={(e) =>
                          setTransferReasons((p) => ({ ...p, [t.task_code]: e.target.value }))
                        }
                        placeholder="Transfer reason…"
                        className="min-h-9 min-w-44 flex-1 rounded-lg border px-2.5 text-xs"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onAction={async () => {
                          try {
                            const res = await apiRequest<TasksPayload>(
                              `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks/${t.task_code}/transfer`,
                              {
                                method: "POST",
                                csrfToken: readCsrfCookie(),
                                body: {
                                  to_department_code: (transferTargets[t.task_code] ?? "D001").trim(),
                                  reason: (transferReasons[t.task_code] ?? "Hand-off requested").trim(),
                                },
                              },
                            );
                            setData(res.data ?? null);
                            showToast(
                              (res.data as unknown as { loop_detected?: boolean })?.loop_detected
                                ? "warning"
                                : "info",
                              res.message,
                            );
                          } catch (err) {
                            showToast("error", err instanceof Error ? err.message : "Transfer failed.");
                          }
                        }}
                      >
                        <ArrowRightLeft className="mr-1 h-3 w-3" aria-hidden /> Transfer
                      </ActionButton>
                    </div>
                  )}
                </div>
              )}

              {t.transfers.length > 0 && (
                <ul className="space-y-1 font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                  {t.transfers.map((tr) => (
                    <li key={tr.hop_no}>
                      Hop {tr.hop_no}: {tr.from_department_code} → {tr.to_department_code} ·{" "}
                      <strong>{formatStatusLabel(tr.outcome)}</strong>
                      {tr.progress_made ? " (with progress)" : " (unchanged)"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
