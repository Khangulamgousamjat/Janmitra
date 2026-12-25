"use client";

import { useEffect, useRef, useState } from "react";
import { MailCheck, RefreshCw } from "lucide-react";
import { ActionButton } from "@/components/ui/ActionButton";

interface OtpCodeInputProps {
  maskedEmail: string;
  initialCooldown?: number;
  submitLabel: string;
  error?: string | null;
  onSubmit: (otp: string) => Promise<void>;
  onResend: () => Promise<number>;
}

/**
 * Shared 6-digit single-use Email OTP input (inputMode=numeric, autocomplete=one-time-code).
 * Displays tabular-nums resend cooldown timer (45s-60s).
 */
export function OtpCodeInput({
  maskedEmail,
  initialCooldown = 60,
  submitLabel,
  error,
  onSubmit,
  onResend,
}: OtpCodeInputProps) {
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setResendError(null);
    setResendNotice(null);
    try {
      const next = await onResend();
      setCooldown(next);
      setResendNotice("A new 6-digit verification code has been sent.");
    } catch (err) {
      setResendError(
        err instanceof Error ? err.message : "Could not resend OTP right now. Please retry.",
      );
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async () => {
    if (otp.length !== 6 || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(otp);
    } catch {
      // Parent displays user-safe error message.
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
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="000000"
          className="tabular-nums min-h-12 w-full rounded-xl border px-4 text-center text-2xl font-bold tracking-[0.45em]"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: error ? "var(--jm-status-danger)" : "var(--jm-border-strong)",
            color: "var(--jm-text-primary)",
          }}
        />
        {error && (
          <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {error}
          </p>
        )}
      </div>

      <ActionButton
        type="submit"
        disabled={otp.length !== 6}
        isLoading={submitting}
        className="w-full"
      >
        {submitLabel}
      </ActionButton>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          style={{ color: "var(--jm-primary)" }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} aria-hidden="true" />
          <span className="tabular-nums">
            {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
          </span>
        </button>
        {resendNotice && (
          <p className="text-xs font-semibold" style={{ color: "var(--jm-status-ok)" }}>
            {resendNotice}
          </p>
        )}
        {resendError && (
          <p role="alert" className="text-center text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {resendError}
          </p>
        )}
      </div>
    </form>
  );
}
