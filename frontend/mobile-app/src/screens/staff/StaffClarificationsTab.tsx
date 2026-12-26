import React, { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  EmptyState,
  ErrorState,
  FeedbackNotice,
  SkeletonCard,
} from "@/components";
import {
  staffOpsService,
  type ScopedClarificationThread,
} from "@/services/staffOpsService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface StaffClarificationsTabProps {
  onOpenCase: (publicRef: string) => void;
}

/**
 * Tab 3 — Scoped Clarifications (Phase M9 / MOB-14 / v6.2):
 * Strictly officer-initiated Clarification Request ↔ Citizen Response threads (NEVER free chat!).
 * Non-response NEVER auto-rejects or pauses the official SLA timer.
 */
export function StaffClarificationsTab({ onOpenCase }: StaffClarificationsTabProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [threads, setThreads] = useState<ScopedClarificationThread[]>([]);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffOpsService.fetchClarificationThreads();
      setThreads(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load clarification threads.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void loadThreads()} colors={[colors.primary]} />
      }
    >
      <Text
        style={[
          styles.heading,
          { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
        ]}
      >
        Scoped Clarifications
      </Text>

      <FeedbackNotice
        label="v6.2 SLA Advisory"
        message="Clarifications are strictly officer-initiated (never free chat). Citizen non-response never auto-rejects, closes, or pauses the SLA timer."
      />

      {loading && threads.length === 0 ? (
        <SkeletonCard height={110} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadThreads()} />
      ) : threads.length === 0 ? (
        <EmptyState
          title="No active clarification requests."
          description="Open any grievance from the Queue to request a scoped clarification from the citizen."
        />
      ) : (
        threads.map((thread) => (
          <Pressable
            key={thread.public_reference}
            onPress={() => onOpenCase(thread.public_reference)}
            accessibilityRole="button"
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  {thread.title}
                </Text>
                <Text style={[styles.meta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  {thread.public_reference} · {thread.department_name} · {thread.status.replace(/_/g, " ")}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </View>

            {thread.clarifications.map((c) => {
              const hasResponse = (c.responses?.length ?? 0) > 0;
              return (
                <View
                  key={c.id}
                  style={[styles.clarBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}
                >
                  <Text style={[styles.qText, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Q: {c.question}
                  </Text>
                  <Text
                    style={[
                      styles.statusLine,
                      {
                        color: hasResponse ? colors.statusSuccess : colors.statusWarning,
                        fontFamily: resolveFont(fontsLoaded, "latoBold"),
                      },
                    ]}
                  >
                    {hasResponse ? "Citizen responded" : "Awaiting response — SLA continues"}
                  </Text>
                  {c.responses?.map((resp) => (
                    <Text key={resp.id} style={[styles.aText, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      A: {resp.response_text}
                    </Text>
                  ))}
                </View>
              );
            })}
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 14, gap: 12, paddingBottom: 28 },
  flex: { flex: 1 },
  heading: { fontSize: 20 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 10 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 15 },
  meta: { fontSize: 11, marginTop: 2 },
  clarBox: { borderRadius: Radii.md, borderWidth: 1, padding: 10, gap: 4 },
  qText: { fontSize: 13, lineHeight: 19 },
  statusLine: { fontSize: 11 },
  aText: { fontSize: 13, lineHeight: 19 },
});
