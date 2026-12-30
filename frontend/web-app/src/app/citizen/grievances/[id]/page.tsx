"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Clock, Star } from "lucide-react";
import { ReceiptDownloadButtons } from "@/components/ui/ReceiptDownloadButtons";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { DynamicFollowUpCard } from "@/components/policy/DynamicFollowUpCard";
import { TaskCoordinationPanel } from "@/components/workflow/TaskCoordinationPanel";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { Conflict409Banner } from "@/components/ui/Conflict409Banner";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { ApiClientError } from "@/lib/apiClient";
import {
  confirmResolution,
  editMyGrievance,
  fetchMyGrievanceDetail,
  replyClarification,
  submitDemoDispute,
  submitFeedback,
  withdrawMyGrievance,
  type CitizenGrievanceDetail,
} from "@/lib/citizenApi";
import { webEnv } from "@/lib/env";
import { formatEventLabel, formatStatusLabel } from "@/lib/formatLabels";

function formatCountdown(targetIso: string | null): string {
  if (!targetIso) return "00:00";
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000));
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** CIT-13 Citizen Grievance Detail — timeline, 30-min edit/withdraw countdown, clarifications & feedback. */
export default function CitizenGrievanceDetailPage() {
  const params = useParams<{ id: string }>();
  const publicRef = decodeURIComponent(params?.id ?? "");
  const { locale, showToast } = useAppUi();

  const [detail, setDetail] = useState<CitizenGrievanceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState("00:00");

  // Edit / Withdraw modals
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editConflict, setEditConflict] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");

  // Clarification reply
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});

  // Feedback
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  // Demo dispute
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyGrievanceDetail(publicRef);
      const data = res.data ?? null;
      setDetail(data);
      if (data) {
        setEditTitle(data.title);
        setEditDesc(data.description);
        setCountdown(formatCountdown(data.edit_window_expires_at));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load grievance.");
    } finally {
      setLoading(false);
    }
  }, [publicRef]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!detail?.can_edit_or_withdraw || !detail.edit_window_expires_at) return;
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(detail.edit_window_expires_at));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [detail]);

  if (loading) {
    return (
      <CitizenWorkspaceShell
        title="Loading grievance…"
        subtitle={publicRef}
      >
        <SkeletonCard />
      </CitizenWorkspaceShell>
    );
  }

  if (error || !detail) {
    return (
      <CitizenWorkspaceShell
        title="Unable to load grievance"
        subtitle={publicRef}
      >
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
          {error ?? "Grievance not found."}
        </p>
      </CitizenWorkspaceShell>
    );
  }

  const windowActive = detail.can_edit_or_withdraw && countdown !== "00:00";

  return (
    <CitizenWorkspaceShell
      title={detail.title}
      subtitle={`${detail.department_name} · ${detail.category_name}`}
    >
      <section
        className="space-y-4 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CopyableIdPill value={detail.public_reference} />
          <span
            className="rounded-full px-3 py-1 text-xs font-bold"
            style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
          >
            {formatStatusLabel(detail.status)}
          </span>
        </div>

        <p className="whitespace-pre-wrap text-sm leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
          {detail.description}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2 print:hidden">
          {windowActive && (
            <>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                style={{ backgroundColor: "var(--jm-status-warn-bg)", color: "var(--jm-status-warn)" }}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">Edit window: {countdown}</span>
              </span>
              <ActionButton variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                Edit Grievance
              </ActionButton>
              <ActionButton variant="danger" size="sm" onClick={() => setWithdrawOpen(true)}>
                Withdraw
              </ActionButton>
            </>
          )}
          <ReceiptDownloadButtons
            size="sm"
            data={{
              filenameBase: `JanMitra-Report-${detail.public_reference}`,
              heading: "Grievance Case Report",
              subheading: "JanMitra AI · Citizen Copy",
              referenceId: detail.public_reference,
              status: detail.status,
              rows: [
                { label: "Title", value: detail.title },
                { label: "Department", value: detail.department_name },
                { label: "Category", value: detail.category_name },
                {
                  label: "Description",
                  value: (detail.description ?? "").slice(0, 360),
                },
                {
                  label: "Target SLA Date",
                  value: detail.resolution_due_at
                    ? new Date(detail.resolution_due_at).toLocaleDateString()
                    : "Pending",
                },
                {
                  label: "Evidence Files",
                  value: `${detail.evidence.length} file(s) attached`,
                },
              ],
            }}
          />
          {detail.can_confirm_or_dispute && (
            <ActionButton
              size="sm"
              onAction={async () => {
                try {
                  await confirmResolution(detail.public_reference);
                  showToast("success", "Resolution confirmed — case closed.");
                  await load();
                } catch (err) {
                  showToast(
                    "error",
                    err instanceof Error ? err.message : "Could not confirm resolution.",
                  );
                  throw err;
                }
              }}
            >
              Confirm Resolution (Close)
            </ActionButton>
          )}
          {detail.app_profile === "hackfusion_demo" &&
            (detail.status === "RESOLVED" ||
              detail.status === "RESOLVED_PENDING_CITIZEN_CONFIRMATION" ||
              detail.status === "CLOSED") && (
              <ActionButton variant="secondary" size="sm" onClick={() => setDisputeOpen(true)}>
                Dispute &amp; Auto-Reopen
              </ActionButton>
            )}
        </div>
      </section>

      {/* Citizen Attached Voice Notes */}
      {detail.evidence.some((e) => e.file_kind === "AUDIO") && (
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-base font-bold">
            Attached Voice Note ({detail.evidence.filter((e) => e.file_kind === "AUDIO").length})
          </h2>
          <div className="space-y-2">
            {detail.evidence
              .filter((e) => e.file_kind === "AUDIO")
              .map((aud) => (
                <div
                  key={aud.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border p-3"
                  style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
                >
                  <span className="text-xs font-semibold">{aud.original_filename}</span>
                  <audio
                    controls
                    preload="metadata"
                    src={`${webEnv.apiBaseUrl}${aud.download_url ?? ""}`}
                    className="h-9 min-w-[220px] flex-1"
                    aria-label={`Voice note ${aud.original_filename}`}
                  />
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Side-by-Side Before / After Photo Verification */}
      {detail.before_after_evidence &&
        (detail.before_after_evidence.before.length > 0 ||
          detail.before_after_evidence.after.length > 0) && (
          <section
            className="space-y-3 rounded-2xl border p-6"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
          >
            <h2 className="font-display text-lg font-bold">
              Before / After Resolution Verification
            </h2>
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              Officer-uploaded photos (not auto-verified by AI). Please inspect visually before tapping Confirm Resolution or Dispute &amp; Auto-Reopen.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border p-3" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>
                  Before ({detail.before_after_evidence.before.length})
                </p>
                {detail.before_after_evidence.before.map((img) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={img.id}
                    src={`${webEnv.apiBaseUrl}${img.download_url ?? ""}`}
                    alt={`Before: ${img.original_filename}`}
                    className="h-44 w-full rounded-lg border object-cover"
                    style={{ borderColor: "var(--jm-border-subtle)" }}
                  />
                ))}
              </div>
              <div className="space-y-2 rounded-xl border p-3" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-status-ok)" }}>
                  After ({detail.before_after_evidence.after.length})
                </p>
                {detail.before_after_evidence.after.map((img) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={img.id}
                    src={`${webEnv.apiBaseUrl}${img.download_url ?? ""}`}
                    alt={`After: ${img.original_filename}`}
                    className="h-44 w-full rounded-lg border object-cover"
                    style={{ borderColor: "var(--jm-border-subtle)" }}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

      {/* Automated Notifications & Work Orders */}
      {((detail.notifications && detail.notifications.length > 0) ||
        (detail.work_orders && detail.work_orders.length > 0)) && (
        <section
          className="space-y-2.5 rounded-2xl border p-5 text-xs"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-base font-bold">Notifications &amp; Action Updates</h2>
          {detail.notifications && detail.notifications.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {detail.notifications.slice(0, 8).map((n, idx) => (
                <span
                  key={`${n.event_type}-${n.channel}-${idx}`}
                  className="rounded-full border px-2.5 py-0.5 font-semibold"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                >
                  {formatEventLabel(n.channel)}: {formatEventLabel(n.event_type)} ({formatStatusLabel(n.status)})
                </span>
              ))}
            </div>
          )}
          {detail.work_orders && detail.work_orders.length > 0 && (
            <ul className="space-y-1 font-mono text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
              {detail.work_orders.slice(0, 4).map((w) => (
                <li key={w.external_reference}>
                  {w.external_reference} · {formatStatusLabel(w.status)} ({w.mock_mode ? "Mock" : "Live"})
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Evidence metadata */}
      {detail.evidence.length > 0 && (
        <section
          className="rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-lg font-bold">Attached Evidence ({detail.evidence.length})</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {detail.evidence.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-2">
                <span>{ev.original_filename}</span>
                <span className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                  {ev.file_kind} · {ev.scan_status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Extension 01: Live Policy Update & ONLY missing/invalid follow-up fields */}
      <DynamicFollowUpCard publicRef={detail.public_reference} onUpdated={() => void load()} />

      {/* Extension 03: Read-only Multi-Department Task Progress (zero internal notes) */}
      <TaskCoordinationPanel publicRef={detail.public_reference} mode="citizen" />

      {/* Officer-initiated Clarifications */}
      {detail.clarifications.length > 0 && (
        <section
          className="space-y-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
        >
          <h2 className="font-display text-lg font-bold">Clarification Requests</h2>
          {detail.clarifications.map((c) => (
            <div key={c.id} className="space-y-2 rounded-xl border p-4" style={{ borderColor: "var(--jm-border-subtle)" }}>
              <p className="text-sm font-bold">{c.question}</p>
              {c.responses.map((r) => (
                <p key={r.id} className="rounded-lg bg-[#f4e9dc] px-3 py-2 text-xs">
                  {r.response_text}
                </p>
              ))}
              {c.status !== "ANSWERED" && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyTexts[c.id] ?? ""}
                    onChange={(e) => setReplyTexts((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Write your reply…"
                    className="min-h-10 flex-1 rounded-xl border px-3 text-sm"
                    style={{ borderColor: "var(--jm-border-strong)" }}
                  />
                  <ActionButton
                    size="sm"
                    onAction={async () => {
                      try {
                        await replyClarification(c.id, {
                          response_text: replyTexts[c.id] ?? "",
                          language: locale,
                        });
                        showToast("success", "Clarification response sent.");
                        await load();
                      } catch (err) {
                        showToast(
                          "error",
                          err instanceof Error ? err.message : "Could not send reply.",
                        );
                        throw err;
                      }
                    }}
                  >
                    Reply
                  </ActionButton>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Feedback on RESOLVED/CLOSED */}
      {(detail.status === "RESOLVED" || detail.status === "CLOSED") && (
        <section
          className="space-y-3 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-lg font-bold">Citizen Feedback</h2>
          {detail.feedback ? (
            <p className="text-sm">
              Rated <strong>{detail.feedback.rating}/5</strong>
              {detail.feedback.comment ? ` — ${detail.feedback.comment}` : ""}
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Rate ${n} stars`}
                    onClick={() => setRating(n)}
                    className="p-1"
                  >
                    <Star
                      className="h-6 w-6"
                      style={{ color: n <= rating ? "#b97914" : "#c9b199" }}
                      fill={n <= rating ? "#b97914" : "none"}
                    />
                  </button>
                ))}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share optional feedback…"
                className="min-h-20 w-full rounded-xl border p-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
              <ActionButton
                size="sm"
                onAction={async () => {
                  try {
                    await submitFeedback(detail.public_reference, { rating, comment });
                    showToast("success", "Thank you for your feedback.");
                    await load();
                  } catch (err) {
                    showToast(
                      "error",
                      err instanceof Error ? err.message : "Could not submit feedback.",
                    );
                    throw err;
                  }
                }}
              >
                Submit Feedback
              </ActionButton>
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      <ModalPortal
        open={editOpen}
        title="Edit Grievance (Within 30-Min Window)"
        onClose={() => {
          setEditConflict(false);
          setEditOpen(false);
        }}
      >
        <div className="space-y-3">
          {editConflict && (
            <Conflict409Banner
              unsavedDraftCopy={`${editTitle}\n\n${editDesc}`}
              onReloadLatest={() => {
                setEditConflict(false);
                void load();
              }}
            />
          )}
          <input
            type="text"
            aria-label="Updated title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="min-h-11 w-full rounded-xl border px-3 text-sm"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <textarea
            aria-label="Updated description"
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            className="min-h-28 w-full rounded-xl border p-3 text-sm"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <div className="flex justify-end gap-2">
            <ActionButton
              variant="outline"
              onClick={() => {
                setEditConflict(false);
                setEditOpen(false);
              }}
            >
              Cancel
            </ActionButton>
            <ActionButton
              onAction={async () => {
                try {
                  await editMyGrievance(detail.public_reference, {
                    title: editTitle,
                    description: editDesc,
                    expected_version: detail.version,
                  });
                  setEditConflict(false);
                  showToast("success", "Grievance updated.");
                  setEditOpen(false);
                  await load();
                } catch (err) {
                  if (err instanceof ApiClientError && err.statusCode === 409) {
                    setEditConflict(true);
                  } else {
                    showToast(
                      "error",
                      err instanceof Error ? err.message : "Could not save edits.",
                    );
                  }
                  throw err;
                }
              }}
            >
              Save Changes
            </ActionButton>
          </div>
        </div>
      </ModalPortal>

      <ModalPortal open={withdrawOpen} title="Withdraw Grievance?" onClose={() => setWithdrawOpen(false)}>
        <div className="space-y-3">
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            This marks your complaint CLOSED while preserving the audit record.
          </p>
          <textarea
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
            placeholder="Optional reason for withdrawal"
            className="min-h-20 w-full rounded-xl border p-3 text-sm outline-none focus:ring-2"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <div className="flex justify-end gap-2">
            <ActionButton variant="outline" onClick={() => setWithdrawOpen(false)}>Cancel</ActionButton>
            <ActionButton
              variant="danger"
              onAction={async () => {
                try {
                  await withdrawMyGrievance(detail.public_reference, withdrawReason);
                  showToast("success", "Grievance withdrawn.");
                  setWithdrawOpen(false);
                  await load();
                } catch (err) {
                  showToast(
                    "error",
                    err instanceof Error ? err.message : "Could not withdraw grievance.",
                  );
                  throw err;
                }
              }}
            >
              Confirm Withdrawal
            </ActionButton>
          </div>
        </div>
      </ModalPortal>

      <ModalPortal open={disputeOpen} title="Dispute & Auto-Reopen Grievance" onClose={() => setDisputeOpen(false)}>
        <div className="space-y-3">
          <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Submitting a dispute automatically reopens your grievance, notifies the district officer, raises an escalation alert, and dispatches a webhook update.
          </p>
          <textarea
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="Explain why you are disputing this outcome…"
            className="min-h-24 w-full rounded-xl border p-3 text-sm"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <div className="flex justify-end gap-2">
            <ActionButton variant="outline" onClick={() => setDisputeOpen(false)}>Cancel</ActionButton>
            <ActionButton
              onAction={async () => {
                try {
                  await submitDemoDispute(detail.public_reference, disputeReason);
                  showToast("success", "Dispute filed — grievance automatically reopened!");
                  setDisputeOpen(false);
                  setDisputeReason("");
                  await load();
                } catch (err) {
                  showToast(
                    "error",
                    err instanceof Error ? err.message : "Could not submit dispute.",
                  );
                  throw err;
                }
              }}
            >
              Submit Dispute &amp; Reopen
            </ActionButton>
          </div>
        </div>
      </ModalPortal>
    </CitizenWorkspaceShell>
  );
}
