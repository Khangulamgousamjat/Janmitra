import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { AuthUser } from "@janmitra/shared";
import {
  ActionButton,
  ForgotPasswordModal,
  JanMitraLogo,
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

interface StaffLoginScreenProps {
  onSignedIn: (user: AuthUser) => void;
  onSwitchToCitizenLogin: () => void;
}

/**
 * Door 2 — Unified Staff & Admin Login (MOB-R02 / MOB-R03 / SEC-16):
 * - Shared by district_municipal_admin, state_admin & developer_main_admin.
 * - ZERO public signup link, ZERO role-selector dropdown, ZERO hardcoded demo passwords!
 * - Mandatory single-use 6-digit Email OTP MFA on EVERY login.
 * - Live tabular-nums mm:ss lockout countdown when server returns 423.
 */
export function StaffLoginScreen({
  onSignedIn,
  onSwitchToCitizenLogin,
}: StaffLoginScreenProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [step, setStep] = useState<"credentials" | "mfa">("credentials");
  const [officialEmail, setOfficialEmail] = useState("");
  const [password, setPassword] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleCredentials = async () => {
    if (lockoutSeconds > 0) return;
    setError(null);
    if (!officialEmail.trim() || !password) {
      const msg = "Enter your official email and password.";
      setError(msg);
      throw new Error(msg);
    }

    try {
      const cleanEmail = officialEmail.trim().toLowerCase();
      const res = await authService.loginWithPassword(
        {
          identifier: cleanEmail,
          password,
          door: "staff",
        },
        captchaToken,
      );
      if (res.data?.mfa_required) {
        setPassword("");
        setMaskedEmail(res.data.email_masked ?? cleanEmail);
        setCooldown(res.data.resend_cooldown_seconds ?? 60);
        setStep("mfa");
        showToast("info", "Enter the 6-digit MFA code sent to your official email.");
      }
    } catch (err) {
      if (err instanceof MobileApiError && err.statusCode === 423) {
        const dataRetry =
          err.data && typeof err.data === "object" && "retry_after_seconds" in err.data
            ? Number((err.data as { retry_after_seconds?: unknown }).retry_after_seconds)
            : NaN;
        setLockoutSeconds(Number.isFinite(dataRetry) && dataRetry > 0 ? Math.ceil(dataRetry) : 300);
      }
      setError(err instanceof Error ? err.message : "Authentication failed.");
      setCaptchaReset((v) => v + 1);
      throw err;
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.crestWrap}>
        <JanMitraLogo variant="crest" size={44} />
      </View>

      <View
        style={[
          styles.card,
          Elevations.md,
          { backgroundColor: colors.surface, borderColor: colors.primary },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={[styles.iconBox, { backgroundColor: colors.primary }]}>
            <Feather name="shield" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.titleCol}>
            <Text
              style={[
                styles.eyebrow,
                { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              AUTHORISED OFFICIALS ONLY
            </Text>
            <Text
              style={[
                styles.title,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
              ]}
            >
              Staff / Admin Login
            </Text>
          </View>
        </View>

        <Text
          style={[
            styles.note,
            { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
          ]}
        >
          Authorised accounts only. Contact your State Admin or Developer Main Admin for access.
          Your workspace is assigned automatically after mandatory Email OTP verification.
        </Text>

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

        {step === "credentials" ? (
          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                Official Email
              </Text>
              <TextInput
                value={officialEmail}
                onChangeText={setOfficialEmail}
                editable={lockoutSeconds === 0}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                placeholder="officer@gov.in"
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
              editable={lockoutSeconds === 0}
              textContentType="password"
              value={password}
              onChangeText={setPassword}
            />

            <Pressable onPress={() => setForgotOpen(true)} hitSlop={8} style={styles.forgotLink}>
              <Text style={[styles.forgotText, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                Forgot Password?
              </Text>
            </Pressable>

            {error && lockoutSeconds === 0 ? (
              <Text accessibilityLiveRegion="polite" style={[styles.alertText, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                {error}
              </Text>
            ) : null}

            <TurnstileWidgetNative
              action="login_staff"
              onVerify={setCaptchaToken}
              resetSignal={captchaReset}
            />

            <ActionButton disabled={lockoutSeconds > 0} showArrow onAction={handleCredentials}>
              Continue to Email OTP
            </ActionButton>
          </View>
        ) : (
          <View style={styles.form}>
            <Pressable
              onPress={() => {
                setStep("credentials");
                setError(null);
              }}
              hitSlop={8}
              style={styles.backBtn}
            >
              <Feather name="arrow-left" size={16} color={colors.primary} />
              <Text style={[styles.backText, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                Back to Credentials
              </Text>
            </Pressable>

            <OtpCodeInput
              maskedEmail={maskedEmail}
              initialCooldown={cooldown}
              submitLabel="Verify & Sign In"
              error={error}
              onSubmit={async (otp) => {
                setError(null);
                try {
                  const res = await authService.verifyOtp({
                    email: officialEmail.trim().toLowerCase(),
                    purpose: "STAFF_LOGIN_MFA",
                    otp,
                  });
                  if (res.data?.user) {
                    showToast("success", "Official session verified.");
                    onSignedIn(res.data.user);
                  }
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Invalid MFA code.");
                  throw err;
                }
              }}
              onResend={async () => {
                const res = await authService.resendOtp({
                  email: officialEmail.trim().toLowerCase(),
                  purpose: "STAFF_LOGIN_MFA",
                });
                return res.data?.resend_cooldown_seconds ?? 60;
              }}
            />
          </View>
        )}

        <View style={[styles.footer, { borderTopColor: colors.borderSubtle }]}>
          <Text style={[styles.footerCopy, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            Citizen filing a complaint?
          </Text>
          <Pressable onPress={onSwitchToCitizenLogin} hitSlop={8}>
            <Text style={[styles.footerLink, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
              Citizen Login
            </Text>
          </Pressable>
        </View>
      </View>

      <ForgotPasswordModal
        visible={forgotOpen}
        title="Reset Official Password"
        initialEmail={officialEmail.trim()}
        onClose={() => setForgotOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  crestWrap: {
    alignItems: "center",
    marginBottom: 8,
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 20,
    gap: 14,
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
    letterSpacing: 1.0,
  },
  title: {
    fontSize: 22,
  },
  note: {
    fontSize: 12,
    lineHeight: 18,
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
  forgotLink: {
    alignSelf: "flex-end",
  },
  forgotText: {
    fontSize: 13,
    textDecorationLine: "underline",
  },
  alertBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
  },
  alertText: {
    fontSize: 13,
    flexShrink: 1,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  backText: {
    fontSize: 13,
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
