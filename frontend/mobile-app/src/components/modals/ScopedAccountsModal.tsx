import React, { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import type { AuthUser } from "@janmitra/shared";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  FeedbackNotice,
  PermissionDeniedState,
  SkeletonCard,
  useToast,
} from "@/components";
import {
  staffOpsService,
  type ManagedGlobalUserItem,
  type ManagedLocalAdminItem,
} from "@/services/staffOpsService";
import { Radii, resolveFont, useAppTheme } from "@/theme";

interface ScopedAccountsModalProps {
  visible: boolean;
  user: AuthUser;
  permissions: string[];
  onClose: () => void;
}

/**
 * Strictly Role-Scoped Account Management (Phase M9):
 * - developer_main_admin: global read-only account directory summary
 * - state_admin (account.district.manage): District/Municipal Admins status toggle (Active / Blocked)
 * - local admin without permission: PermissionDeniedState (never logs user out!)
 */
export function ScopedAccountsModal({
  visible,
  user,
  permissions,
  onClose,
}: ScopedAccountsModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const isMain = user.role === "developer_main_admin";
  const isState =
    user.role === "state_admin" || permissions.includes("account.district.manage");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localAdmins, setLocalAdmins] = useState<ManagedLocalAdminItem[]>([]);
  const [globalUsers, setGlobalUsers] = useState<ManagedGlobalUserItem[]>([]);

  const loadAccounts = useCallback(async () => {
    if (!isMain && !isState) return;
    setLoading(true);
    setError(null);
    try {
      if (isMain) {
        const res = await staffOpsService.fetchGlobalUsers();
        setGlobalUsers(res.data?.items ?? []);
      } else if (isState) {
        const res = await staffOpsService.fetchLocalAdmins();
        setLocalAdmins(res.data?.items ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load accounts.");
    } finally {
      setLoading(false);
    }
  }, [isMain, isState]);

  useEffect(() => {
    if (visible && (isMain || isState)) {
      void loadAccounts();
    }
  }, [visible, isMain, isState, loadAccounts]);

  const toggleLocalStatus = async (item: ManagedLocalAdminItem) => {
    const next = item.account_status === "ACTIVE" ? "BLOCKED" : "ACTIVE";
    try {
      await staffOpsService.updateLocalAdminStatus(item.id, next);
      showToast("success", `${item.display_name} set to ${next}.`);
      await loadAccounts();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Status update failed.");
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
            {isMain ? "Global Accounts Directory" : "Local Admin Accounts"}
          </Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close accounts manager">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        {!isMain && !isState ? (
          <View style={styles.pad}>
            <PermissionDeniedState message="Account management is restricted to State Admin and Developer Main Admin." />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.pad}>
            <FeedbackNotice
              label="Strict Scope Boundary"
              message={
                isMain
                  ? "Developer Main Admin global directory (full RBAC overrides & role changes live on Web Admin console)."
                  : "State Admin can manage District / Municipal Admin accounts only — state and main admin accounts remain protected."
              }
            />

            {loading ? (
              <SkeletonCard height={100} />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void loadAccounts()} />
            ) : isMain ? (
              globalUsers.length === 0 ? (
                <EmptyState title="No users found." description="Directory is empty." />
              ) : (
                globalUsers.map((u) => (
                  <View key={u.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                    <Text style={[styles.name, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      {u.display_name}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      {u.email} · {u.role_code} · {u.account_status}
                      {u.override_count > 0 ? ` · ${u.override_count} override(s)` : ""}
                    </Text>
                  </View>
                ))
              )
            ) : localAdmins.length === 0 ? (
              <EmptyState title="No local admins found." description="Create local admin accounts from the Web State Admin portal." />
            ) : (
              localAdmins.map((a) => (
                <View key={a.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.name, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {a.display_name} {a.is_lead ? "(Lead)" : "(Worker)"}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {a.email} · {a.account_status}
                  </Text>
                  <ActionButton
                    variant={a.account_status === "ACTIVE" ? "outline" : "primary"}
                    size="sm"
                    onAction={() => toggleLocalStatus(a)}
                  >
                    {a.account_status === "ACTIVE" ? "Block Account" : "Reactivate Account"}
                  </ActionButton>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18 },
  pad: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 6 },
  name: { fontSize: 14 },
  meta: { fontSize: 12, lineHeight: 17 },
});
