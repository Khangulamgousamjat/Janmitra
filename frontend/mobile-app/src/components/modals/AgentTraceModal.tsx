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
import {
  ActionButton,
  AutoText,
  EmptyState,
  ErrorState,
  FeedbackNotice,
  SkeletonCard,
} from "@/components";
import {
  staffOpsService,
  type AgentRunDetail,
  type AgentRunSummary,
  type AgentRuntimeStatus,
} from "@/services/staffOpsService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface AgentTraceModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * 8-Node AI Agent Trace Inspector (Phase M9 / MOB-15):
 * Displays runtime status, step sequence, RAG retrieval scores, policy rule_ids & duplicate count.
 * ZERO hidden chain-of-thought (CoT) and ZERO fabricated Langfuse URLs!
 * Cleanly shows "Observability not configured" when Langfuse is unset.
 */
export function AgentTraceModal({ visible, onClose }: AgentTraceModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<AgentRuntimeStatus | null>(null);
  const [runs, setRuns] = useState<AgentRunSummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<AgentRunDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stRes, runsRes] = await Promise.all([
        staffOpsService.fetchAgentsStatus(),
        staffOpsService.fetchAgentRuns(),
      ]);
      setStatus(stRes.data ?? null);
      setRuns(runsRes.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load agent traces.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setSelectedDetail(null);
      void loadData();
    }
  }, [visible, loadData]);

  const openRun = async (runId: string) => {
    setDetailLoading(true);
    try {
      const res = await staffOpsService.fetchAgentRunDetail(runId);
      setSelectedDetail(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load run detail.");
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <View style={styles.headerLeft}>
            {selectedDetail && (
              <Pressable onPress={() => setSelectedDetail(null)} hitSlop={10} accessibilityLabel="Back to runs">
                <Feather name="arrow-left" size={20} color={colors.textPrimary} />
              </Pressable>
            )}
            <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
              {selectedDetail ? "8-Node Trace Detail" : "AI Agent Traces"}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close agent trace inspector">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.pad}>
          {status && (
            <FeedbackNotice
              label={status.observability_configured ? "Observability Active" : "Observability not configured"}
              message={`Engine: ${status.workflow_version} · Provider: ${status.llm_provider} (${status.llm_model}). Structured outputs only — zero hidden chain-of-thought.`}
            />
          )}

          {loading || detailLoading ? (
            <SkeletonCard height={120} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void loadData()} />
          ) : selectedDetail ? (
            <>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  {selectedDetail.grievance_public_reference ?? "Standalone Run"}
                </Text>
                <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  Status: {selectedDetail.status} · Provider: {selectedDetail.provider} ({selectedDetail.model})
                </Text>
                <Text style={[styles.meta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  Duplicates linked: {selectedDetail.duplicate_candidates_count}
                  {selectedDetail.retrieval_method
                    ? ` · RAG: ${selectedDetail.retrieval_method.replace(/_/g, " ")}`
                    : ""}
                </Text>
                {selectedDetail.policy_gate && (
                  <View
                    style={[
                      styles.subBox,
                      {
                        backgroundColor: selectedDetail.policy_gate.sensitive
                          ? colors.statusDangerBg
                          : selectedDetail.policy_gate.human_review_required
                            ? colors.bgGingerCream
                            : colors.statusSuccessBg,
                        borderColor: selectedDetail.policy_gate.sensitive
                          ? colors.statusDanger
                          : colors.borderSubtle,
                      },
                    ]}
                  >
                    <AutoText
                      style={[
                        styles.rowTitle,
                        {
                          color: selectedDetail.policy_gate.sensitive
                            ? colors.statusDanger
                            : colors.primary,
                          fontFamily: resolveFont(fontsLoaded, "latoBold"),
                        },
                      ]}
                    >
                      {`Gatekeeper: ${(
                        selectedDetail.policy_gate.decision ??
                        (selectedDetail.policy_gate.sensitive
                          ? "SENSITIVE_NEVER_AUTO_CLOSE"
                          : selectedDetail.policy_gate.human_review_required
                            ? "HUMAN_REVIEW_REQUIRED"
                            : "ELIGIBLE_FOR_SAFE_ROUTING")
                      ).replace(/_/g, " ")}${
                        selectedDetail.policy_gate.identity_hiding ? " · IDENTITY HIDDEN" : ""
                      }`}
                    </AutoText>
                    <Text
                      style={[
                        styles.meta,
                        tabularNums,
                        { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                      ]}
                    >
                      {selectedDetail.policy_gate.classification_confidence != null
                        ? `Confidence ${Math.round(selectedDetail.policy_gate.classification_confidence * 100)}%`
                        : "Confidence —"}
                      {selectedDetail.policy_gate.confidence_threshold != null
                        ? ` (min ${Math.round(selectedDetail.policy_gate.confidence_threshold * 100)}%)`
                        : ""}
                      {selectedDetail.policy_gate.auto_close_blocked
                        ? " · AUTO-CLOSE BLOCKED"
                        : ""}
                    </Text>
                  </View>
                )}
                {selectedDetail.autonomous_action_outcome && (
                  <View
                    style={[
                      styles.subBox,
                      {
                        backgroundColor:
                          selectedDetail.autonomous_action_outcome === "EXECUTED_SAFE"
                            ? colors.statusSuccessBg
                            : colors.bgGingerCream,
                        borderColor:
                          selectedDetail.autonomous_action_outcome === "EXECUTED_SAFE"
                            ? colors.statusSuccessBorder
                            : colors.borderSubtle,
                      },
                    ]}
                  >
                    <AutoText
                      style={[
                        styles.rowTitle,
                        {
                          color:
                            selectedDetail.autonomous_action_outcome === "EXECUTED_SAFE"
                              ? colors.statusSuccess
                              : colors.primary,
                          fontFamily: resolveFont(fontsLoaded, "latoBold"),
                        },
                      ]}
                    >
                      {selectedDetail.autonomous_action_outcome === "EXECUTED_SAFE"
                        ? "AUTO-EXECUTED (policy-cleared dispatch)"
                        : "HUMAN-GATED (awaiting staff review)"}
                    </AutoText>
                  </View>
                )}
                {selectedDetail.delay_forecast && (
                  <View
                    style={[
                      styles.subBox,
                      {
                        backgroundColor: colors.bgCream,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.rowTitle, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      Delay Risk: {selectedDetail.delay_forecast.breach_risk_forecast} ·{" "}
                      {Math.round(selectedDetail.delay_forecast.breach_probability * 100)}% (+
                      {selectedDetail.delay_forecast.estimated_delay_days}d est.)
                    </Text>
                    <Text style={[styles.meta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      Queue: {selectedDetail.delay_forecast.open_queue_count} open ·{" "}
                      {selectedDetail.delay_forecast.active_staff_count} staff · Hist{" "}
                      {selectedDetail.delay_forecast.history_avg_resolution_days != null
                        ? `${selectedDetail.delay_forecast.history_avg_resolution_days}d vs ${selectedDetail.delay_forecast.official_sla_days}d SLA`
                        : `${selectedDetail.delay_forecast.avg_resolution_hours}h`}
                      {selectedDetail.delay_forecast.chronic_recurrence_detected
                        ? ` · CHRONIC (${selectedDetail.delay_forecast.recurrence_count ?? 0})`
                        : ""}
                    </Text>
                  </View>
                )}
                {!selectedDetail.observability_configured && (
                  <Text style={[styles.warnText, { color: colors.statusWarning, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Observability not configured — external trace URL unavailable.
                  </Text>
                )}
              </View>

              {selectedDetail.holistic_priority && (
                <View style={[styles.card, { backgroundColor: colors.bgGingerCream, borderColor: colors.primary }]}>
                  <AutoText style={[styles.cardTitle, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    {`Holistic Priority: ${selectedDetail.holistic_priority.score}/100 (${selectedDetail.holistic_priority.level})`}
                  </AutoText>
                  <Text style={[styles.meta, tabularNums, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {`Severity ${selectedDetail.holistic_priority.severity_score}/40 · Urgency ${selectedDetail.holistic_priority.urgency_score}/35 · Pop ${selectedDetail.holistic_priority.affected_population_score}/25 · Raw Volume 0%`}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {selectedDetail.verification_disclaimer ?? "No Auto-Reject · No Legal Liability · Advisory Only (Not Verified Fact)."}
                  </Text>
                </View>
              )}

              {selectedDetail.pipeline_flow && selectedDetail.pipeline_flow.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <AutoText style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    Agentic Trace Pipeline (5 Stages)
                  </AutoText>
                  {selectedDetail.pipeline_flow.map((st) => (
                    <View key={st.key} style={[styles.subBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                      <Text style={[styles.rowTitle, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {`${st.stage}. ${st.title} · ${st.status}`}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {st.summary}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {selectedDetail.handoff_chain && selectedDetail.handoff_chain.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <AutoText style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    Inter-Agent Handoffs
                  </AutoText>
                  {selectedDetail.handoff_chain.map((h) => (
                    <View key={h.seq} style={[styles.subBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                      <Text style={[styles.rowTitle, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {`${h.seq}. ${h.from_agent} → ${h.to_agent}`}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {h.payload_summary}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {h.decision_note}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {selectedDetail.ai_actor_log && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
                  <AutoText style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    {`Audit Actor: ${selectedDetail.ai_actor_log.actor}`}
                  </AutoText>
                  <Text selectable style={[styles.meta, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {`Model: ${selectedDetail.ai_actor_log.model} · Confidence: ${selectedDetail.ai_actor_log.confidence} · ${selectedDetail.ai_actor_log.timestamp}`}
                  </Text>
                  <Text selectable style={[styles.meta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {selectedDetail.ai_actor_log.reasoning}
                  </Text>
                </View>
              )}

              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  Pipeline Nodes ({selectedDetail.steps.length})
                </Text>
                {selectedDetail.steps.map((step) => (
                  <View key={`${step.sequence_no}-${step.agent_name}`} style={[styles.subBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                    <Text style={[styles.rowTitle, tabularNums, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      #{step.sequence_no} {step.step_name} ({step.status})
                    </Text>
                    <Text style={[styles.meta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      Agent: {step.agent_name}
                      {step.confidence != null ? ` · Confidence ${Math.round(step.confidence * 100)}%` : ""}
                    </Text>
                  </View>
                ))}
              </View>

              {selectedDetail.recommendations.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    Policy Rules &amp; Recommendations
                  </Text>
                  {selectedDetail.recommendations.map((rec, idx) => (
                    <View key={`${rec.recommendation_type}-${idx}`} style={[styles.subBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                      <Text style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {rec.recommendation_type} · {rec.review_state}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {rec.rationale_summary}
                      </Text>
                      {rec.policy_rule_ref && (
                        <Text style={[styles.meta, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                          Rule ID: {rec.policy_rule_ref}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}

              {selectedDetail.executed_tools && selectedDetail.executed_tools.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <AutoText style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    {`Executed Tools & Channels (${selectedDetail.executed_tools.length})`}
                  </AutoText>
                  {selectedDetail.executed_tools.map((t, idx) => (
                    <View key={`${t.action_type}-${idx}`} style={[styles.subBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                      <Text style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {t.action_type} · {t.outcome}
                      </Text>
                    </View>
                  ))}
                  {selectedDetail.work_orders && selectedDetail.work_orders.length > 0 && (
                    <Text style={[styles.meta, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      {`WorkOrder: ${selectedDetail.work_orders[0]?.external_reference ?? ""} (${selectedDetail.work_orders[0]?.status ?? ""})`}
                    </Text>
                  )}
                  {selectedDetail.notifications_sent && selectedDetail.notifications_sent.length > 0 && (
                    <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      {`Channels: ${Array.from(new Set(selectedDetail.notifications_sent.map((n) => `${n.channel}(${n.status})`))).join(" · ")}`}
                    </Text>
                  )}
                </View>
              )}

              {selectedDetail.rag_retrievals.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <AutoText style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    {`Case Memory Precedents (${selectedDetail.rag_retrievals.length} · Supporting Evidence Only)`}
                  </AutoText>
                  {selectedDetail.rag_context?.evidence_rationale && (
                    <Text style={[styles.meta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      {selectedDetail.rag_context.evidence_rationale}
                    </Text>
                  )}
                  {selectedDetail.rag_retrievals.map((rag) => (
                    <View key={`${rag.rank}-${rag.source_record_id}`} style={[styles.subBox, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                      <Text style={[styles.rowTitle, tabularNums, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        Rank #{rag.rank} · {rag.source_record_id} ({Math.round(rag.similarity_score * 100)}% match)
                      </Text>
                      <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {rag.evidence_summary}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          ) : runs.length === 0 ? (
            <EmptyState
              title="No AI runs recorded yet."
              description="Open any grievance detail and run AI analysis to inspect its 8-node trace."
            />
          ) : (
            runs.map((run) => (
              <Pressable
                key={run.id}
                onPress={() => void openRun(run.id)}
                style={[styles.runRow, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.rowTitle, tabularNums, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {run.grievance_public_reference ?? run.workflow_version}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {run.provider} · {run.status}
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </Pressable>
            ))
          )}

          {!selectedDetail && (
            <ActionButton variant="outline" onAction={loadData}>
              Refresh Traces
            </ActionButton>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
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
  pad: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 8 },
  cardTitle: { fontSize: 15 },
  subBox: { borderRadius: Radii.md, borderWidth: 1, padding: 10, gap: 3 },
  runRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  rowTitle: { fontSize: 13 },
  meta: { fontSize: 12, lineHeight: 17 },
  warnText: { fontSize: 12 },
});
