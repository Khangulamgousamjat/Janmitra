import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { OtpCodeInput } from "@/components/inputs/OtpCodeInput";
import { useToast } from "@/components/notification/BrandToast";
import { AutoText, useAutoTranslate } from "@/components/ui/AutoText";
import { authService } from "@/services/authService";
import { Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

interface DeleteAccountOtpModalProps {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * Citizen-Only Account Deletion Modal (MOB-R07 / v5.7):
 * - Mandatory immediate Email OTP right before confirmation.
 * - Retains official grievance & audit history per policy (anonymises identity).
 */
export function DeleteAccountOtpModal({
  visible,
  onClose,
  onDeleted,
}: DeleteAccountOtpModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const [step, setStep] = useState<"confirm" | "otp">("confirm");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reasonPh = useAutoTranslate("Optional reason for leaving…");

  const handleClose = () => {
    setStep("confirm");
    setReason("");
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
            { backgroundColor: colors.surface, borderColor: colors.statusDangerBorder },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Feather name="trash-2" size={18} color={colors.statusDanger} />
              <AutoText
                style={[
                  styles.title,
                  { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                ]}
              >
                Delete Citizen Account
              </AutoText>
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close delete account modal"
            >
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <View
              style={[
                styles.notice,
                { backgroundColor: colors.statusDangerBg, borderColor: colors.statusDangerBorder },
              ]}
            >
              <AutoText
                style={[
                  styles.noticeText,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                ]}
              >
                Deleting your account anonymises your personal profile and signs you out of all
                devices. Official grievance and audit history is retained per government record
                policy.
              </AutoText>
            </View>

            {step === "confirm" ? (
              <>
                <TextInput
                  value={reason}
                  onChangeText={setReason}
                  placeholder={reasonPh}
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    {
                      borderColor: colors.borderStrong,
                      color: colors.textPrimary,
                      fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                    },
                  ]}
                />
                {error ? (
                  <Text style={[styles.error, { color: colors.statusDanger }]}>{error}</Text>
                ) : null}
                <ActionButton
                  variant="destructive"
                  onAction={async () => {
                    setError(null);
                    try {
                      const res = await authService.requestDeleteAccountOtp();
                      setMaskedEmail(res.data?.email_masked ?? "your email");
                      setCooldown(res.data?.resend_cooldown_seconds ?? 60);
                      setStep("otp");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not send deletion OTP.");
                      throw err;
                    }
                  }}
                >
                  Send Deletion OTP
                </ActionButton>
              </>
            ) : (
              <OtpCodeInput
                maskedEmail={maskedEmail}
                initialCooldown={cooldown}
                submitLabel="Confirm Permanent Deletion"
                error={error}
                onSubmit={async (otp) => {
                  setError(null);
                  try {
                    await authService.confirmDeleteAccount({ otp, reason });
                    showToast("info", "Account deactivated and personal details removed.");
                    handleClose();
                    onDeleted();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not delete account.");
                    throw err;
                  }
                }}
                onResend={async () => {
                  const res = await authService.requestDeleteAccountOtp();
                  return res.data?.resend_cooldown_seconds ?? 60;
                }}
              />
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
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 17,
  },
  body: {
    gap: 12,
  },
  notice: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 19,
  },
  input: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  error: {
    fontSize: 12,
    fontWeight: "700",
  },
});
