import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { validatePasswordPolicy, type AuthUser } from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import { PasswordInput } from "@/components/inputs/PasswordInput";
import { useToast } from "@/components/notification/BrandToast";
import { AutoText } from "@/components/ui/AutoText";
import { authService } from "@/services/authService";
import { NetworkService } from "@/services/networkService";
import { Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

interface ChangePasswordModalProps {
  visible: boolean;
  user: Pick<AuthUser, "display_name" | "email_masked" | "email"> | null;
  onClose: () => void;
  onChanged?: (revokedOthers: number) => void;
}

/**
 * In-Dashboard "Change My Password" Anytime (MOB-R05 — ALL 4 Login Roles!).
 * - Never trims passwords.
 * - Requires NetworkService.requireOnline() before submission.
 * - Clears all 3 password states immediately on close or success.
 */
export function ChangePasswordModal({
  visible,
  user,
  onClose,
  onChanged,
}: ChangePasswordModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const resetAndClose = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    setError(null);
    try {
      NetworkService.requireOnline("change your password");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connect to the internet first.";
      setError(msg);
      throw err;
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      const msg = "Please fill in all password fields.";
      setError(msg);
      throw new Error(msg);
    }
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
      const res = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
        revoke_other_sessions: revokeOthers,
      });
      const revoked = res.data?.revoked_other_sessions ?? 0;
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("success", "Password updated successfully.");
      onChanged?.(revoked);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update password.";
      setError(msg);
      throw err;
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={resetAndClose}>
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
              Change My Password
            </AutoText>
            <Pressable
              onPress={resetAndClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close password modal"
            >
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {user && (
              <View
                style={[
                  styles.userCard,
                  { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
                ]}
              >
                <Text
                  style={[
                    styles.userName,
                    { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                  ]}
                >
                  {user.display_name}
                </Text>
                <Text
                  style={[
                    styles.userEmail,
                    { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  {user.email ?? user.email_masked}
                </Text>
              </View>
            )}

            <AutoText
              style={[
                styles.hint,
                { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
              ]}
            >
              Use at least 8 characters with uppercase, lowercase, and a number. Leading or
              trailing spaces are preserved exactly as typed.
            </AutoText>

            <PasswordInput
              label="Current Password"
              textContentType="password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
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

            <Pressable
              onPress={() => setRevokeOthers((prev) => !prev)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: revokeOthers }}
              style={styles.checkboxRow}
            >
              <Feather
                name={revokeOthers ? "check-square" : "square"}
                size={18}
                color={revokeOthers ? colors.primary : colors.textMuted}
              />
              <AutoText
                style={[
                  styles.checkboxLabel,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                ]}
              >
                Sign out my other active devices
              </AutoText>
            </Pressable>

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

            <View style={styles.actions}>
              <ActionButton variant="outline" size="sm" onPress={resetAndClose}>
                Cancel
              </ActionButton>
              <ActionButton size="sm" onAction={handleSubmit}>
                UPDATE PASSWORD
              </ActionButton>
            </View>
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
  userCard: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 2,
  },
  userName: {
    fontSize: 14,
  },
  userEmail: {
    fontSize: 12,
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  checkboxLabel: {
    fontSize: 14,
    flex: 1,
  },
  error: {
    fontSize: 12,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    paddingTop: 6,
  },
});
