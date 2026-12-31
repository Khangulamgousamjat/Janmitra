"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Mic,
  Pause,
  PhoneOff,
  Play,
  RotateCcw,
  Square,
  Volume2,
  X,
} from "lucide-react";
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
  onEndCall: () => void;
  onPauseToggle: () => void;
  onInterruptAndSpeak: () => void;
  onDoneSpeaking: () => void;
  onRestart: () => void;
  onConfirmSubmitClick: () => void;
  onJumpToStep: (step: InterviewStepId) => void;
  onFieldChange: (patch: Partial<InterviewFields>) => void;
}

/**
 * Slim, chat-native Live Call Strip + optional slide-over Details drawer.
 * Keeps the main chat feed wide open and the bottom composer 100% unclipped at all times.
 */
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
  onEndCall,
  onPauseToggle,
  onInterruptAndSpeak,
  onDoneSpeaking,
  onRestart,
  onConfirmSubmitClick,
  onJumpToStep,
  onFieldChange,
}: LiveVoiceStudioProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const v = VOICE_COPY[chatLang];
  const steps = getActiveSteps(isLoggedIn);
  const activeStepIdx = Math.max(0, steps.indexOf(currentStep));
  const dataSteps = steps.filter((s) => s !== "confirm");
  const completedCount = dataSteps.filter((s) => isStepCompleted(s, fields)).length;

  const isContactStep = currentStep === "guest_email" || currentStep === "guest_mobile";
  const statusText =
    callPhase === "speaking"
      ? v.speakingState
      : callPhase === "listening"
        ? v.listeningState
        : callPhase === "processing"
          ? v.processingState
          : callPhase === "submitting"
            ? v.submittingState
            : isContactStep && callPhase === "paused"
              ? v.typeContactState
              : callPhase === "paused"
                ? v.pausedState
                : callPhase === "done"
                  ? v.doneState
                  : v.liveTitle;

  const isListening = callPhase === "listening";
  const isSpeaking = callPhase === "speaking";
  const isBusy = callPhase === "processing" || callPhase === "submitting";

  if (!callActive && callPhase !== "done") {
    return null;
  }

  return (
    <>
      <div
        data-no-translate="true"
        className="shrink-0 border-b px-3 py-2.5 sm:px-5"
        style={{
          backgroundColor:
            callPhase === "done" ? "var(--jm-status-ok-bg)" : "var(--jm-bg-ginger-cream)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        {callPhase === "done" && submittedRef ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "var(--jm-status-ok)" }}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p
                  className="font-display truncate text-xs font-extrabold sm:text-sm"
                  style={{ color: "var(--jm-status-ok)" }}
                >
                  {v.submittedBanner}
                </p>
                <p
                  className="truncate text-[11px] font-semibold tabular-nums"
                  style={{ color: "var(--jm-text-secondary)" }}
                >
                  {submittedRef}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{v.newComplaintBtn}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
              {/* Compact Orb + Live Status + Step Counter */}
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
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
                    className="relative flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm"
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
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : isSpeaking ? (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p
                      className="font-display truncate text-xs font-extrabold sm:text-sm"
                      style={{ color: "var(--jm-text-primary)" }}
                    >
                      {statusText}
                    </p>
                    <span
                      className="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: "var(--jm-bg-almond)",
                        color: "var(--jm-primary)",
                      }}
                    >
                      {v.stepProgressLabel(
                        activeStepIdx + 1,
                        steps.length,
                        v.stepLabels[currentStep],
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Compact Single-Row Action Pills */}
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onInterruptAndSpeak}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "#0f7a53" }}
                  >
                    <Mic className="h-3 w-3" aria-hidden="true" />
                    <span className="hidden sm:inline">{v.interruptBtn}</span>
                  </button>
                )}
                {isListening && (
                  <button
                    type="button"
                    onClick={onDoneSpeaking}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: "#dc2626" }}
                  >
                    <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    <span>{v.doneSpeakingBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onPauseToggle}
                  disabled={isBusy}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border bg-white px-2.5 text-[11px] font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-50"
                  style={{
                    borderColor: "var(--jm-border-strong)",
                    color: "var(--jm-text-primary)",
                  }}
                >
                  {callPhase === "paused" ? (
                    <>
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      <span>{v.resumeBtn}</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden sm:inline">{v.pauseBtn}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsOpen(true)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border bg-white px-2.5 text-[11px] font-bold transition-colors hover:bg-[#f4e9dc]"
                  style={{
                    borderColor: "var(--jm-border-strong)",
                    color: "var(--jm-primary)",
                  }}
                  title={v.summaryHeading}
                >
                  <ClipboardList className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {v.detailsBtnLabel} ({completedCount}/{dataSteps.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  aria-label={v.restartBtn}
                  title={v.restartBtn}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border bg-white text-[var(--jm-text-secondary)] transition-colors hover:bg-[#f4e9dc]"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onEndCall}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: "var(--jm-status-danger-bg)",
                    borderColor: "var(--jm-status-danger)",
                    color: "var(--jm-status-danger)",
                  }}
                >
                  <PhoneOff className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">{v.endCallBtn}</span>
                </button>
              </div>
            </div>

            {!speechRecognitionSupported && (
              <p
                className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--jm-status-warn-bg)",
                  borderColor: "var(--jm-status-warn)",
                  color: "var(--jm-status-warn)",
                }}
              >
                {v.fallbackBanner}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Optional Slide-Over Call Details Drawer (opens ONLY on click, zero layout shift!) */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" data-no-translate="true">
          <button
            type="button"
            aria-label="Close call details drawer"
            className="flex-1 bg-black/40"
            onClick={() => setDetailsOpen(false)}
          />
          <div
            className="jm-shutter-scroll flex h-dvh w-full max-w-md flex-col overflow-y-auto border-l p-4 sm:p-5"
            style={{
              backgroundColor: "var(--jm-bg-cream)",
              borderColor: "var(--jm-border-subtle)",
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p
                  className="font-display text-sm font-extrabold"
                  style={{ color: "var(--jm-primary)" }}
                >
                  {v.summaryHeading}
                </p>
                <p className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                  {v.editableHint}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setDetailsOpen(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--jm-border-subtle)] bg-white hover:bg-[#f4e9dc]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Step Jump Pills */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {steps.map((step, idx) => {
                const done = isStepCompleted(step, fields);
                const isCurrent = step === currentStep;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => {
                      onJumpToStep(step);
                      setDetailsOpen(false);
                    }}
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

            <div
              className="space-y-3 rounded-2xl border bg-white p-4"
              style={{ borderColor: "var(--jm-border-subtle)" }}
            >
              {(fields.category_name || fields.urgency) && (
                <div className="flex flex-wrap gap-1.5">
                  {fields.category_name && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--jm-bg-almond)",
                        color: "var(--jm-primary)",
                      }}
                    >
                      {v.fieldLabels.category}: {fields.category_name}
                    </span>
                  )}
                  {fields.urgency && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--jm-status-warn-bg)",
                        color: "var(--jm-status-warn)",
                      }}
                    >
                      {v.fieldLabels.urgency}: {fields.urgency}
                    </span>
                  )}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.issue}
                </span>
                <input
                  type="text"
                  value={fields.issue}
                  onChange={(e) => onFieldChange({ issue: e.target.value })}
                  placeholder="—"
                  className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.location}
                </span>
                <input
                  type="text"
                  value={fields.address || fields.taluka_name}
                  onChange={(e) => onFieldChange({ address: e.target.value })}
                  placeholder="—"
                  className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.landmark}
                </span>
                <input
                  type="text"
                  value={
                    fields.landmark_skipped && !fields.landmark ? v.skippedLabel : fields.landmark
                  }
                  onChange={(e) =>
                    onFieldChange({ landmark: e.target.value, landmark_skipped: false })
                  }
                  placeholder="—"
                  className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.duration}
                </span>
                <input
                  type="text"
                  value={fields.duration}
                  onChange={(e) => onFieldChange({ duration: e.target.value })}
                  placeholder="—"
                  className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                  {v.fieldLabels.impact}
                </span>
                <input
                  type="text"
                  value={fields.impact_skipped && !fields.impact ? v.skippedLabel : fields.impact}
                  onChange={(e) =>
                    onFieldChange({ impact: e.target.value, impact_skipped: false })
                  }
                  placeholder="—"
                  className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                />
              </label>

              {!isLoggedIn && (
                <>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                      {v.fieldLabels.email}
                    </span>
                    <input
                      type="email"
                      value={fields.guest_email}
                      onChange={(e) => onFieldChange({ guest_email: e.target.value })}
                      placeholder="name@gmail.com"
                      className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                      style={{ borderColor: "var(--jm-border-subtle)" }}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                      {v.fieldLabels.mobile}
                    </span>
                    <input
                      type="tel"
                      value={fields.guest_mobile}
                      onChange={(e) => onFieldChange({ guest_mobile: e.target.value })}
                      placeholder="9876543210"
                      className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium tabular-nums"
                      style={{ borderColor: "var(--jm-border-subtle)" }}
                    />
                  </label>
                </>
              )}

              {currentStep === "confirm" && !submittedRef && (
                <button
                  type="button"
                  onClick={() => {
                    setDetailsOpen(false);
                    onConfirmSubmitClick();
                  }}
                  disabled={isBusy}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full px-5 text-xs font-extrabold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: "#0f7a53" }}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{v.confirmNowBtn}</span>
                </button>
              )}
            </div>

            {interimTranscript && (
              <p className="mt-3 text-[11px] font-semibold" style={{ color: "#dc2626" }}>
                {v.hearingLiveLabel} {interimTranscript}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
