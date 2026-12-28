import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton, AutoText, ScreenContainer, useToast } from "@/components";
import { authService } from "@/services/authService";
import { Elevations, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface EmailVerifyRecoveryScreenProps {
  email: string;
  maskedEmail: string;
  initialCooldown?: number;
  onVerified: () => void;
  onBackToLogin: () => void;
}

/** Recovery screen for unverified Citizen emails (masked email + resend cooldown + manual check). */
export function EmailVerifyRecoveryScreen({
  email,
  maskedEmail,
  initialCooldown = 60,
  onVerified,
  onBackToLogin,
}: EmailVerifyRecoveryScreenProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const [cooldown, setCooldown] = useState(initialCooldown);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  return (
    <ScreenContainer>
      <View
        style={[
          styles.card,
          Elevations.md,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Feather name="mail" size={32} color={colors.primary} />
        <AutoText
          style={[
            styles.title,
            { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
          ]}
        >
          Email Verification Needed
        </AutoText>
        <AutoText
          style={[
            styles.copy,
            { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
          ]}
        >
          {`We sent a verification code to ${maskedEmail}. Verify your email before signing in.`}
        </AutoText>

        <ActionButton showArrow onPress={onVerified}>
          I&apos;ve Verified My Email
        </ActionButton>

        <ActionButton
          variant="outline"
          disabled={cooldown > 0}
          onAction={async () => {
            try {
              const res = await authService.resendOtp({ email, purpose: "SIGNUP" });
              setCooldown(res.data?.resend_cooldown_seconds ?? 60);
              showToast("info", "Verification code resent.");
            } catch (err) {
              showToast("error", err instanceof Error ? err.message : "Could not resend OTP.");
              throw err;
            }
          }}
        >
          <Text
            style={[
              styles.resendText,
              tabularNums,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend Verification OTP"}
          </Text>
        </ActionButton>

        <ActionButton variant="ghost" onPress={onBackToLogin}>
          Back to Login
        </ActionButton>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 14,
  },
  title: {
    fontSize: 20,
    textAlign: "center",
  },
  copy: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  resendText: {
    fontSize: 14,
  },
});
