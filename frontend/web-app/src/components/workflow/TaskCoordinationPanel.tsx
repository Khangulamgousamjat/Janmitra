"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertOctagon, ArrowRightLeft, CheckCircle2, Clock, GitBranch, Play } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { formatStatusLabel } from "@/lib/formatLabels";

interface TaskTransferItem {
  hop_no: number;
  from_department_code: string;
  to_department_code: string;
  reason: string;
  progress_made: boolean;
  outcome: string;
  transferred_at: string | null;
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
}

interface TasksPayload {
  public_reference: string;
  parent_status: string;
  total_tasks: number;
  can_close_parent: boolean;
  incomplete_required_count: number;
  tasks: LinkedTaskItem[];
}

const STATUS_STYLE: Record<string, string> = {
  READY: "border-emerald-300 bg-emerald-50 text-emerald-900",
  BLOCKED: "border-amber-300 bg-amber-50 text-amber-900",
  IN_PROGRESS: "border-sky-300 bg-sky-50 text-sky-900",
  COMPLETED: "border-emerald-500 bg-emerald-100 text-emerald-950",
  ESCALATED_LOOP_STOPPED: "border-red-400 bg-red-50 text-red-950",
  CANCELLED_BY_SENIOR: "border-stone-300 bg-stone-100 text-stone-700",
};

/**
 * Extension 03 (HackFusion 4.0): Multi-Department Task Coordination & Loop Guard Panel.
 * - Staff mode: full interactive board (Burst Pipe Demo Check, Start/Complete, Transfer w/ loop stop).
 * - Citizen mode: clean read-only progress view (renders nothing if no linked tasks exist).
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

  if (!data) return null;
  if (mode === "citizen" && data.total_tasks === 0) return null;

  return (
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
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

        {mode === "staff" && data.total_tasks === 0 && (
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
            Create Burst Pipe Demo Tasks (Water + Electricity ‖ Road waits)
          </ActionButton>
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
              style={{ borderColor: t.loop_detected ? "#dc2626" : "var(--jm-border-subtle)" }}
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
                    {t.status}
                  </span>
                </div>
                <span className="font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                  Owner: {t.owner_department_code} {t.owner_department_name}
                  {t.due_at ? ` · Due ${t.due_at.slice(0, 10)}` : ""}
                </span>
              </div>

              {t.waiting_on.length > 0 && (
                <p className="font-semibold text-amber-800">
                  ⏸ Waiting for prerequisite task(s): {t.waiting_on.join(", ")}
                </p>
              )}

              {t.loop_detected && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 font-semibold text-red-900">
                  Hand-off loop stopped! Responsible Senior Officer:{" "}
                  {t.senior_owner_name ?? t.senior_department_code ?? "Coordination Cell (D020)"}
                </p>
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
