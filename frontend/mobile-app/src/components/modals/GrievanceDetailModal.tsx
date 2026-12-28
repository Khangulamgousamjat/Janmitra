import React, { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { normalizeTimestamp } from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import { CopyableIdPill } from "@/components/inputs/CopyableIdPill";
import { useToast } from "@/components/notification/BrandToast";
import { ErrorState, FeedbackNotice, SkeletonCard } from "@/components/state/DefensiveStates";
import { MobileApiError } from "@/services/apiClient";
import {
  staffService,
  type StaffGrievanceDetail,
  type StaffOption,
} from "@/services/staffService";
import { Elevations, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface GrievanceDetailModalProps {
  publicRef: string | null;
  onClose: () => void;
  onUpdated: () => void;
}

/**
 * Staff Case Detail Modal (MOB-B05, MOB-B13):
 * - Role- & permission-flag-gated controls (Worker: Recommend Rejection ONLY; Lead: Approve Rejection & Assign).
 * - Separate AI Advisory card with 1-tap Run AI Analysis.
 * - 409 CONFLICT preserves unsaved reason text and shows Reload Latest!
 */
export function GrievanceDetailModal({
  publicRef,
  onClose,
  onUpdated,
}: GrievanceDetailModalProps) {
  const { colors, locale, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<StaffGrievanceDetail | null>(null);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const [actionReason, setActionReason] = useState("");
  const [assignUserId, setAssignUserId] = useState("");
  const [assignReason, setAssignReason] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [clarQuestion, setClarQuestion] = useState("");

  const load = useCallback(async () => {
    if (!publicRef) return;
    setLoading(true);
    setError(null);
    try {
      const res = await staffService.fetchCaseDetail(publicRef);
      const d = res.data ?? null;
      setDetail(d);
      if (d?.permissions.includes("grievance.assign")) {
        staffService
          .fetchLocalStaffList()
          .then((s) => setStaffList(s.data?.items ?? []))
          .catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load case.");
    } finally {
      setLoading(false);
    }
  }, [publicRef]);

  useEffect(() => {
    if (publicRef) {
      setConflict(false);
      void load();
    } else {
      setDetail(null);
    }
  }, [publicRef, load]);

  if (!publicRef) return null;

  const canApproveReject = Boolean(detail?.permissions.includes("grievance.reject.approve"));
  const canAssign = Boolean(detail?.permissions.includes("grievance.assign"));

  const runAction = async (
    action: "START_WORK" | "RESOLVE" | "RECOMMEND_REJECTION" | "REJECT",
  ) => {
    if (!detail) return;
    try {
      await staffService.performAction(detail.public_reference, {
        action,
        reason: actionReason,
        expected_version: detail.version,
      });
      setConflict(false);
      setActionReason("");
      showToast("success", `Action ${action} recorded.`);
      await load();
      onUpdated();
    } catch (err) {
      if (err instanceof MobileApiError && err.isConflict) {
        setConflict(true);
      } else {
        showToast("error", err instanceof Error ? err.message : "Action failed.");
      }
      throw err;
    }
  };

  return (
    <Modal visible={Boolean(publicRef)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            Elevations.lg,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]} numberOfLines={1}>
              {detail?.title ?? publicRef}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close case detail">
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {loading && !detail ? (
              <SkeletonCard height={120} />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void load()} />
            ) : detail ? (
              <>
                {conflict && (
                  <View style={[styles.conflictBox, { backgroundColor: colors.statusWarningBg, borderColor: colors.statusWarningBorder }]}>
                    <Text style={[styles.smallBold, { color: colors.statusWarning, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      This record was updated by another user. Your unsaved note is preserved below.
                    </Text>
                    <ActionButton
                      variant="outline"
                      size="sm"
                      onPress={() => {
                        setConflict(false);
                        void load();
                      }}
                    >
                      Reload Latest
                    </ActionButton>
                  </View>
                )}

                <View style={styles.metaRow}>
                  <CopyableIdPill value={detail.public_reference} />
                  <Text style={[styles.statusPill, tabularNums, { color: colors.primary, backgroundColor: colors.bgAlmond, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {detail.status.replace(/_/g, " ")} · v{detail.version}
                  </Text>
                </View>

                <Text style={[styles.desc, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  {detail.description}
                </Text>
                <Text style={[styles.small, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  {detail.department_name} · {detail.category_name} · Assignee:{" "}
                  {detail.active_assignee?.display_name ?? "Unassigned"}
                  {detail.identity_hiding ? " · Identity-Hidden Protected" : ""}
                </Text>

                {/* Separate AI Advisory Card (Rules 01-04 Responsible AI) */}
                <FeedbackNotice
                  label="Unverified AI Advisory (Human Decides · No Auto-Reject / No Liability)"
                  message={`${detail.ai_advisory.rationale_summary ?? "No AI run recorded yet."}${
                    detail.ai_advisory.holistic_priority
                      ? `\nHolistic Priority: ${detail.ai_advisory.holistic_priority.score}/100 (${detail.ai_advisory.holistic_priority.level}) — Sev ${detail.ai_advisory.holistic_priority.severity_score}/40, Urg ${detail.ai_advisory.holistic_priority.urgency_score}/35, Pop ${detail.ai_advisory.holistic_priority.affected_population_score}/25 (0% raw volume).`
                      : ""
                  }\nConfidence: ${
                    detail.ai_advisory.confidence != null
                      ? `${Math.round(detail.ai_advisory.confidence * 100)}%`
                      : "—"
                  } · RAG Cases: ${
                    detail.ai_advisory.explainability?.retrieved_cases_count ?? 0
                  } · Rules: ${detail.ai_advisory.policy_rule_ref ?? "—"}\n${
                    detail.ai_advisory.verification_disclaimer ??
                    "AI summaries, risk scores & image checks are NOT verified facts."
                  }`}
                />
                <ActionButton
                  variant="outline"
                  size="sm"
                  onAction={async () => {
                    const res = await staffService.runAiPipeline(detail.public_reference);
                    showToast(
                      "success",
                      `AI updated (${res.data?.provider ?? "ok"} · ${res.data?.model ?? ""}).`,
                    );
                    await load();
                  }}
                >
                  Run AI Analysis
                </ActionButton>

                {/* Flag-gated Workflow Actions */}
                <View style={[styles.section, { borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    Workflow Actions
                  </Text>
                  <TextInput
                    value={actionReason}
                    onChangeText={setActionReason}
                    multiline
                    placeholder="Reason / summary (required for Resolve, Reject, or Recommend Rejection)…"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.multiline, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                  />
                  <View style={styles.btnWrap}>
                    <ActionButton variant="outline" size="sm" onAction={() => runAction("START_WORK")}>
                      Start Work
                    </ActionButton>
                    <ActionButton size="sm" onAction={() => runAction("RESOLVE")}>
                      Mark Resolved
                    </ActionButton>
                    {canApproveReject ? (
                      <ActionButton variant="destructive" size="sm" onAction={() => runAction("REJECT")}>
                        Approve Rejection
                      </ActionButton>
                    ) : (
                      <ActionButton variant="destructive" size="sm" onAction={() => runAction("RECOMMEND_REJECTION")}>
                        Recommend Rejection
                      </ActionButton>
                    )}
                  </View>
                </View>

                {/* Lead-Only Assign */}
                {canAssign && (
                  <View style={[styles.section, { borderColor: colors.primary }]}>
                    <Text style={[styles.secTitle, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                      Assign / Reassign (Lead Only)
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                      {staffList.map((s) => {
                        const active = assignUserId === s.id;
                        return (
                          <Pressable
                            key={s.id}
                            onPress={() => setAssignUserId(s.id)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active ? colors.primary : colors.bgGingerCream,
                                borderColor: active ? colors.primary : colors.borderSubtle,
                              },
                            ]}
                          >
                            <Text style={{ color: active ? "#FFFFFF" : colors.textPrimary, fontSize: 12, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                              {s.display_name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    <TextInput
                      value={assignReason}
                      onChangeText={setAssignReason}
                      placeholder="Mandatory reason for assignment…"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                    />
                    <ActionButton
                      size="sm"
                      disabled={!assignUserId || assignReason.trim().length < 3}
                      onAction={async () => {
                        try {
                          await staffService.assignPrimaryOwner(detail.public_reference, {
                            assignee_user_id: assignUserId,
                            reason: assignReason.trim(),
                            expected_version: detail.version,
                          });
                          setAssignReason("");
                          showToast("success", "Assigned successfully.");
                          await load();
                          onUpdated();
                        } catch (err) {
                          if (err instanceof MobileApiError && err.isConflict) setConflict(true);
                          throw err;
                        }
                      }}
                    >
                      Assign Primary Owner
                    </ActionButton>
                  </View>
                )}

                {/* Internal Notes */}
                <View style={[styles.section, { borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    Internal Notes (Staff Only)
                  </Text>
                  <TextInput
                    value={noteBody}
                    onChangeText={setNoteBody}
                    placeholder="Add internal review note…"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                  />
                  <ActionButton
                    variant="outline"
                    size="sm"
                    disabled={noteBody.trim().length < 2}
                    onAction={async () => {
                      await staffService.addInternalNote(detail.public_reference, noteBody.trim());
                      setNoteBody("");
                      showToast("success", "Internal note saved.");
                      await load();
                    }}
                  >
                    Save Note
                  </ActionButton>
                  {detail.internal_notes.map((n) => (
                    <Text key={n.id} style={[styles.small, tabularNums, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      • {n.body} ({normalizeTimestamp(n.created_at, locale).display})
                    </Text>
                  ))}
                </View>

                {/* Scoped Clarification Request */}
                <View style={[styles.section, { borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    Request Clarification (No Free Chat)
                  </Text>
                  <TextInput
                    value={clarQuestion}
                    onChangeText={setClarQuestion}
                    placeholder="Ask citizen one clear question (SLA never pauses)…"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                  />
                  <ActionButton
                    variant="outline"
                    size="sm"
                    disabled={clarQuestion.trim().length < 5}
                    onAction={async () => {
                      await staffService.requestClarification(detail.public_reference, clarQuestion.trim());
                      setClarQuestion("");
                      showToast("success", "Clarification request sent.");
                      await load();
                    }}
                  >
                    Send Clarification
                  </ActionButton>
                </View>
              </>
            ) : null}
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
    padding: 14,
  },
  card: {
    maxHeight: "92%",
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 10,
  },
  title: { flex: 1, fontSize: 17 },
  body: { gap: 12, paddingBottom: 10 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  statusPill: { fontSize: 11, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radii.pill, overflow: "hidden" },
  desc: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 12, lineHeight: 17 },
  smallBold: { fontSize: 12 },
  conflictBox: { borderRadius: Radii.md, borderWidth: 1, padding: 10, gap: 8 },
  section: { borderRadius: Radii.md, borderWidth: 1, padding: 12, gap: 8 },
  secTitle: { fontSize: 14 },
  input: { minHeight: 42, borderRadius: Radii.sm, borderWidth: 1, paddingHorizontal: 10, fontSize: 14 },
  multiline: { minHeight: 74, textAlignVertical: "top", paddingVertical: 8 },
  btnWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: { borderRadius: Radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
});
