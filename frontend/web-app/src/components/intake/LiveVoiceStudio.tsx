"use client";

import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Loader2,
  Mic,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { ReceiptDownloadButtons } from "@/components/ui/ReceiptDownloadButtons";
import {
  VOICE_COPY,
  getActiveSteps,
  isStepCompleted,
  type CallPhase,
  type InterviewFields,
  type InterviewStepId,
  type VoiceLang,
} from "@/components/intake/voiceInterview";

interface LiveVoiceStudioProps {
  chatLang: VoiceLang;
  isLoggedIn: boolean;
  callActive: boolean;
  callPhase: CallPhase;
  currentStep: InterviewStepId;
  interimTranscript: string;
  speechRecognitionSupported: boolean;
  fields: InterviewFields;
  submittedRef: string | null;
  submittedDept: string;
  submittedSla: string | null;
  onStartCall: () => void;
  onEndCall: () => void;
  onPauseToggle: () => void;
  onInterruptAndSpeak: () => void;
  onDoneSpeaking: () => void;
  onRestart: () => void;
  onConfirmSubmitClick: () => void;
  onJumpToStep: (step: InterviewStepId) => void;
  onFieldChange: (patch: Partial<InterviewFields>) => void;
}

export function LiveVoiceStudio({
  chatLang,
  isLoggedIn,
  callActive,
  callPhase,
  currentStep,
  interimTranscript,
  speechRecognitionSupported,
  fields,
  submittedRef,
  submittedDept,
  submittedSla,
  onStartCall,
  onEndCall,
  onPauseToggle,
  onInterruptAndSpeak,
  onDoneSpeaking,
  onRestart,
  onConfirmSubmitClick,
  onJumpToStep,
  onFieldChange,
}: LiveVoiceStudioProps) {
  const v = VOICE_COPY[chatLang];
  const steps = getActiveSteps(isLoggedIn);
  const activeStepIdx = steps.indexOf(currentStep);

  const statusText =
    callPhase === "speaking"
      ? v.speakingState
      : callPhase === "listening"
        ? v.listeningState
        : callPhase === "processing"
          ? v.processingState
          : callPhase === "submitting"
            ? v.submittingState
            : callPhase === "paused"
              ? v.pausedState
              : callPhase === "done"
                ? v.doneState
                : v.liveTitle;

  const isListening = callPhase === "listening";
  const isSpeaking = callPhase === "speaking";
  const isBusy = callPhase === "processing" || callPhase === "submitting";

  // Idle Hero Call-to-Action Strip
  if (!callActive && callPhase !== "done") {
    return (
      <div
        data-no-translate="true"
        className="border-b px-4 py-4 sm:px-6"
        style={{
          background:
            "linear-gradient(135deg, rgba(16,86,98,0.08) 0%, rgba(255,248,238,0.95) 100%)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold sm:text-base" style={{ color: "var(--jm-text-primary)" }}>
                {v.liveTitle}
              </p>
              <p className="mt-0.5 max-w-xl text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
                {v.liveIdleSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartCall}
            className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full px-6 text-sm font-extrabold text-white shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98]"
            style={{ backgroundColor: "#0f7a53" }}
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>{v.startCallBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-no-translate="true"
      className="space-y-4 border-b px-4 py-4 sm:px-6 sm:py-5"
      style={{
        backgroundColor: callPhase === "done" ? "var(--jm-status-ok-bg)" : "var(--jm-bg-ginger-cream)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      {/* Top Voice Orb + Controls */}
      {callPhase === "done" && submittedRef ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: "var(--jm-status-ok)" }}
            >
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-display text-base font-extrabold" style={{ color: "var(--jm-status-ok)" }}>
                {v.submittedBanner}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <CopyableIdPill value={submittedRef} />
                {submittedDept && (
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold" style={{ color: "var(--jm-text-primary)" }}>
                    {submittedDept}
                  </span>
                )}
                {submittedSla && (
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold tabular-nums" style={{ color: "var(--jm-text-secondary)" }}>
                    SLA: {new Date(submittedSla).toLocaleDateString()}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <Link
                  href={`/track?id=${encodeURIComponent(submittedRef)}`}
                  className="inline-block text-xs font-bold underline"
                  style={{ color: "var(--jm-primary)" }}
                >
                  {v.viewTimelineBtn}
                </Link>
                {isLoggedIn && (
                  <Link
                    href={`/citizen/grievances/${encodeURIComponent(submittedRef)}`}
                    className="inline-block text-xs font-bold underline"
                    style={{ color: "var(--jm-status-ok)" }}
                  >
                    Open in My Grievances →
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <ReceiptDownloadButtons
                  size="sm"
                  data={{
                    filenameBase: submittedRef,
                    heading: "JanMitra AI — Voice Grievance Receipt",
                    subheading: "Submitted via Live Talking AI Assistant",
                    referenceId: submittedRef,
                    status: "SUBMITTED",
                    rows: [
                      { label: "Grievance ID", value: submittedRef },
                      { label: "Department", value: submittedDept || "Assigned Office" },
                      { label: "Mode", value: isLoggedIn ? "Registered Citizen (Linked)" : "Guest Filing" },
                      ...(submittedSla
                        ? [{ label: "SLA Target", value: new Date(submittedSla).toLocaleDateString() }]
                        : []),
                    ],
                    note: "Keep this receipt to track status anytime at /track (zero login needed).",
                  }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-5 text-xs font-bold text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{v.newComplaintBtn}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              {/* Animated Orb */}
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                {(isListening || isSpeaking) && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 animate-ping rounded-full opacity-35"
                    style={{
                      backgroundColor: isListening ? "#dc2626" : "var(--jm-primary)",
                    }}
                  />
                )}
                <span
                  className="relative flex h-12 w-12 items-center justify-center rounded-full text-white shadow-md"
                  style={{
                    backgroundColor: isListening
                      ? "#dc2626"
                      : isSpeaking
                        ? "var(--jm-primary)"
                        : callPhase === "paused"
                          ? "#6b7280"
                          : "#0f7a53",
                  }}
                >
                  {isBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : isSpeaking ? (
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
              </div>

              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold sm:text-base" style={{ color: "var(--jm-text-primary)" }}>
                  {statusText}
                </p>
                <p className="text-xs font-medium" style={{ color: "var(--jm-text-secondary)" }}>
                  {isListening ? v.waitingVoiceHint : v.commandHint}
                </p>
              </div>
            </div>

            {/* Live Action Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={onInterruptAndSpeak}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-white"
                  style={{ backgroundColor: "#0f7a53" }}
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{v.interruptBtn}</span>
                </button>
              )}
              {isListening && (
                <button
                  type="button"
                  onClick={onDoneSpeaking}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-white"
                  style={{ backgroundColor: "#dc2626" }}
                >
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>{v.doneSpeakingBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onPauseToggle}
                disabled={isBusy}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border bg-white px-3 text-xs font-bold disabled:opacity-50"
                style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-primary)" }}
              >
                {callPhase === "paused" ? (
                  <>
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>{v.resumeBtn}</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" aria-hidden="true" />
                    <span>{v.pauseBtn}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border bg-white px-3 text-xs font-bold"
                style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-secondary)" }}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">{v.restartBtn}</span>
              </button>
              <button
                type="button"
                onClick={onEndCall}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold"
                style={{
                  backgroundColor: "var(--jm-status-danger-bg)",
                  borderColor: "var(--jm-status-danger)",
                  color: "var(--jm-status-danger)",
                }}
              >
                <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{v.endCallBtn}</span>
              </button>
            </div>
          </div>

          {!speechRecognitionSupported && (
            <p
              className="rounded-xl border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: "var(--jm-status-warn-bg)",
                borderColor: "var(--jm-status-warn)",
                color: "var(--jm-status-warn)",
              }}
            >
              {v.fallbackBanner}
            </p>
          )}

          {/* Live Rolling Mouth Transcript */}
          {(isListening || interimTranscript) && (
            <div
              className="rounded-2xl border-2 bg-white px-4 py-2.5 text-sm"
              style={{ borderColor: "#dc2626" }}
            >
              <span className="mr-2 text-[11px] font-extrabold uppercase tracking-wider text-red-600">
                {v.hearingLiveLabel}
              </span>
              <span className="font-semibold" style={{ color: "var(--jm-text-primary)" }}>
                {interimTranscript || "…"}
              </span>
            </div>
          )}

          {/* Step-by-Step Progress Rail */}
          <div className="flex flex-wrap gap-1.5">
            {steps.map((step, idx) => {
              const done = isStepCompleted(step, fields);
              const isCurrent = step === currentStep;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => onJumpToStep(step)}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors"
                  style={{
                    backgroundColor: isCurrent
                      ? "var(--jm-primary)"
                      : done
                        ? "var(--jm-status-ok-bg)"
                        : "#fff",
                    borderColor: isCurrent
                      ? "var(--jm-primary)"
                      : done
                        ? "var(--jm-status-ok)"
                        : "var(--jm-border-subtle)",
                    color: isCurrent
                      ? "#fff"
                      : done
                        ? "var(--jm-status-ok)"
                        : "var(--jm-text-muted)",
                  }}
                >
                  {done && !isCurrent ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <span>{idx + 1}.</span>
                  )}
                  <span>{v.stepLabels[step]}</span>
                </button>
              );
            })}
          </div>

          {/* Live Auto-Filled Editable Grievance Details */}
          <div
            className="space-y-2.5 rounded-2xl border bg-white p-3.5 sm:p-4"
            style={{ borderColor: "var(--jm-border-subtle)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                {v.summaryHeading}
              </p>
              <p className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                {v.editableHint}
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block space-y-0.5 sm:col-span-2">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.issue}
                </span>
                <input
                  type="text"
                  value={fields.issue}
                  onChange={(e) => onFieldChange({ issue: e.target.value })}
                  placeholder="—"
                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              {(fields.category_name || fields.urgency) && (
                <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                  {fields.category_name && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                    >
                      {v.fieldLabels.category}: {fields.category_name}
                    </span>
                  )}
                  {fields.urgency && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: "var(--jm-status-warn-bg)", color: "var(--jm-status-warn)" }}
                    >
                      {v.fieldLabels.urgency}: {fields.urgency}
                    </span>
                  )}
                </div>
              )}

              <label className="block space-y-0.5">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.location}
                </span>
                <input
                  type="text"
                  value={fields.address || fields.taluka_name}
                  onChange={(e) => onFieldChange({ address: e.target.value })}
                  placeholder="—"
                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-0.5">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.landmark}
                </span>
                <input
                  type="text"
                  value={fields.landmark_skipped && !fields.landmark ? v.skippedLabel : fields.landmark}
                  onChange={(e) =>
                    onFieldChange({ landmark: e.target.value, landmark_skipped: false })
                  }
                  placeholder="—"
                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-0.5">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.duration}
                </span>
                <input
                  type="text"
                  value={fields.duration}
                  onChange={(e) => onFieldChange({ duration: e.target.value })}
                  placeholder="—"
                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-0.5">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.impact}
                </span>
                <input
                  type="text"
                  value={fields.impact_skipped && !fields.impact ? v.skippedLabel : fields.impact}
                  onChange={(e) => onFieldChange({ impact: e.target.value, impact_skipped: false })}
                  placeholder="—"
                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              {!isLoggedIn && (
                <>
                  <label className="block space-y-0.5">
                    <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                      {v.fieldLabels.email}
                    </span>
                    <input
                      type="email"
                      value={fields.guest_email}
                      onChange={(e) => onFieldChange({ guest_email: e.target.value })}
                      placeholder="name@gmail.com"
                      className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                      style={{ borderColor: "var(--jm-border-subtle)" }}
                    />
                  </label>

                  <label className="block space-y-0.5">
                    <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                      {v.fieldLabels.mobile}
                    </span>
                    <input
                      type="tel"
                      value={fields.guest_mobile}
                      onChange={(e) => onFieldChange({ guest_mobile: e.target.value })}
                      placeholder="9876543210"
                      className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium tabular-nums"
                      style={{ borderColor: "var(--jm-border-subtle)" }}
                    />
                  </label>
                </>
              )}
            </div>

            {currentStep === "confirm" && activeStepIdx >= 0 && (
              <button
                type="button"
                onClick={onConfirmSubmitClick}
                disabled={isBusy}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full px-5 text-xs font-extrabold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: "#0f7a53" }}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{v.confirmNowBtn}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
