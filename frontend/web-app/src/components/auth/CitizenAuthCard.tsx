"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Lock, ShieldAlert, UserCheck } from "lucide-react";
import { isValidEmail, isValidIndianMobile, sanitizeInternalRedirect } from "@janmitra/shared";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { FooterBar } from "@/components/layout/FooterBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ApiClientError } from "@/lib/apiClient";
import {
  completeGoogleOnboarding,
  forgotPassword,
  loginWithGoogle,
  loginWithPassword,
  registerCitizen,
  resendOtp,
  resetPassword,
  verifyOtp,
  type AuthUserProfile,
} from "@/lib/authApi";

function formatMmSs(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function validatePasswordClient(pwd: string): string | null {
  if (pwd.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Z]/.test(pwd)) return "Password must include at least one uppercase letter.";
  if (!/[a-z]/.test(pwd)) return "Password must include at least one lowercase letter.";
  if (!/\d/.test(pwd)) return "Password must include at least one number.";
  return null;
}

function passwordStrengthLabel(pwd: string): { label: string; score: number } {
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd)) score += 1;
  if (/[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (score <= 2) return { label: "Weak", score };
  if (score <= 3) return { label: "Fair", score };
  return { label: "Strong", score };
}

/**
 * Citizen Auth Card (CIT-02 & CIT-03):
 * - Clean Login | Register tabs
 * - Email/Mobile + Password (never trimmed!)
 * - Register -> 6-digit Email OTP verification (no SMS OTP!)
 * - Post-Google Onboarding Gate when profile lacks mobile/name
 * - Forgot Password modal (OTP reset)
 * - Sanitized internal ?redirect=
 */
export function CitizenAuthCard({
  initialTab = "login",
}: {
  initialTab?: "login" | "register";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, showToast } = useAppUi();

  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [step, setStep] = useState<"form" | "otp" | "onboarding">("form");
  const [pendingEmail, setPendingEmail] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [showStaffHint, setShowStaffHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Onboarding gate (Google)
  const [onboardName, setOnboardName] = useState("");
  const [onboardMobile, setOnboardMobile] = useState("");

  // Forgot password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCooldown, setForgotCooldown] = useState(60);
  const [forgotNewPwd, setForgotNewPwd] = useState("");
  const [forgotConfirmPwd, setForgotConfirmPwd] = useState("");
  const [forgotCaptchaToken, setForgotCaptchaToken] = useState<string | null>(null);
  const [forgotCaptchaReset, setForgotCaptchaReset] = useState(0);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const safeRedirect = sanitizeInternalRedirect(searchParams?.get("redirect"), "/citizen");

  const handleSignedIn = (user: AuthUserProfile) => {
    if (user.must_complete_profile) {
      setOnboardName(user.display_name || "");
      setStep("onboarding");
      return;
    }
    showToast("success", `Welcome back, ${user.display_name}.`);
    router.push(safeRedirect);
  };

  const handleLogin = async () => {
    if (submittingRef.current || lockoutSeconds > 0) return;
    setError(null);
    setShowStaffHint(false);
    if (!identifier.trim() || !loginPassword) {
      setError("Enter your email or mobile number and password.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await loginWithPassword(
        {
          identifier: identifier.trim(),
          password: loginPassword,
          door: "citizen",
        },
        captchaToken,
      );
      if (res.data?.user) {
        setLoginPassword("");
        handleSignedIn(res.data.user);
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
      if (err instanceof ApiClientError && err.statusCode === 403 && err.data && typeof err.data === "object") {
        const d = err.data as { verification_required?: boolean; email_masked?: string };
        if (d.verification_required) {
          if (identifier.includes("@")) {
            setPendingEmail(identifier.trim().toLowerCase());
            setMaskedEmail(d.email_masked ?? identifier.trim().toLowerCase());
            setCooldown(0);
            setStep("otp");
            setError("Please verify your email with the OTP sent to you (or click Resend OTP).");
            return;
          }
          setError(
            `Please verify your email (${d.email_masked ?? "registered email"}) first — enter your email address above to enter the OTP.`,
          );
          return;
        }
      }
      const msg = err instanceof Error ? err.message : "Sign in failed.";
      if (msg.toLowerCase().includes("staff / admin login") || msg.toLowerCase().includes("government officials")) {
        setShowStaffHint(true);
      }
      setError(msg);
    } finally {
      if (captchaToken) {
        setCaptchaReset((v) => v + 1);
      }
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (idToken: string) => {
    setError(null);
    setShowStaffHint(false);
    const res = await loginWithGoogle(idToken);
    if (res.data?.user) {
      handleSignedIn(res.data.user);
    }
  };

  const handleRegister = async () => {
    if (submittingRef.current) return;
    setError(null);
    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!isValidIndianMobile(mobile)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (regPassword !== confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }
    const policyErr = validatePasswordClient(regPassword);
    if (policyErr) {
      setError(policyErr);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await registerCitizen(
        {
          display_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          password: regPassword,
          confirm_password: confirmPassword,
          preferred_language: locale,
        },
        captchaToken,
      );
      setPendingEmail(email.trim().toLowerCase());
      setMaskedEmail(res.data?.email_masked ?? email.trim().toLowerCase());
      setCooldown(res.data?.resend_cooldown_seconds ?? 60);
      setRegPassword("");
      setConfirmPassword("");
      setStep("otp");
      showToast("info", "Verification OTP sent to your email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      if (captchaToken) {
        setCaptchaReset((v) => v + 1);
      }
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleVerifySignupOtp = async (otp: string) => {
    setError(null);
    try {
      await verifyOtp({
        email: pendingEmail,
        purpose: "SIGNUP",
        otp,
      });
      showToast("success", "Email verified! You can now sign in.");
      setStep("form");
      setTab("login");
      setIdentifier(pendingEmail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
      throw err;
    }
  };

  const handleOnboarding = async () => {
    setError(null);
    if (onboardName.trim().length < 2 || !isValidIndianMobile(onboardMobile)) {
      const msg = "Enter your full name and a valid 10-digit Indian mobile number.";
      setError(msg);
      throw new Error(msg);
    }
    try {
      await completeGoogleOnboarding({
        display_name: onboardName.trim(),
        mobile: onboardMobile.trim(),
      });
      showToast("success", "Profile completed.");
      router.push(safeRedirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
      throw err;
    }
  };

  const strength = passwordStrengthLabel(regPassword);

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
            borderColor: "var(--jm-border-subtle)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--jm-primary)" }}>
                Citizen Portal
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-tight">
                {step === "otp"
                  ? locale === "hi"
                    ? "अपना ईमेल सत्यापित करें"
                    : locale === "mr"
                      ? "तुमचा ईमेल पडताळा"
                      : "Verify Your Email"
                  : step === "onboarding"
                    ? locale === "hi"
                      ? "अपनी प्रोफ़ाइल पूरी करें"
                      : locale === "mr"
                        ? "तुमची प्रोफाइल पूर्ण करा"
                        : "Complete Your Profile"
                    : tab === "login"
                      ? locale === "hi"
                        ? "साइन इन करें"
                        : locale === "mr"
                          ? "साइन इन करा"
                          : "Sign In"
                      : locale === "hi"
                        ? "खाता बनाएँ"
                        : locale === "mr"
                          ? "खाते तयार करा"
                          : "Create Account"}
              </h1>
            </div>
          </div>

          {step === "form" && (
            <>
              <div
                role="tablist"
                aria-label="Citizen authentication mode"
                className="mt-6 grid grid-cols-2 rounded-full border p-1"
                style={{
                  backgroundColor: "var(--jm-bg-ginger-cream)",
                  borderColor: "var(--jm-border-subtle)",
                }}
              >
                {(["login", "register"] as const).map((key) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setTab(key);
                        setCaptchaToken(null);
                        setError(null);
                      }}
                      lang={locale}
                      className="min-h-10 rounded-full text-sm font-bold transition-colors"
                      style={{
                        backgroundColor: active ? "var(--jm-primary)" : "transparent",
                        color: active ? "#ffffff" : "var(--jm-text-primary)",
                      }}
                    >
                      {key === "login"
                        ? locale === "hi"
                          ? "लॉगिन"
                          : locale === "mr"
                            ? "लॉगिन"
                            : "Login"
                        : locale === "hi"
                          ? "पंजीकरण"
                          : locale === "mr"
                            ? "नोंदणी"
                            : "Register"}
                    </button>
                  );
                })}
              </div>

              {tab === "login" ? (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleLogin();
                  }}
                >
                  <div className="space-y-1.5">
                    <label htmlFor="citizen-identifier" lang={locale} className="block text-sm font-semibold">
                      {locale === "hi"
                        ? "ईमेल या 10 अंकों का मोबाइल"
                        : locale === "mr"
                          ? "ईमेल किंवा 10 अंकी मोबाइल"
                          : "Email or 10-digit Mobile"}
                    </label>
                    <input
                      id="citizen-identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@example.com or 9876543210"
                      className="min-h-11 w-full rounded-xl border px-3.5 text-base"
                      style={{
                        backgroundColor: "var(--jm-surface)",
                        borderColor: "var(--jm-border-strong)",
                      }}
                    />
                  </div>

                  <PasswordInput
                    label={locale === "hi" ? "पासवर्ड" : locale === "mr" ? "पासवर्ड" : "Password"}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(identifier.includes("@") ? identifier.trim() : "");
                        setForgotStep("email");
                        setForgotCaptchaToken(null);
                        setForgotError(null);
                        setForgotOpen(true);
                      }}
                      className="text-xs font-bold underline underline-offset-4 hover:no-underline"
                      style={{ color: "var(--jm-primary)" }}
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {lockoutSeconds > 0 && (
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
                        Account temporarily locked — retry in {formatMmSs(lockoutSeconds)}
                      </span>
                    </div>
                  )}

                  {error && lockoutSeconds === 0 && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--jm-status-danger-bg)",
                        borderColor: "var(--jm-status-danger-border)",
                        color: "var(--jm-status-danger)",
                      }}
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div className="space-y-1">
                        <p>{error}</p>
                        {showStaffHint && (
                          <Link
                            href="/staff/login"
                            className="inline-flex items-center gap-1 font-bold underline"
                            style={{ color: "var(--jm-primary)" }}
                          >
                            <span>Go to Staff / Admin Login</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  )}

                  <TurnstileWidget
                    action="login_citizen"
                    onVerify={setCaptchaToken}
                    resetSignal={captchaReset}
                  />

                  <ActionButton
                    type="submit"
                    disabled={lockoutSeconds > 0}
                    isLoading={submitting}
                    className="w-full"
                  >
                    Sign In
                  </ActionButton>

                  <GoogleSignInButton
                    disabled={lockoutSeconds > 0 || submitting}
                    onCredential={handleGoogleCredential}
                    onError={(msg) => setError(msg)}
                  />
                </form>
              ) : (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRegister();
                  }}
                >
                  <div className="space-y-1.5">
                    <label htmlFor="reg-name" className="block text-sm font-semibold">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="min-h-11 w-full rounded-xl border px-3.5 text-base"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-mobile" className="block text-sm font-semibold">
                      Mobile Number (10 digits)
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="9876543210"
                      className="tabular-nums min-h-11 w-full rounded-xl border px-3.5 text-base"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-email" className="block text-sm font-semibold">
                      Email Address (OTP verification)
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="min-h-11 w-full rounded-xl border px-3.5 text-base"
                      style={{ borderColor: "var(--jm-border-strong)" }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <PasswordInput
                      label="Password"
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                    />
                    {regPassword ? (
                      <p className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                        Strength: <span style={{ color: "var(--jm-primary)" }}>{strength.label}</span>{" "}
                        · Use 8+ chars with uppercase, lowercase &amp; a number
                      </p>
                    ) : (
                      <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
                        8+ characters with uppercase, lowercase, and a number.
                      </p>
                    )}
                  </div>
                  <PasswordInput
                    label="Confirm Password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />

                  {error && (
                    <p
                      role="alert"
                      className="rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--jm-status-danger-bg)",
                        borderColor: "var(--jm-status-danger-border)",
                        color: "var(--jm-status-danger)",
                      }}
                    >
                      {error}
                    </p>
                  )}

                  <TurnstileWidget
                    action="register"
                    onVerify={setCaptchaToken}
                    resetSignal={captchaReset}
                  />

                  <ActionButton type="submit" isLoading={submitting} className="w-full">
                    Register &amp; Send Email OTP
                  </ActionButton>
                </form>
              )}
            </>
          )}

          {step === "otp" && (
            <div className="mt-5">
              <OtpCodeInput
                maskedEmail={maskedEmail}
                initialCooldown={cooldown}
                submitLabel="Verify Email"
                error={error}
                onSubmit={handleVerifySignupOtp}
                onResend={async () => {
                  const res = await resendOtp({ email: pendingEmail, purpose: "SIGNUP" });
                  return res.data?.resend_cooldown_seconds ?? 60;
                }}
              />
            </div>
          )}

          {step === "onboarding" && (
            <div className="mt-5 space-y-4">
              <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
                Please confirm your name and mobile number to finish setting up your citizen
                account.
              </p>
              <div className="space-y-1.5">
                <label htmlFor="onboard-name" className="block text-sm font-semibold">
                  Full Name
                </label>
                <input
                  id="onboard-name"
                  type="text"
                  value={onboardName}
                  onChange={(e) => setOnboardName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border px-3.5 text-base"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="onboard-mobile" className="block text-sm font-semibold">
                  Mobile Number
                </label>
                <input
                  id="onboard-mobile"
                  type="tel"
                  value={onboardMobile}
                  onChange={(e) => setOnboardMobile(e.target.value)}
                  className="tabular-nums min-h-11 w-full rounded-xl border px-3.5 text-base"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
              </div>
              {error && (
                <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
                  {error}
                </p>
              )}
              <ActionButton className="w-full" onAction={handleOnboarding}>
                Save &amp; Continue
              </ActionButton>
            </div>
          )}

          <div
            className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-muted)" }}
          >
            <span>Government Official?</span>
            <Link
              href="/staff/login"
              className="inline-flex items-center gap-1 font-bold underline underline-offset-4 hover:no-underline"
              style={{ color: "var(--jm-primary)" }}
            >
              <span>Staff / Admin Login</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      <FooterBar />

      <ModalPortal
        open={forgotOpen}
        title="Reset Your Password"
        onClose={() => setForgotOpen(false)}
      >
        {forgotStep === "email" ? (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
              Enter your registered email address to receive a one-time reset code.
            </p>
            <input
              type="email"
              aria-label="Registered email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="you@example.com"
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
                  const msg = "Enter a valid email address.";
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
                const policyErr = validatePasswordClient(forgotNewPwd);
                if (policyErr) {
                  setForgotError(policyErr);
                  throw new Error(policyErr);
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
