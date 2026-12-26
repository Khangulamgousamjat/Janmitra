import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  isValidEmail,
  isValidIndianMobile,
  validatePasswordPolicy,
  type AuthUser,
} from "@janmitra/shared";
import {
  ActionButton,
  ForgotPasswordModal,
  OtpCodeInput,
  PasswordInput,
  ScreenContainer,
  TurnstileWidgetNative,
  useToast,
} from "@/components";
import { MobileApiError } from "@/services/apiClient";
import { authService } from "@/services/authService";
import { Elevations, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

function formatMmSs(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface CitizenAuthScreenProps {
  initialTab?: "login" | "register";
  onSignedIn: (user: AuthUser) => void;
  onSwitchToStaffLogin: () => void;
}

/**
 * Door 1 — Citizen Auth Screen (MOB-R01):
 * - Login | Register tabs (public signup enabled for Citizens ONLY)
 * - Email/Mobile + Password (NEVER trimmed!) — NO routine login OTP
 * - First-time Email OTP verification on Register
 * - Post-Google Onboarding Gate when profile lacks name/mobile
 * - Live mm:ss 423 lockout countdown + Forgot Password modal
 */
export function CitizenAuthScreen({
  initialTab = "login",
  onSignedIn,
  onSwitchToStaffLogin,
}: CitizenAuthScreenProps) {
  const { colors, locale, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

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
  const [forgotOpen, setForgotOpen] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register fields
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Onboarding gate (Google)
  const [onboardName, setOnboardName] = useState("");
  const [onboardMobile, setOnboardMobile] = useState("");

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const finishAuth = (user: AuthUser) => {
    if (user.must_complete_profile) {
      setOnboardName(user.display_name || "");
      setStep("onboarding");
      return;
    }
    showToast("success", `Welcome back, ${user.display_name}.`);
    onSignedIn(user);
  };

  const handleLogin = async () => {
    if (lockoutSeconds > 0) return;
    setError(null);
    setShowStaffHint(false);
    if (!identifier.trim() || !loginPassword) {
      const msg = "Enter your email or mobile number and password.";
      setError(msg);
      throw new Error(msg);
    }
    try {
      const res = await authService.loginWithPassword(
        {
          identifier: identifier.trim(),
          password: loginPassword,
          door: "citizen",
        },
        captchaToken,
      );
      if (res.data?.user) {
        setLoginPassword("");
        finishAuth(res.data.user);
      }
    } catch (err) {
      if (err instanceof MobileApiError && err.statusCode === 423) {
        const dataRetry =
          err.data && typeof err.data === "object" && "retry_after_seconds" in err.data
            ? Number((err.data as { retry_after_seconds?: unknown }).retry_after_seconds)
            : NaN;
        setLockoutSeconds(Number.isFinite(dataRetry) && dataRetry > 0 ? Math.ceil(dataRetry) : 300);
      }
      if (err instanceof MobileApiError && err.statusCode === 403 && err.data && typeof err.data === "object") {
        const d = err.data as { verification_required?: boolean; email_masked?: string };
        if (d.verification_required) {
          if (identifier.includes("@")) {
            setPendingEmail(identifier.trim().toLowerCase());
            setMaskedEmail(d.email_masked ?? identifier.trim().toLowerCase());
            setCooldown(0);
            setStep("otp");
            setError("Please verify your email with the OTP sent to you (or tap Resend OTP).");
            return;
          }
          setError(
            `Verify your email (${d.email_masked ?? "registered email"}) first — enter your email address above.`,
          );
          throw err;
        }
      }
      const msg = err instanceof Error ? err.message : "Sign in failed.";
      if (msg.toLowerCase().includes("staff / admin login") || msg.toLowerCase().includes("government officials")) {
        setShowStaffHint(true);
      }
      setError(msg);
      setCaptchaReset((v) => v + 1);
      throw err;
    }
  };

  const handleRegister = async () => {
    setError(null);
    if (fullName.trim().length < 2) {
      const msg = "Please enter your full name.";
      setError(msg);
      throw new Error(msg);
    }
    if (!isValidIndianMobile(mobile)) {
      const msg = "Please enter a valid 10-digit Indian mobile number.";
      setError(msg);
      throw new Error(msg);
    }
    if (!isValidEmail(email)) {
      const msg = "Please enter a valid email address.";
      setError(msg);
      throw new Error(msg);
    }
    if (regPassword !== confirmPassword) {
      const msg = "Password and confirm password do not match.";
      setError(msg);
      throw new Error(msg);
    }
    const policyErr = validatePasswordPolicy(regPassword);
    if (policyErr) {
      setError(policyErr);
      throw new Error(policyErr);
    }

    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await authService.registerCitizen(
        {
          display_name: fullName.trim(),
          email: cleanEmail,
          mobile: mobile.trim(),
          password: regPassword,
          confirm_password: confirmPassword,
          preferred_language: locale,
        },
        captchaToken,
      );
      setPendingEmail(cleanEmail);
      setMaskedEmail(res.data?.email_masked ?? cleanEmail);
      setCooldown(res.data?.resend_cooldown_seconds ?? 60);
      setRegPassword("");
      setConfirmPassword("");
      setStep("otp");
      showToast("info", "Verification OTP sent to your email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
      throw err;
    }
  };

  return (
    <ScreenContainer>
      <View
        style={[
          styles.card,
          Elevations.md,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={[styles.iconBox, { backgroundColor: colors.primary }]}>
            <Feather name="user-check" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.titleCol}>
            <Text
              style={[
                styles.eyebrow,
                { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              CITIZEN PORTAL
            </Text>
            <Text
              style={[
                styles.title,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
              ]}
            >
              {step === "otp"
                ? "Verify Your Email"
                : step === "onboarding"
                  ? "Complete Your Profile"
                  : tab === "login"
                    ? "Sign In"
                    : "Create Account"}
            </Text>
          </View>
        </View>

        {step === "form" && (
          <>
            <View
              style={[
                styles.tabBar,
                { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
              ]}
            >
              {(["login", "register"] as const).map((key) => {
                const active = tab === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setTab(key);
                      setError(null);
                      setShowStaffHint(false);
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.tab,
                      { backgroundColor: active ? colors.primary : "transparent" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        {
                          color: active ? "#FFFFFF" : colors.textPrimary,
                          fontFamily: resolveFont(fontsLoaded, "latoBold"),
                        },
                      ]}
                    >
                      {key === "login" ? "Login" : "Register"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {lockoutSeconds > 0 && (
              <View
                accessibilityRole="alert"
                style={[
                  styles.alertBox,
                  { backgroundColor: colors.statusDangerBg, borderColor: colors.statusDangerBorder },
                ]}
              >
                <Feather name="lock" size={16} color={colors.statusDanger} />
                <Text
                  style={[
                    styles.alertText,
                    tabularNums,
                    { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                  ]}
                >
                  Account temporarily locked — retry in {formatMmSs(lockoutSeconds)}
                </Text>
              </View>
            )}

            {tab === "login" ? (
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Email or 10-digit Mobile
                  </Text>
                  <TextInput
                    value={identifier}
                    onChangeText={setIdentifier}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="username"
                    placeholder="you@example.com or 9876543210"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.borderStrong,
                        color: colors.textPrimary,
                        fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                      },
                    ]}
                  />
                </View>

                <PasswordInput
                  label="Password"
                  textContentType="password"
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                />

                <Pressable
                  onPress={() => setForgotOpen(true)}
                  hitSlop={8}
                  style={styles.forgotLink}
                >
                  <Text
                    style={[
                      styles.forgotText,
                      { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                    ]}
                  >
                    Forgot Password?
                  </Text>
                </Pressable>

                {error && lockoutSeconds === 0 ? (
                  <View
                    accessibilityRole="alert"
                    style={[
                      styles.alertBox,
                      { backgroundColor: colors.statusDangerBg, borderColor: colors.statusDangerBorder },
                    ]}
                  >
                    <Feather name="alert-circle" size={16} color={colors.statusDanger} />
                    <View style={styles.alertCol}>
                      <Text style={[styles.alertText, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {error}
                      </Text>
                      {showStaffHint && (
                        <Pressable onPress={onSwitchToStaffLogin}>
                          <Text style={[styles.staffHintLink, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                            Open Staff / Admin Login
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                ) : null}

                <TurnstileWidgetNative
                  action="login_citizen"
                  onVerify={setCaptchaToken}
                  resetSignal={captchaReset}
                />

                <ActionButton
                  disabled={lockoutSeconds > 0}
                  showArrow
                  onAction={handleLogin}
                >
                  Sign In
                </ActionButton>

                <ActionButton
                  variant="outline"
                  onPress={() =>
                    showToast(
                      "info",
                      "Native Google Sign-In activates once Android/iOS OAuth SHA-1 credentials are linked.",
                    )
                  }
                >
                  Continue with Google
                </ActionButton>
              </View>
            ) : (
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Full Name
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    textContentType="name"
                    style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Mobile Number (10 digits)
                  </Text>
                  <TextInput
                    value={mobile}
                    onChangeText={setMobile}
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                    placeholder="9876543210"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, tabularNums, { borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Email Address (OTP verification)
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    placeholder="you@example.com"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  />
                </View>

                <PasswordInput
                  label="Password"
                  textContentType="newPassword"
                  value={regPassword}
                  onChangeText={setRegPassword}
                />
                <Text style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  8+ characters with uppercase, lowercase, and a number.
                </Text>
                <PasswordInput
                  label="Confirm Password"
                  textContentType="newPassword"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />

                {error ? (
                  <Text accessibilityLiveRegion="polite" style={[styles.alertText, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {error}
                  </Text>
                ) : null}

                <TurnstileWidgetNative
                  action="register"
                  onVerify={setCaptchaToken}
                  resetSignal={captchaReset}
                />

                <ActionButton showArrow onAction={handleRegister}>
                  Register &amp; Send Email OTP
                </ActionButton>
              </View>
            )}
          </>
        )}

        {step === "otp" && (
          <OtpCodeInput
            maskedEmail={maskedEmail}
            initialCooldown={cooldown}
            submitLabel="Verify Email"
            error={error}
            onSubmit={async (otp) => {
              setError(null);
              try {
                await authService.verifyOtp({ email: pendingEmail, purpose: "SIGNUP", otp });
                showToast("success", "Email verified! You can now sign in.");
                setIdentifier(pendingEmail);
                setTab("login");
                setStep("form");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Invalid verification code.");
                throw err;
              }
            }}
            onResend={async () => {
              const res = await authService.resendOtp({ email: pendingEmail, purpose: "SIGNUP" });
              return res.data?.resend_cooldown_seconds ?? 60;
            }}
          />
        )}

        {step === "onboarding" && (
          <View style={styles.form}>
            <Text style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              Confirm your name and 10-digit Indian mobile number to finish setup.
            </Text>
            <TextInput
              value={onboardName}
              onChangeText={setOnboardName}
              placeholder="Full Name"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />
            <TextInput
              value={onboardMobile}
              onChangeText={setOnboardMobile}
              keyboardType="phone-pad"
              placeholder="9876543210"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, tabularNums, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />
            {error ? (
              <Text style={[styles.alertText, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                {error}
              </Text>
            ) : null}
            <ActionButton
              onAction={async () => {
                setError(null);
                if (onboardName.trim().length < 2 || !isValidIndianMobile(onboardMobile)) {
                  const msg = "Enter your full name and a valid 10-digit Indian mobile number.";
                  setError(msg);
                  throw new Error(msg);
                }
                const res = await authService.completeGoogleOnboarding({
                  display_name: onboardName.trim(),
                  mobile: onboardMobile.trim(),
                });
                if (res.data?.user) {
                  showToast("success", "Profile completed.");
                  onSignedIn(res.data.user);
                }
              }}
            >
              Save &amp; Continue
            </ActionButton>
          </View>
        )}

        <View style={[styles.footer, { borderTopColor: colors.borderSubtle }]}>
          <Text style={[styles.footerCopy, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            Government Official?
          </Text>
          <Pressable onPress={onSwitchToStaffLogin} hitSlop={8}>
            <Text style={[styles.footerLink, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
              Staff / Admin Login
            </Text>
          </Pressable>
        </View>
      </View>

      <ForgotPasswordModal
        visible={forgotOpen}
        initialEmail={identifier.includes("@") ? identifier.trim() : ""}
        onClose={() => setForgotOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  titleCol: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 22,
  },
  tabBar: {
    flexDirection: "row",
    borderRadius: Radii.pill,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  tabText: {
    fontSize: 14,
  },
  form: {
    gap: 12,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
  },
  input: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  hint: {
    fontSize: 12,
  },
  forgotLink: {
    alignSelf: "flex-end",
  },
  forgotText: {
    fontSize: 13,
    textDecorationLine: "underline",
  },
  alertBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
  },
  alertCol: {
    flex: 1,
    gap: 4,
  },
  alertText: {
    fontSize: 13,
    flexShrink: 1,
  },
  staffHintLink: {
    fontSize: 13,
    textDecorationLine: "underline",
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  footerCopy: {
    fontSize: 13,
  },
  footerLink: {
    fontSize: 13,
    textDecorationLine: "underline",
  },
});
