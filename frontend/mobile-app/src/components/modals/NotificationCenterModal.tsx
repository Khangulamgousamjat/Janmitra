import React, { useMemo, useState } from "react";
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
import { ActionButton, EmptyState, FeedbackNotice } from "@/components";
import type {
  PushRegistrationResult,
  StaffAlertCategory,
  StaffNotificationItem,
} from "@/services/pushNotificationService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

type AlertFilter = "ALL" | StaffAlertCategory;

const FILTER_OPTIONS: { key: AlertFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "ASSIGNMENT", label: "Assignments" },
  { key: "SLA_ESCALATION", label: "Escalations" },
  { key: "CLARIFICATION_REPLY", label: "Clarifications" },
];

interface NotificationCenterModalProps {
  visible: boolean;
  items: StaffNotificationItem[];
  registration: PushRegistrationResult | null;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenAlert: (item: StaffNotificationItem) => void;
  onRefreshOutbox?: () => Promise<void>;
}

/**
 * Staff Operational Notification Center (Phase M10 / MOB-16):
 * - Category filter pills (Assignments / Escalations / Clarifications)
 * - Unread count, Mark All Read, tap-to-open allowlisted target tab/case
 * - Displays honest push registration status (never fakes FCM/APNs readiness)
 */
export function NotificationCenterModal({
  visible,
  items,
  registration,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenAlert,
  onRefreshOutbox,
}: NotificationCenterModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [filter, setFilter] = useState<AlertFilter>("ALL");

  const filtered = useMemo(() => {
    if (filter === "ALL") return items;
    return items.filter((item) => item.category === filter);
  }, [items, filter]);

  const unreadCount = useMemo(
    () => items.filter((item) => !item.read).length,
    [items],
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <View style={styles.headerLeft}>
            <Feather name="bell" size={20} color={colors.primary} />
            <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
              Operational Alerts
            </Text>
            {unreadCount > 0 && (
              <View style={[styles.pillBadge, { backgroundColor: colors.statusDanger }]}>
                <Text style={[styles.pillBadgeText, tabularNums]}>{unreadCount}</Text>
              </View>
            )}
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close notification center">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <View style={[styles.filterBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setFilter(opt.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.bgGingerCream,
                      borderColor: active ? colors.primary : colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? "#FFFFFF" : colors.textPrimary,
                      fontSize: 12,
                      fontFamily: resolveFont(fontsLoaded, "latoBold"),
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.toolbar}>
            {unreadCount > 0 && (
              <Pressable onPress={onMarkAllRead} hitSlop={8}>
                <Text style={{ color: colors.primary, fontSize: 12, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                  Mark all read
                </Text>
              </Pressable>
            )}
            {onRefreshOutbox && (
              <Pressable onPress={() => void onRefreshOutbox()} hitSlop={8}>
                <Text style={{ color: colors.textMuted, fontSize: 12, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                  Sync alerts
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.pad}>
          {registration && (
            <FeedbackNotice
              label={
                registration.status === "REGISTERED"
                  ? "Push Alerts Active"
                  : registration.status === "PERMISSION_DENIED"
                    ? "Permission Denied"
                    : "Push Status"
              }
              message={registration.message}
            />
          )}

          {filtered.length === 0 ? (
            <EmptyState
              title="No operational alerts."
              description="Assignments, SLA escalations, and citizen clarification replies appear here. Citizens never receive routine status pushes."
            />
          ) : (
            filtered.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  onMarkRead(item.id);
                  onOpenAlert(item);
                }}
                accessibilityRole="button"
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: item.read ? colors.borderSubtle : colors.primary,
                    borderLeftWidth: item.read ? 1 : 4,
                  },
                ]}
              >
                <View style={styles.rowTop}>
                  <Text style={[styles.catBadge, { color: colors.primary, backgroundColor: colors.bgGingerCream, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {item.category.replace(/_/g, " ")}
                  </Text>
                  <Text style={[styles.sourceText, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {item.source === "PUSH" ? "Live Push" : "Outbox"}
                  </Text>
                </View>

                <Text style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  {item.title}
                </Text>
                <Text style={[styles.body, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  {item.body}
                </Text>
                {item.publicRef && (
                  <Text style={[styles.refText, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Case: {item.publicRef}
                  </Text>
                )}
              </Pressable>
            ))
          )}

          <ActionButton variant="outline" onPress={onClose}>
            Close
          </ActionButton>
        </ScrollView>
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
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 18 },
  pillBadge: { borderRadius: Radii.pill, paddingHorizontal: 7, paddingVertical: 2 },
  pillBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  filterBar: { paddingHorizontal: 12, paddingVertical: 10, gap: 8, borderBottomWidth: 1 },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: { borderRadius: Radii.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  toolbar: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 2 },
  pad: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 6 },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  catBadge: { fontSize: 10, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radii.pill, overflow: "hidden" },
  sourceText: { fontSize: 11 },
  title: { fontSize: 14 },
  body: { fontSize: 13, lineHeight: 19 },
  refText: { fontSize: 12, marginTop: 2 },
});
