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
  AutoText,
  ForgotPasswordModal,
  JanMitraLogo,
  OtpCodeInput,
  PasswordInput,
  ScreenContainer,
  TurnstileWidgetNative,
  useAutoTranslate,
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
}

/**
 * Citizen Auth Screen (Citizen-Only Mobile App):
 * - Login | Register tabs (public signup enabled for Citizens ONLY)
 * - Email/Mobile + Password (NEVER trimmed!) — NO routine login OTP
 * - First-time Email OTP verification on Register
 * - Post-Google Onboarding Gate when profile lacks name/mobile
 * - Live mm:ss 423 lockout countdown + Forgot Password modal
 */
export function CitizenAuthScreen({
  initialTab = "login",
  onSignedIn,
}: CitizenAuthScreenProps) {
  const { colors, locale, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const idPlaceholder = useAutoTranslate("you@example.com or 9876543210");
  const fullNamePh = useAutoTranslate("Full Name");
  const googleSoonMsg = useAutoTranslate(
    "Google Sign-In is coming soon on mobile. Please sign in with email or mobile and password.",
  );

  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [step, setStep] = useState<"form" | "otp" | "onboarding">("form");
  const [pendingEmail, setPendingEmail] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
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
    if (!identifier.trim() || !loginPassword) {
      const msg = "Enter your email or mobile number and password.";
      setError(msg);
      throw new Error(msg);
    }
    try {
      const res = await authService.loginWithPassword({
        identifier: identifier.trim(),
        password: loginPassword,
        door: "citizen",
      });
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
        setLockoutSeconds(
          err.retryAfterSeconds && err.retryAfterSeconds > 0
            ? err.retryAfterSeconds
            : Number.isFinite(dataRetry) && dataRetry > 0
              ? Math.ceil(dataRetry)
              : 120,
        );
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
        setError(
          "This app is for citizens only. Government officials should sign in via the secure Web Admin Portal.",
        );
      } else {
        setError(msg);
      }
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
      if (captchaToken) setCaptchaReset((v) => v + 1);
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
          <JanMitraLogo variant="seal" size={46} />
          <View style={styles.titleCol}>
            <AutoText
              style={[
                styles.eyebrow,
                { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              CITIZEN PORTAL
            </AutoText>
            <AutoText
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
            </AutoText>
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
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.tab,
                      { backgroundColor: active ? colors.primary : "transparent" },
                    ]}
                  >
                    <AutoText
                      style={[
                        styles.tabText,
                        {
                          color: active ? "#FFFFFF" : colors.textPrimary,
                          fontFamily: resolveFont(fontsLoaded, "latoBold"),
                        },
                      ]}
                    >
                      {key === "login" ? "Login" : "Register"}
                    </AutoText>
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
                  <AutoText style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Email or 10-digit Mobile
                  </AutoText>
                  <TextInput
                    value={identifier}
                    onChangeText={setIdentifier}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="username"
                    placeholder={idPlaceholder}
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
                  <AutoText
                    style={[
                      styles.forgotText,
                      { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                    ]}
                  >
                    Forgot Password?
                  </AutoText>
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
                    </View>
                  </View>
                ) : null}

                <ActionButton
                  disabled={lockoutSeconds > 0}
                  showArrow
                  onAction={handleLogin}
                >
                  Sign In
                </ActionButton>

                <ActionButton
                  variant="outline"
                  onPress={() => showToast("info", googleSoonMsg)}
                >
                  Continue with Google
                </ActionButton>
              </View>
            ) : (
              <View style={styles.form}>
                <View style={styles.field}>
                  <AutoText style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Full Name
                  </AutoText>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    textContentType="name"
                    placeholder={fullNamePh}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  />
                </View>

                <View style={styles.field}>
                  <AutoText style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Mobile Number (10 digits)
                  </AutoText>
                  <TextInput
                    value={mobile}
                    onChangeText={setMobile}
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                    placeholder="9876543210"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, tabularNums, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  />
                </View>

                <View style={styles.field}>
                  <AutoText style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Email Address (OTP verification)
                  </AutoText>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    placeholder="you@example.com"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  />
                </View>

                <PasswordInput
                  label="Password"
                  textContentType="newPassword"
                  value={regPassword}
                  onChangeText={setRegPassword}
                />
                <AutoText style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  8+ characters with uppercase, lowercase, and a number.
                </AutoText>
                <PasswordInput
                  label="Confirm Password"
                  textContentType="newPassword"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />

                {error ? (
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
                    </View>
                  </View>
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
          <View style={styles.form}>
            <OtpCodeInput
              maskedEmail={maskedEmail}
              initialCooldown={cooldown}
              lockoutSeconds={lockoutSeconds}
              submitLabel="Verify Email"
              error={error}
              onSubmit={async (otp) => {
                setError(null);
                try {
                  const res = await authService.verifyOtp({ email: pendingEmail, purpose: "SIGNUP", otp });
                  if (res.data?.session_token && res.data?.user) {
                    finishAuth(res.data.user);
                    return;
                  }
                  showToast("success", "Email verified! You can now sign in.");
                  setIdentifier(pendingEmail);
                  setTab("login");
                  setStep("form");
                } catch (err) {
                  if (err instanceof MobileApiError && err.statusCode === 423) {
                    setLockoutSeconds(err.retryAfterSeconds || 120);
                  }
                  setError(err instanceof Error ? err.message : "Invalid verification code.");
                  throw err;
                }
              }}
              onResend={async () => {
                try {
                  const res = await authService.resendOtp({ email: pendingEmail, purpose: "SIGNUP" });
                  return res.data?.resend_cooldown_seconds ?? 60;
                } catch (err) {
                  if (err instanceof MobileApiError && err.statusCode === 423) {
                    setLockoutSeconds(err.retryAfterSeconds || 120);
                  }
                  throw err;
                }
              }}
              onResendSuccess={() => setError(null)}
            />
            <Pressable
              onPress={() => {
                setError(null);
                setStep("form");
              }}
              hitSlop={8}
              style={styles.backOtpLink}
            >
              <Feather name="arrow-left" size={14} color={colors.primary} />
              <AutoText
                style={[
                  styles.forgotText,
                  { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                Back to Sign In / Change Email
              </AutoText>
            </Pressable>
          </View>
        )}

        {step === "onboarding" && (
          <View style={styles.form}>
            <AutoText style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              Confirm your name and 10-digit Indian mobile number to finish setup.
            </AutoText>
            <TextInput
              value={onboardName}
              onChangeText={setOnboardName}
              placeholder={fullNamePh}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />
            <TextInput
              value={onboardMobile}
              onChangeText={setOnboardMobile}
              keyboardType="phone-pad"
              placeholder="9876543210"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, tabularNums, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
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
          <AutoText style={[styles.footerCopy, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            Citizen mobile app · Complaints sync securely with department officers on the web portal.
          </AutoText>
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
  backOtpLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 6,
    paddingTop: 4,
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
  footer: {
    borderTopWidth: 1,
    paddingTop: 14,
  },
  footerCopy: {
    fontSize: 12,
    textAlign: "center",
  },
});
