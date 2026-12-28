import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { isValidEmail, validatePasswordPolicy } from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import { OtpCodeInput } from "@/components/inputs/OtpCodeInput";
import { PasswordInput } from "@/components/inputs/PasswordInput";
import { useToast } from "@/components/notification/BrandToast";
import { AutoText } from "@/components/ui/AutoText";
import { authService } from "@/services/authService";
import { Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

interface ForgotPasswordModalProps {
  visible: boolean;
  initialEmail?: string;
  title?: string;
  onClose: () => void;
}

/** Citizen Forgot Password OTP modal. */
export function ForgotPasswordModal({
  visible,
  initialEmail = "",
  title = "Reset Your Password",
  onClose,
}: ForgotPasswordModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState(initialEmail);
  const [cooldown, setCooldown] = useState(60);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStep("email");
      setEmail(initialEmail);
      setNewPassword("");
      setConfirmPassword("");
      setError(null);
    }
  }, [visible, initialEmail]);

  const handleClose = () => {
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            Elevations.lg,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.header}>
            <AutoText
              style={[
                styles.title,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
              ]}
            >
              {title}
            </AutoText>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close reset password modal"
            >
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {step === "email" ? (
              <>
                <AutoText
                  style={[
                    styles.hint,
                    { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  Enter your registered email address to receive a one-time reset code.
                </AutoText>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  placeholder="you@example.com"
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
                {error ? (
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
                <ActionButton
                  onAction={async () => {
                    setError(null);
                    if (!isValidEmail(email)) {
                      const msg = "Enter a valid email address.";
                      setError(msg);
                      throw new Error(msg);
                    }
                    try {
                      const res = await authService.forgotPassword(email.trim().toLowerCase());
                      setCooldown(res.data?.resend_cooldown_seconds ?? 60);
                      setStep("reset");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not send reset OTP.");
                      throw err;
                    }
                  }}
                >
                  Send Reset OTP
                </ActionButton>
              </>
            ) : (
              <>
                <PasswordInput
                  label="New Password"
                  textContentType="newPassword"
                  value={newPassword}
                  onChangeText={setNewPassword}
                />
                <PasswordInput
                  label="Confirm New Password"
                  textContentType="newPassword"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
                <AutoText
                  style={[
                    styles.hint,
                    { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  Use 8+ characters with uppercase, lowercase, and a number.
                </AutoText>
                <OtpCodeInput
                  maskedEmail={email.trim().toLowerCase()}
                  initialCooldown={cooldown}
                  submitLabel="Reset Password"
                  error={error}
                  onSubmit={async (otp) => {
                    setError(null);
                    if (newPassword !== confirmPassword) {
                      const msg = "New password and confirm password do not match.";
                      setError(msg);
                      throw new Error(msg);
                    }
                    const policyErr = validatePasswordPolicy(newPassword);
                    if (policyErr) {
                      setError(policyErr);
                      throw new Error(policyErr);
                    }
                    try {
                      await authService.resetPassword({
                        email: email.trim().toLowerCase(),
                        otp,
                        new_password: newPassword,
                        confirm_password: confirmPassword,
                      });
                      showToast("success", "Password reset successfully. Please sign in.");
                      handleClose();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Reset failed.");
                      throw err;
                    }
                  }}
                  onResend={async () => {
                    const res = await authService.resendOtp({
                      email: email.trim().toLowerCase(),
                      purpose: "PASSWORD_RESET",
                    });
                    return res.data?.resend_cooldown_seconds ?? 60;
                  }}
                />
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(43, 24, 27, 0.45)",
    justifyContent: "center",
    padding: 18,
  },
  card: {
    maxHeight: "90%",
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
  },
  body: {
    gap: 12,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  input: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  error: {
    fontSize: 12,
  },
});
