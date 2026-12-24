"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { FooterBar } from "@/components/layout/FooterBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ApiClientError } from "@/lib/apiClient";
import { loginWithPassword, resendOtp, verifyOtp } from "@/lib/authApi";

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
export default function StaffLoginPage() {
  const router = useRouter();
  const { showToast } = useAppUi();

  const [step, setStep] = useState<"credentials" | "mfa">("credentials");
  const [officialEmail, setOfficialEmail] = useState("");
  const [password, setPassword] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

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
          setLockoutSeconds(match ? Number(match[1]) : 300);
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
      const target = res.data?.user?.workspace_path ?? "/profile/security";
      showToast("success", "Official session verified.");
      router.push(target);
    } catch (err) {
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
        <div className="mb-5 flex justify-center">
          <JanMitraLogo variant="crest" />
        </div>
        <div
          className="rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--jm-primary)" }}>
                Authorised Officials Only
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-tight">
                Staff / Admin Login
              </h1>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
            Single secure portal for District / Municipal Admin, State Admin, and Developer Main
            Admin. Your workspace is assigned automatically after mandatory Email OTP verification.
          </p>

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
                <label htmlFor="staff-email" className="block text-sm font-semibold">
                  Official Email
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
                label="Password"
                autoComplete="current-password"
                disabled={lockoutSeconds > 0}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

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
                Continue to Email OTP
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
                <span>Back to Credentials</span>
              </button>

              <OtpCodeInput
                maskedEmail={maskedEmail}
                initialCooldown={cooldown}
                submitLabel="Verify & Sign In"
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
            Citizen looking to file or track a complaint?{" "}
            <Link href="/login" className="font-bold underline" style={{ color: "var(--jm-primary)" }}>
              Citizen Login
            </Link>
          </div>
        </div>
      </main>

      <FooterBar />
    </div>
  );
}
