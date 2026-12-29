"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, MailCheck, RefreshCw } from "lucide-react";
import { ActionButton } from "@/components/ui/ActionButton";
import { ApiClientError } from "@/lib/apiClient";

function formatMmSs(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function readLockoutSeconds(err: unknown): number {
  if (!(err instanceof ApiClientError) || err.statusCode !== 423) return 0;
  if (err.data && typeof err.data === "object" && "retry_after_seconds" in err.data) {
    const val = Number((err.data as { retry_after_seconds?: unknown }).retry_after_seconds);
    if (Number.isFinite(val) && val > 0) return Math.ceil(val);
  }
  const match = err.message.match(/(\d+)\s*seconds/i);
  return match ? Number(match[1]) : 120;
}

interface OtpCodeInputProps {
  maskedEmail: string;
  initialCooldown?: number;
  lockoutSeconds?: number;
  submitLabel: string;
  error?: string | null;
  onSubmit: (otp: string) => Promise<void>;
  onResend: () => Promise<number>;
}

/**
 * Shared 6-digit single-use Email OTP input (inputMode=numeric, autocomplete=one-time-code).
 * Displays tabular-nums resend cooldown timer (45s-60s) AND a live 120s lockout countdown
 * when the backend returns HTTP 423 after too many failed attempts.
 */
export function OtpCodeInput({
  maskedEmail,
  initialCooldown = 60,
  lockoutSeconds = 0,
  submitLabel,
  error,
  onSubmit,
  onResend,
}: OtpCodeInputProps) {
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [localLockout, setLocalLockout] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const effectiveLockout = Math.max(lockoutSeconds, localLockout);
  const isLocked = effectiveLockout > 0;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (localLockout <= 0) return;
    const timer = window.setInterval(() => {
      setLocalLockout((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [localLockout]);

  const handleResend = async () => {
    if (cooldown > 0 || resending || isLocked) return;
    setResending(true);
    setResendError(null);
    setResendNotice(null);
    try {
      const next = await onResend();
      setCooldown(next);
      setResendNotice("A new 6-digit verification code has been sent.");
    } catch (err) {
      const secs = readLockoutSeconds(err);
      if (secs > 0) {
        setLocalLockout(secs);
        return;
      }
      setResendError(
        err instanceof Error ? err.message : "Could not resend OTP right now. Please retry.",
      );
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async () => {
    if (otp.length !== 6 || submittingRef.current || isLocked) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(otp);
    } catch (err) {
      const secs = readLockoutSeconds(err);
      if (secs > 0) {
        setLocalLockout(secs);
      }
      // Parent displays user-safe error message when not locked.
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
      className="space-y-4"
    >
      <div
        className="flex items-start gap-2.5 rounded-xl border p-3 text-sm"
        style={{
          backgroundColor: "var(--jm-bg-ginger-cream)",
          borderColor: "var(--jm-border-subtle)",
          color: "var(--jm-text-secondary)",
        }}
      >
        <MailCheck className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
        <p>
          Enter the 6-digit verification code sent to{" "}
          <strong className="font-semibold" style={{ color: "var(--jm-text-primary)" }}>
            {maskedEmail}
          </strong>
          .
        </p>
      </div>

      {isLocked && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-bold"
          style={{
            backgroundColor: "var(--jm-status-danger-bg)",
            borderColor: "var(--jm-status-danger-border)",
            color: "var(--jm-status-danger)",
          }}
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            Account temporarily locked — retry in {formatMmSs(effectiveLockout)}
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="otp-code-input" className="block text-sm font-semibold">
          6-Digit Email OTP
        </label>
        <input
          id="otp-code-input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          disabled={isLocked}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="000000"
          className="tabular-nums min-h-12 w-full rounded-xl border px-4 text-center text-2xl font-bold tracking-[0.45em] disabled:cursor-not-allowed disabled:opacity-60"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: error || isLocked ? "var(--jm-status-danger)" : "var(--jm-border-strong)",
            color: "var(--jm-text-primary)",
          }}
        />
        {error && !isLocked && (
          <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {error}
          </p>
        )}
      </div>

      <ActionButton
        type="submit"
        disabled={otp.length !== 6 || isLocked}
        isLoading={submitting}
        className="w-full"
      >
        {isLocked ? `Locked (${formatMmSs(effectiveLockout)})` : submitLabel}
      </ActionButton>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={cooldown > 0 || resending || isLocked}
          className="inline-flex items-center gap-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          style={{ color: "var(--jm-primary)" }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} aria-hidden="true" />
          <span className="tabular-nums">
            {isLocked
              ? `Locked — wait ${formatMmSs(effectiveLockout)}`
              : cooldown > 0
                ? `Resend OTP in ${cooldown}s`
                : "Resend OTP"}
          </span>
        </button>
        {resendNotice && !isLocked && (
          <p className="text-xs font-semibold" style={{ color: "var(--jm-status-ok)" }}>
            {resendNotice}
          </p>
        )}
        {resendError && !isLocked && (
          <p role="alert" className="text-center text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {resendError}
          </p>
        )}
      </div>
    </form>
  );
}
