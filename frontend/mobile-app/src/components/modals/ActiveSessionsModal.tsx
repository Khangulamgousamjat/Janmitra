import React, { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { normalizeTimestamp, type ActiveSession } from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import { useToast } from "@/components/notification/BrandToast";
import { ErrorState, SkeletonCard } from "@/components/state/DefensiveStates";
import { AutoText } from "@/components/ui/AutoText";
import { authService } from "@/services/authService";
import { Elevations, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface ActiveSessionsModalProps {
  visible: boolean;
  onClose: () => void;
}

/** Multi-device Active Sessions list & revoke modal (v7.7 §7). */
export function ActiveSessionsModal({ visible, onClose }: ActiveSessionsModalProps) {
  const { colors, locale, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authService.listActiveSessions();
      setSessions(res.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load active sessions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      void loadSessions();
    }
  }, [visible, loadSessions]);

  const otherCount = sessions.filter((s) => !s.is_current).length;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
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
              Active Sessions &amp; Devices
            </AutoText>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close active sessions modal"
            >
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {otherCount > 0 && (
            <ActionButton
              variant="outline"
              size="sm"
              style={styles.revokeAllBtn}
              onAction={async () => {
                try {
                  const res = await authService.revokeOtherSessions();
                  showToast("success", `Signed out ${res.data?.revoked_count ?? 0} other device(s).`);
                  await loadSessions();
                } catch (err) {
                  showToast("error", err instanceof Error ? err.message : "Could not revoke sessions.");
                  throw err;
                }
              }}
            >
              {`Sign out other devices (${otherCount})`}
            </ActionButton>
          )}

          <ScrollView contentContainerStyle={styles.list}>
            {loading ? (
              <SkeletonCard height={68} />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void loadSessions()} />
            ) : sessions.length === 0 ? (
              <AutoText
                style={[
                  styles.empty,
                  { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                ]}
              >
                No active sessions found.
              </AutoText>
            ) : (
              sessions.map((sess) => (
                <View
                  key={sess.id}
                  style={[
                    styles.row,
                    { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle },
                  ]}
                >
                  <View style={styles.rowInfo}>
                    <View style={styles.deviceLine}>
                      <Feather name="smartphone" size={16} color={colors.primary} />
                      <Text
                        style={[
                          styles.deviceName,
                          { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                        ]}
                        numberOfLines={1}
                      >
                        {sess.device_label}
                      </Text>
                      {sess.is_current && (
                        <View
                          style={[
                            styles.badge,
                            { backgroundColor: colors.statusSuccessBg },
                          ]}
                        >
                          <AutoText
                            style={[
                              styles.badgeText,
                              { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                            ]}
                          >
                            Current
                          </AutoText>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.meta,
                        tabularNums,
                        { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                      ]}
                    >
                      <AutoText>Last active:</AutoText> {normalizeTimestamp(sess.last_active_at, locale).display}
                    </Text>
                  </View>

                  {!sess.is_current && (
                    <ActionButton
                      variant="destructive"
                      size="sm"
                      onAction={async () => {
                        try {
                          await authService.revokeSession(sess.id);
                          showToast("success", "Session revoked.");
                          await loadSessions();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Could not revoke session.");
                          throw err;
                        }
                      }}
                    >
                      Revoke
                    </ActionButton>
                  )}
                </View>
              ))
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
    maxHeight: "82%",
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 18,
  },
  revokeAllBtn: {
    alignSelf: "flex-start",
  },
  list: {
    gap: 10,
  },
  empty: {
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  rowInfo: {
    flex: 1,
    gap: 4,
  },
  deviceLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  deviceName: {
    fontSize: 14,
  },
  badge: {
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
  },
  meta: {
    fontSize: 12,
  },
});
