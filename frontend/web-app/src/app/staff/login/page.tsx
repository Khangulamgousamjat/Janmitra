"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { isValidEmail } from "@janmitra/shared";
import { ArrowLeft, Clock, Lock } from "lucide-react";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { FooterBar } from "@/components/layout/FooterBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ApiClientError } from "@/lib/apiClient";
import {
  forgotPassword,
  loginWithPassword,
  resendOtp,
  resetPassword,
  verifyOtp,
} from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { STAFF_LOGIN_COPY } from "@/lib/i18nCopy";
import {
  isStaffRole,
  resolvePostStaffLoginTarget,
  sanitizeNextPath,
} from "@/lib/safeRedirect";

function formatMmSs(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * STF-01 Unified Staff & Admin Login (Door 2):
 * - Shared by district_municipal_admin, state_admin & developer_main_admin
 * - ZERO public signup link, ZERO role-selector dropdown, ZERO hardcoded demo passwords (SEC-16)
 * - Mandatory single-use Email OTP MFA on EVERY login
 * - Live tabular-nums mm:ss lockout countdown when server returns 423
 */
function StaffLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, showToast, clearLogoutEvent } = useAppUi();
  const c = STAFF_LOGIN_COPY[locale];
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const isIdleLogout = searchParams.get("reason") === "idle";
  const sessionUser = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );

  // If a staff/admin user is already signed in (e.g. opened /staff/login directly),
  // take them straight to their authorized dashboard instead of showing a blank login form.
  useEffect(() => {
    if (isIdleLogout) return;
    if (sessionUser && isStaffRole(sessionUser.role)) {
      clearLogoutEvent();
      const target = resolvePostStaffLoginTarget(
        sessionUser.role,
        sessionUser.workspace_path,
        nextPath,
      );
      router.replace(target);
    }
  }, [isIdleLogout, sessionUser, nextPath, router, clearLogoutEvent]);

  const [step, setStep] = useState<"credentials" | "mfa">("credentials");
  const [officialEmail, setOfficialEmail] = useState("");
  const [password, setPassword] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  // Forgot password modal (official email OTP reset)
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCooldown, setForgotCooldown] = useState(60);
  const [forgotNewPwd, setForgotNewPwd] = useState("");
  const [forgotConfirmPwd, setForgotConfirmPwd] = useState("");
  const [forgotCaptchaToken, setForgotCaptchaToken] = useState<string | null>(null);
  const [forgotCaptchaReset, setForgotCaptchaReset] = useState(0);
  const [forgotError, setForgotError] = useState<string | null>(null);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleCredentials = async () => {
    if (submittingRef.current || lockoutSeconds > 0) return;
    setError(null);
    if (!officialEmail.trim() || !password) {
      setError("Enter your official email and password.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await loginWithPassword({
        identifier: officialEmail.trim().toLowerCase(),
        password,
        door: "staff",
      });
      if (res.data?.mfa_required) {
        setPassword("");
        setMaskedEmail(res.data.email_masked ?? officialEmail.trim().toLowerCase());
        setCooldown(res.data.resend_cooldown_seconds ?? 60);
        setStep("mfa");
        showToast("info", "Enter the 6-digit MFA code sent to your official email.");
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 423) {
        const dataRetry =
          err.data && typeof err.data === "object" && "retry_after_seconds" in err.data
            ? Number((err.data as { retry_after_seconds?: unknown }).retry_after_seconds)
            : NaN;
        if (Number.isFinite(dataRetry) && dataRetry > 0) {
          setLockoutSeconds(Math.ceil(dataRetry));
        } else {
          const match = err.message.match(/(\d+)\s*seconds/i);
          setLockoutSeconds(match ? Number(match[1]) : 120);
        }
      }
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleVerifyMfa = async (otp: string) => {
    setError(null);
    try {
      const res = await verifyOtp({
        email: officialEmail.trim().toLowerCase(),
        purpose: "STAFF_LOGIN_MFA",
        otp,
      });
      clearLogoutEvent();
      const loggedInUser = res.data?.user;
      const target = resolvePostStaffLoginTarget(
        loggedInUser?.role,
        loggedInUser?.workspace_path,
        nextPath,
      );
      showToast("success", "Official session verified.");
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 423) {
        const dataRetry =
          err.data && typeof err.data === "object" && "retry_after_seconds" in err.data
            ? Number((err.data as { retry_after_seconds?: unknown }).retry_after_seconds)
            : NaN;
        if (Number.isFinite(dataRetry) && dataRetry > 0) {
          setLockoutSeconds(Math.ceil(dataRetry));
        } else {
          const match = err.message.match(/(\d+)\s*seconds/i);
          setLockoutSeconds(match ? Number(match[1]) : 120);
        }
      }
      setError(err instanceof Error ? err.message : "Invalid MFA code.");
      throw err;
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col">
      <AshokaChakraBackdrop />
      <SiteHeader />

      <main
        id="main-content"
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6"
      >
        <div
          className="rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          <div className="flex items-center gap-3.5">
            <span className="shrink-0">
              <JanMitraLogo variant="seal" />
            </span>
            <div>
              <p lang={locale} className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--jm-primary)" }}>
                {c.eyebrow}
              </p>
              <h1 lang={locale} className="font-display text-2xl font-extrabold tracking-tight">
                {c.title}
              </h1>
            </div>
          </div>

          <p lang={locale} className="mt-3 text-xs leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
            {c.desc}
          </p>

          {isIdleLogout && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--jm-status-warn-bg)",
                borderColor: "var(--jm-status-warn-border)",
                color: "var(--jm-status-warn)",
              }}
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                You were signed out after 30 minutes of inactivity. Sign in again to continue.
              </span>
            </div>
          )}

          {lockoutSeconds > 0 && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-bold"
              style={{
                backgroundColor: "var(--jm-status-danger-bg)",
                borderColor: "var(--jm-status-danger-border)",
                color: "var(--jm-status-danger)",
              }}
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                Account temporarily locked — retry in {formatMmSs(lockoutSeconds)}
              </span>
            </div>
          )}

          {step === "credentials" ? (
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleCredentials();
              }}
            >
              <div className="space-y-1.5">
                <label htmlFor="staff-email" lang={locale} className="block text-sm font-semibold">
                  {c.emailLabel}
                </label>
                <input
                  id="staff-email"
                  type="email"
                  autoComplete="username"
                  disabled={lockoutSeconds > 0}
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  className="min-h-11 w-full rounded-xl border px-3.5 text-base disabled:opacity-60"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
              </div>

              <PasswordInput
                label={c.passwordLabel}
                autoComplete="current-password"
                disabled={lockoutSeconds > 0}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(officialEmail.trim());
                    setForgotStep("email");
                    setForgotCaptchaToken(null);
                    setForgotError(null);
                    setForgotOpen(true);
                  }}
                  lang={locale}
                  className="text-xs font-bold underline underline-offset-4 hover:no-underline"
                  style={{ color: "var(--jm-primary)" }}
                >
                  {c.forgot}
                </button>
              </div>

              {error && lockoutSeconds === 0 && (
                <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
                  {error}
                </p>
              )}

              <ActionButton
                type="submit"
                disabled={lockoutSeconds > 0}
                isLoading={submitting}
                className="w-full"
              >
                {c.continueBtn}
              </ActionButton>
            </form>
          ) : (
            <div className="mt-5 space-y-4">
              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setError(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold"
                style={{ color: "var(--jm-primary)" }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span lang={locale}>{c.backBtn}</span>
              </button>

              <OtpCodeInput
                maskedEmail={maskedEmail}
                initialCooldown={cooldown}
                lockoutSeconds={lockoutSeconds}
                submitLabel={c.verifyBtn}
                error={error}
                onSubmit={handleVerifyMfa}
                onResend={async () => {
                  const res = await resendOtp({
                    email: officialEmail.trim().toLowerCase(),
                    purpose: "STAFF_LOGIN_MFA",
                  });
                  return res.data?.resend_cooldown_seconds ?? 60;
                }}
              />
            </div>
          )}

          <div
            className="mt-6 border-t pt-4 text-center text-xs"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-muted)" }}
          >
            <span lang={locale}>{c.citizenPrompt}</span>{" "}
            <Link href="/login" lang={locale} className="font-bold underline" style={{ color: "var(--jm-primary)" }}>
              {c.citizenLink}
            </Link>
          </div>
        </div>
      </main>

      <FooterBar />

      <ModalPortal
        open={forgotOpen}
        title="Reset Official Password"
        onClose={() => setForgotOpen(false)}
      >
        {forgotStep === "email" ? (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
              Enter your registered official email to receive a one-time reset code.
            </p>
            <input
              type="email"
              aria-label="Official registered email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="officer@gov.in"
              className="min-h-11 w-full rounded-xl border px-3.5 text-base"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            {forgotError && (
              <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
                {forgotError}
              </p>
            )}
            <TurnstileWidget
              action="forgot_password"
              onVerify={setForgotCaptchaToken}
              resetSignal={forgotCaptchaReset}
            />
            <ActionButton
              className="w-full"
              onAction={async () => {
                setForgotError(null);
                if (!isValidEmail(forgotEmail)) {
                  const msg = "Enter a valid official email address.";
                  setForgotError(msg);
                  throw new Error(msg);
                }
                try {
                  const res = await forgotPassword(
                    forgotEmail.trim().toLowerCase(),
                    forgotCaptchaToken,
                  );
                  setForgotCooldown(res.data?.resend_cooldown_seconds ?? 60);
                  setForgotStep("reset");
                } catch (err) {
                  setForgotError(err instanceof Error ? err.message : "Could not send reset OTP.");
                  throw err;
                } finally {
                  if (forgotCaptchaToken) {
                    setForgotCaptchaReset((v) => v + 1);
                  }
                }
              }}
            >
              Send Reset OTP
            </ActionButton>
          </div>
        ) : (
          <div className="space-y-4">
            <PasswordInput
              label="New Password"
              autoComplete="new-password"
              value={forgotNewPwd}
              onChange={(e) => setForgotNewPwd(e.target.value)}
            />
            <PasswordInput
              label="Confirm New Password"
              autoComplete="new-password"
              value={forgotConfirmPwd}
              onChange={(e) => setForgotConfirmPwd(e.target.value)}
            />
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              Use 8+ characters with uppercase, lowercase, and a number.
            </p>
            <OtpCodeInput
              maskedEmail={forgotEmail}
              initialCooldown={forgotCooldown}
              submitLabel="Reset Password"
              error={forgotError}
              onSubmit={async (otp) => {
                setForgotError(null);
                if (forgotNewPwd !== forgotConfirmPwd) {
                  const msg = "New password and confirm password do not match.";
                  setForgotError(msg);
                  throw new Error(msg);
                }
                if (
                  forgotNewPwd.length < 8 ||
                  !/[A-Z]/.test(forgotNewPwd) ||
                  !/[a-z]/.test(forgotNewPwd) ||
                  !/\d/.test(forgotNewPwd)
                ) {
                  const msg = "Password must be 8+ chars with uppercase, lowercase, and a number.";
                  setForgotError(msg);
                  throw new Error(msg);
                }
                try {
                  await resetPassword({
                    email: forgotEmail.trim().toLowerCase(),
                    otp,
                    new_password: forgotNewPwd,
                    confirm_password: forgotConfirmPwd,
                  });
                  showToast("success", "Password reset successfully. Please sign in.");
                  setForgotOpen(false);
                  setForgotNewPwd("");
                  setForgotConfirmPwd("");
                } catch (err) {
                  setForgotError(err instanceof Error ? err.message : "Reset failed.");
                  throw err;
                }
              }}
              onResend={async () => {
                const res = await resendOtp({
                  email: forgotEmail.trim().toLowerCase(),
                  purpose: "PASSWORD_RESET",
                });
                return res.data?.resend_cooldown_seconds ?? 60;
              }}
            />
          </div>
        )}
      </ModalPortal>
    </div>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}>
      <StaffLoginContent />
    </Suspense>
  );
}
