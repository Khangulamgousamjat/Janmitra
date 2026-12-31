import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface OtpCodeInputProps {
  maskedEmail: string;
  initialCooldown?: number;
  lockoutSeconds?: number;
  submitLabel: string;
  error?: string | null;
  onSubmit: (otp: string) => Promise<void>;
  onResend: () => Promise<number>;
  onResendSuccess?: () => void;
}

function fmtMmSs(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Shared 6-digit single-use Email OTP input (number-pad, oneTimeCode).
 * Displays tabular-nums resend cooldown timer, 120s lockout timer, & catches resend errors cleanly.
 */
export function OtpCodeInput({
  maskedEmail,
  initialCooldown = 60,
  lockoutSeconds = 0,
  submitLabel,
  error,
  onSubmit,
  onResend,
  onResendSuccess,
}: OtpCodeInputProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const isLocked = lockoutSeconds > 0;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0 || resending || isLocked) return;
    setResending(true);
    setResendError(null);
    setResendNotice(null);
    try {
      const next = await onResend();
      setCooldown(next);
      setOtp("");
      onResendSuccess?.();
      setResendNotice("A new 6-digit verification code has been sent.");
    } catch (err) {
      setResendError(
        err instanceof Error ? err.message : "Could not resend OTP right now. Please retry.",
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.infoBox,
          { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
        ]}
      >
        <Feather name="mail" size={18} color={colors.primary} />
        <Text
          style={[
            styles.infoText,
            { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
          ]}
        >
          Enter the 6-digit code sent to{" "}
          <Text style={{ color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
            {maskedEmail}
          </Text>
          .
        </Text>
      </View>

      <View style={styles.fieldWrap}>
        <Text
          style={[
            styles.label,
            { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          6-Digit Email OTP
        </Text>
        <TextInput
          value={otp}
          editable={!isLocked}
          onChangeText={(val) => setOtp(val.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={6}
          placeholder="000000"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.otpInput,
            tabularNums,
            {
              backgroundColor: colors.surface,
              borderColor: error || isLocked ? colors.statusDanger : colors.borderStrong,
              color: colors.textPrimary,
              opacity: isLocked ? 0.6 : 1,
              fontFamily: resolveFont(fontsLoaded, "manropeExtraBold"),
            },
          ]}
        />
        {isLocked ? (
          <Text
            accessibilityRole="alert"
            style={[
              styles.error,
              tabularNums,
              { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {`Too many failed attempts — try again in ${fmtMmSs(lockoutSeconds)}`}
          </Text>
        ) : error ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[
              styles.error,
              { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {error}
          </Text>
        ) : null}
      </View>

      <ActionButton
        disabled={otp.length !== 6 || isLocked}
        onAction={async () => {
          await onSubmit(otp);
        }}
      >
        {submitLabel}
      </ActionButton>

      <View style={styles.resendWrap}>
        <Pressable
          onPress={() => void handleResend()}
          disabled={cooldown > 0 || resending || isLocked}
          hitSlop={10}
          accessibilityRole="button"
          style={styles.resendBtn}
        >
          <Feather
            name="refresh-cw"
            size={14}
            color={cooldown > 0 || isLocked ? colors.textMuted : colors.primary}
          />
          <Text
            style={[
              styles.resendText,
              tabularNums,
              {
                color: cooldown > 0 || isLocked ? colors.textMuted : colors.primary,
                fontFamily: resolveFont(fontsLoaded, "latoBold"),
              },
            ]}
          >
            {isLocked
              ? `Locked (${fmtMmSs(lockoutSeconds)})`
              : resending
                ? "Sending…"
                : cooldown > 0
                  ? `Resend OTP in ${cooldown}s`
                  : "Resend OTP"}
          </Text>
        </Pressable>
        {resendNotice ? (
          <Text
            style={[
              styles.resendMsg,
              { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {resendNotice}
          </Text>
        ) : null}
        {resendError ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[
              styles.resendMsg,
              { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {resendError}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  fieldWrap: {
    gap: 6,
  },
  label: {
    fontSize: 13,
  },
  otpInput: {
    minHeight: 52,
    borderRadius: Radii.md,
    borderWidth: 1,
    textAlign: "center",
    fontSize: 24,
    letterSpacing: 10,
    paddingHorizontal: 14,
  },
  error: {
    fontSize: 12,
  },
  resendWrap: {
    alignItems: "center",
    gap: 6,
  },
  resendBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  resendText: {
    fontSize: 13,
  },
  resendMsg: {
    fontSize: 12,
    textAlign: "center",
  },
});
