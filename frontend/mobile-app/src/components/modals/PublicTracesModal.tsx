import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { CopyableIdPill } from "@/components/inputs/CopyableIdPill";
import { EmptyState, ErrorState, FeedbackNotice } from "@/components/state/DefensiveStates";
import { AutoText } from "@/components/ui/AutoText";
import {
  publicService,
  type PublicTraceDetail,
  type PublicTraceSummary,
} from "@/services/publicService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface PublicTracesModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Citizen-safe, zero-login Public Live AI Traces Viewer (mirrors Web /traces).
 * Calls GET /api/v1/public/traces and /traces/{run_id} ONLY — zero admin endpoints,
 * zero citizen PII, sensitive case text redacted, solid opaque 4-theme UI.
 */
export function PublicTracesModal({ visible, onClose }: PublicTracesModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<PublicTraceSummary[]>([]);
  const [obsConfigured, setObsConfigured] = useState(false);
  const [obsMessage, setObsMessage] = useState("Observability not configured");
  const [privacyPolicy, setPrivacyPolicy] = useState(
    "Zero citizen PII exposed. Sensitive and identity-hidden case text is redacted.",
  );
  const [selected, setSelected] = useState<PublicTraceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const feed = await publicService.fetchPublicTraces(20);
      setItems(feed.items ?? []);
      setObsConfigured(Boolean(feed.observability_configured));
      setObsMessage(feed.observability_message || "Observability not configured");
      if (feed.privacy_policy) setPrivacyPolicy(feed.privacy_policy);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load public AI traces.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setSelected(null);
      void loadFeed();
    }
  }, [visible, loadFeed]);

  const openRun = async (runId: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const detail = await publicService.fetchPublicTraceDetail(runId);
      setSelected(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load trace detail.");
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={["top", "bottom"]} style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View
          style={[
            styles.header,
            { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.headerLeft}>
            {selected && (
              <Pressable
                onPress={() => setSelected(null)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Back to trace list"
              >
                <Feather name="arrow-left" size={20} color={colors.textPrimary} />
              </Pressable>
            )}
            <AutoText
              style={[
                styles.headerTitle,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
              ]}
            >
              {selected ? "Redacted Trace Detail" : "Live AI Traces"}
            </AutoText>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close live AI traces"
          >
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {/* Honest Observability + Zero-PII Privacy Strip */}
          <View
            style={[
              styles.banner,
              {
                backgroundColor: obsConfigured ? colors.statusSuccessBg : colors.statusWarningBg,
                borderColor: obsConfigured ? colors.statusSuccessBorder : colors.statusWarningBorder,
              },
            ]}
          >
            <Feather
              name="activity"
              size={14}
              color={obsConfigured ? colors.statusSuccess : colors.statusWarning}
            />
            <AutoText
              style={[
                styles.bannerText,
                {
                  color: obsConfigured ? colors.statusSuccess : colors.statusWarning,
                  fontFamily: resolveFont(fontsLoaded, "latoBold"),
                },
              ]}
            >
              {obsMessage}
            </AutoText>
          </View>

          <View
            style={[
              styles.banner,
              { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
            ]}
          >
            <Feather name="shield" size={14} color={colors.primary} />
            <AutoText
              style={[
                styles.bannerText,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
              ]}
            >
              {privacyPolicy}
            </AutoText>
          </View>

          {loading || detailLoading ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                  alignItems: "center",
                  paddingVertical: 28,
                },
              ]}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <AutoText
                style={[
                  styles.metaBold,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                Loading live AI traces…
              </AutoText>
              <AutoText
                style={[
                  styles.meta,
                  {
                    color: colors.textMuted,
                    textAlign: "center",
                    fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  },
                ]}
              >
                Connecting securely to server. First request may take a few seconds while the server wakes up.
              </AutoText>
            </View>
          ) : error ? (
            <ErrorState
              message={error}
              onRetry={() => (selected ? void openRun(selected.id) : void loadFeed())}
            />
          ) : selected ? (
            <View style={styles.detailWrap}>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}
              >
                <View style={styles.rowBetween}>
                  {selected.grievance_public_reference ? (
                    <CopyableIdPill value={selected.grievance_public_reference} />
                  ) : (
                    <Text
                      style={[
                        styles.metaBold,
                        { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                    >
                      Run {selected.id.slice(0, 8)}
                    </Text>
                  )}
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor: colors.bgGingerCream,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                    >
                      {selected.status}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.meta,
                    { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  {selected.provider} · {selected.model}
                </Text>

                {selected.redacted_for_privacy && (
                  <View
                    style={[
                      styles.pill,
                      {
                        alignSelf: "flex-start",
                        backgroundColor: colors.statusDangerBg,
                        borderColor: colors.statusDangerBorder,
                      },
                    ]}
                  >
                    <AutoText
                      style={[
                        styles.pillText,
                        { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                    >
                      Sensitive Content Redacted
                    </AutoText>
                  </View>
                )}

                {selected.trace_url ? (
                  <ActionButton
                    variant="outline"
                    size="sm"
                    onPress={() => void Linking.openURL(selected.trace_url!)}
                  >
                    Open Langfuse Dashboard
                  </ActionButton>
                ) : null}
              </View>

              <FeedbackNotice
                label="Advisory Only — Not Verified Fact"
                message={
                  selected.verification_disclaimer ||
                  "AI summaries, scores, and precedents require human verification."
                }
              />

              {/* 5-Stage Pipeline Flow */}
              {(selected.pipeline_flow?.length ?? 0) > 0 && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <AutoText
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    5-Stage Agentic Pipeline
                  </AutoText>
                  {selected.pipeline_flow!.map((st) => (
                    <View
                      key={`${st.stage}-${st.key}`}
                      style={[
                        styles.innerRow,
                        { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text
                          style={[
                            styles.metaBold,
                            { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                          ]}
                        >
                          {st.stage}. {st.title}
                        </Text>
                        <Text
                          style={[
                            styles.smallTag,
                            tabularNums,
                            { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                          ]}
                        >
                          {st.status}
                          {typeof st.confidence === "number"
                            ? ` · ${Math.round(st.confidence * 100)}%`
                            : ""}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.meta,
                          { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                        ]}
                      >
                        {st.summary}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Inter-Agent Handoffs */}
              {(selected.handoff_chain?.length ?? 0) > 0 && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <AutoText
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    Inter-Agent Handoff Chain
                  </AutoText>
                  {selected.handoff_chain!.map((h) => (
                    <View
                      key={h.seq}
                      style={[
                        styles.innerRow,
                        { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle },
                      ]}
                    >
                      <Text
                        style={[
                          styles.metaBold,
                          { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                        ]}
                      >
                        {h.seq}. {h.from_agent} → {h.to_agent}
                      </Text>
                      <Text
                        style={[
                          styles.meta,
                          { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                        ]}
                      >
                        {h.decision_note}
                      </Text>
                      {(h.rule_ids?.length ?? 0) > 0 && (
                        <Text
                          style={[
                            styles.smallTag,
                            { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                          ]}
                        >
                          Rules: {h.rule_ids.join(", ")}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}

              {/* Holistic Priority & Responsible AI Guardrails */}
              {selected.holistic_priority && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <AutoText
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    Holistic Priority (0% raw submission volume)
                  </AutoText>
                  <Text
                    style={[
                      styles.metaBold,
                      tabularNums,
                      { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                    ]}
                  >
                    {selected.holistic_priority.level} · Score {selected.holistic_priority.score}
                  </Text>
                  <Text
                    style={[
                      styles.meta,
                      tabularNums,
                      { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                    ]}
                  >
                    Severity {selected.holistic_priority.severity_score} · Urgency{" "}
                    {selected.holistic_priority.urgency_score} · Population{" "}
                    {selected.holistic_priority.affected_population_score}
                  </Text>
                  <Text
                    style={[
                      styles.meta,
                      { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                    ]}
                  >
                    {selected.holistic_priority.rationale}
                  </Text>
                </View>
              )}

              {selected.ethics_guardrails && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <AutoText
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    Responsible AI Guardrails
                  </AutoText>
                  <View style={styles.chipWrap}>
                    {selected.ethics_guardrails.auto_reject_forbidden && (
                      <View
                        style={[
                          styles.pill,
                          {
                            backgroundColor: colors.statusDangerBg,
                            borderColor: colors.statusDangerBorder,
                          },
                        ]}
                      >
                        <AutoText style={[styles.pillText, { color: colors.statusDanger }]}>
                          No Auto-Reject
                        </AutoText>
                      </View>
                    )}
                    {selected.ethics_guardrails.legal_liability_forbidden && (
                      <View
                        style={[
                          styles.pill,
                          {
                            backgroundColor: colors.statusDangerBg,
                            borderColor: colors.statusDangerBorder,
                          },
                        ]}
                      >
                        <AutoText style={[styles.pillText, { color: colors.statusDanger }]}>
                          No Legal Liability
                        </AutoText>
                      </View>
                    )}
                    {selected.ethics_guardrails.sensitive_auto_close_forbidden && (
                      <View
                        style={[
                          styles.pill,
                          {
                            backgroundColor: colors.statusWarningBg,
                            borderColor: colors.statusWarningBorder,
                          },
                        ]}
                      >
                        <AutoText style={[styles.pillText, { color: colors.statusWarning }]}>
                          Sensitive Never Auto-Closed
                        </AutoText>
                      </View>
                    )}
                  </View>
                </View>
              )}

              {/* Mandatory AI_SYSTEM Actor Log */}
              {selected.ai_actor_log && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <Text
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    AI_SYSTEM Actor Audit Log
                  </Text>
                  <View
                    style={[
                      styles.codeBox,
                      { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
                    ]}
                  >
                    <Text
                      selectable
                      style={[
                        styles.codeText,
                        tabularNums,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {JSON.stringify(selected.ai_actor_log, null, 2)}
                    </Text>
                  </View>
                </View>
              )}

              {/* RAG Citations */}
              {(selected.rag_retrievals?.length ?? 0) > 0 && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <AutoText
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    Supporting Case Memory (RAG Precedents)
                  </AutoText>
                  {selected.rag_retrievals!.map((rag) => (
                    <View
                      key={`${rag.rank}-${rag.source_record_id}`}
                      style={[
                        styles.innerRow,
                        { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle },
                      ]}
                    >
                      <Text
                        style={[
                          styles.metaBold,
                          tabularNums,
                          { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                        ]}
                      >
                        #{rag.rank} · {rag.source_record_id} ({Math.round(rag.similarity_score * 100)}%)
                      </Text>
                      <Text
                        style={[
                          styles.meta,
                          { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                        ]}
                      >
                        {rag.evidence_summary}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Actions / Work Orders / Notifications */}
              {((selected.executed_tools?.length ?? 0) > 0 ||
                (selected.work_orders?.length ?? 0) > 0 ||
                (selected.notifications_sent?.length ?? 0) > 0) && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <AutoText
                    style={[
                      styles.secTitle,
                      { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                    ]}
                  >
                    Dispatched Actions &amp; Notifications
                  </AutoText>
                  {selected.executed_tools?.map((t, idx) => (
                    <Text key={`tool-${idx}`} style={[styles.meta, { color: colors.textPrimary }]}>
                      • Tool: {t.action_type} ({t.outcome})
                    </Text>
                  ))}
                  {selected.work_orders?.map((w, idx) => (
                    <Text key={`wo-${idx}`} style={[styles.meta, { color: colors.textPrimary }]}>
                      • Work Order: {w.external_reference} · {w.status}
                      {w.mock_mode ? " (MOCK)" : " (LIVE)"}
                    </Text>
                  ))}
                  {selected.notifications_sent?.map((n, idx) => (
                    <Text key={`notif-${idx}`} style={[styles.meta, { color: colors.textSecondary }]}>
                      • {n.channel}: {n.event_type} ({n.status})
                    </Text>
                  ))}
                </View>
              )}

              <ActionButton variant="outline" onPress={() => setSelected(null)}>
                Back to Trace List
              </ActionButton>
            </View>
          ) : items.length === 0 ? (
            <View style={{ gap: 10 }}>
              <EmptyState
                title="No AI traces recorded yet."
                description="Submit a complaint via Chat or Form to see live redacted pipeline decisions here."
              />
              <ActionButton variant="outline" size="sm" onPress={() => void loadFeed()}>
                Refresh Traces
              </ActionButton>
            </View>
          ) : (
            <View style={styles.listWrap}>
              {items.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => void openRun(item.id)}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <Text
                      style={[
                        styles.metaBold,
                        tabularNums,
                        { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                    >
                      {item.grievance_public_reference ?? `Run ${item.id.slice(0, 8)}`}
                    </Text>
                    <Text
                      style={[
                        styles.smallTag,
                        { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                    >
                      {item.status}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.meta,
                      { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                    ]}
                  >
                    {item.provider} · {item.model} · RAG {item.rag_hits_count}
                    {item.policy_decision ? ` · ${item.policy_decision}` : ""}
                  </Text>
                  {item.redacted_for_privacy && (
                    <Text
                      style={[
                        styles.smallTag,
                        { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                    >
                      Sensitive Content Redacted
                    </Text>
                  )}
                </Pressable>
              ))}
              <ActionButton variant="outline" size="sm" onPress={() => void loadFeed()}>
                Refresh Traces
              </ActionButton>
            </View>
          )}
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
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerTitle: { fontSize: 18 },
  body: { padding: 14, gap: 10, paddingBottom: 28 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bannerText: { flex: 1, fontSize: 12, lineHeight: 17 },
  listWrap: { gap: 10 },
  detailWrap: { gap: 10 },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 13,
    gap: 8,
  },
  innerRow: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  secTitle: { fontSize: 15 },
  metaBold: { fontSize: 13 },
  meta: { fontSize: 12, lineHeight: 17 },
  smallTag: { fontSize: 11 },
  pill: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillText: { fontSize: 10 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  codeBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
  },
  codeText: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: "monospace",
  },
});
