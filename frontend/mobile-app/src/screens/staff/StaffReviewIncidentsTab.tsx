import React, { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { AuthUser } from "@janmitra/shared";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  FeedbackNotice,
  SkeletonCard,
  useToast,
} from "@/components";
import {
  staffOpsService,
  type DuplicateCandidateItem,
  type EscalationItem,
  type IncidentGroupItem,
} from "@/services/staffOpsService";
import type { StaffQueueItem } from "@/services/staffService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface StaffReviewIncidentsTabProps {
  user: AuthUser;
  permissions: string[];
  onOpenCase: (publicRef: string) => void;
}

/**
 * Tab 2 — Review / Incidents (Phase M9 / MOB-14):
 * - HITL approval queue (PENDING_OFFICER_REVIEW, sensitive/critical badges, rejection-rec cases)
 * - Duplicate / Incident candidates (individual Grievance IDs are NEVER deleted!)
 * - SLA Escalation inbox (State / Main Admin acknowledge + audit-authorized check trigger)
 */
export function StaffReviewIncidentsTab({
  user,
  permissions,
  onOpenCase,
}: StaffReviewIncidentsTabProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const canSeeStateEscalations =
    user.role === "state_admin" || user.role === "developer_main_admin";
  const canSeeDuplicates =
    canSeeStateEscalations || permissions.includes("stats.scope.read");
  const canRunSlaCheck =
    user.role === "developer_main_admin" || permissions.includes("audit.read");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hitlItems, setHitlItems] = useState<StaffQueueItem[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidateItem[]>([]);
  const [incidents, setIncidents] = useState<IncidentGroupItem[]>([]);
  const [escalations, setEscalations] = useState<EscalationItem[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hitlRes, dupRes, incRes, escRes] = await Promise.allSettled([
        staffOpsService.fetchHitlReviewQueue(),
        canSeeDuplicates ? staffOpsService.fetchDuplicateCandidates() : Promise.resolve(null),
        canSeeDuplicates ? staffOpsService.fetchIncidentGroups() : Promise.resolve(null),
        canSeeStateEscalations ? staffOpsService.fetchEscalations() : Promise.resolve(null),
      ]);

      if (hitlRes.status === "fulfilled") {
        setHitlItems(hitlRes.value.data?.items ?? []);
      } else {
        throw hitlRes.reason;
      }

      if (dupRes.status === "fulfilled" && dupRes.value?.data) {
        setDuplicates(dupRes.value.data.items);
      } else {
        setDuplicates([]);
      }

      if (incRes.status === "fulfilled" && incRes.value?.data) {
        setIncidents(incRes.value.data.items);
      } else {
        setIncidents([]);
      }

      if (escRes.status === "fulfilled" && escRes.value?.data) {
        setEscalations(escRes.value.data.items);
      } else {
        setEscalations([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load review queues.");
    } finally {
      setLoading(false);
    }
  }, [canSeeDuplicates, canSeeStateEscalations]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAcknowledge = async (escalationId: string) => {
    try {
      await staffOpsService.acknowledgeEscalation(escalationId);
      showToast("success", "Escalation acknowledged.");
      await loadAll();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not acknowledge escalation.");
    }
  };

  const handleRunSlaCheck = async () => {
    try {
      await staffOpsService.runSlaEscalations();
      showToast("success", "SLA escalation check completed.");
      await loadAll();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "SLA check failed.");
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void loadAll()} colors={[colors.primary]} />
      }
    >
      <Text
        style={[
          styles.heading,
          { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
        ]}
      >
        Review &amp; Incidents
      </Text>

      <FeedbackNotice
        label="Human-in-the-Loop Safeguard"
        message="Sensitive, critical-priority, and rejection-recommendation cases require authorised human review and cannot auto-close."
      />

      {loading && hitlItems.length === 0 && duplicates.length === 0 && escalations.length === 0 ? (
        <SkeletonCard height={120} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadAll()} />
      ) : (
        <>
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <View style={styles.sectionHeader}>
              <Feather name="shield" size={16} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                HITL Approval Queue ({hitlItems.length})
              </Text>
            </View>
            {hitlItems.length === 0 ? (
              <EmptyState
                title="No cases awaiting human review."
                description="Pending Officer Review and sensitive cases appear here."
              />
            ) : (
              hitlItems.map((item) => (
                <Pressable
                  key={item.public_reference}
                  onPress={() => onOpenCase(item.public_reference)}
                  accessibilityRole="button"
                  style={[
                    styles.itemRow,
                    {
                      backgroundColor: colors.bgCream,
                      borderColor: item.sensitive ? colors.statusDangerBorder : colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.itemTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.itemMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      {item.public_reference} · {item.priority}
                      {item.sensitive ? " · SENSITIVE" : ""}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={colors.textMuted} />
                </Pressable>
              ))
            )}
          </View>

          {canSeeDuplicates && (
            <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <View style={styles.sectionHeader}>
                <Feather name="git-merge" size={16} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  Duplicate / Incident Links ({duplicates.length})
                </Text>
              </View>
              <Text style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                Advisory links only — individual Grievance IDs are never deleted or merged away.
              </Text>
              {duplicates.length === 0 ? (
                <Text style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  No duplicate candidates detected yet.
                </Text>
              ) : (
                duplicates.map((d) => (
                  <View
                    key={d.id}
                    style={[styles.escCard, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}
                  >
                    <Pressable
                      onPress={() => d.source_public_reference && onOpenCase(d.source_public_reference)}
                    >
                      <Text style={[styles.itemTitle, tabularNums, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {d.source_public_reference ?? "Unknown"} ↔ {d.candidate_public_reference ?? "Unknown"}
                      </Text>
                      <Text style={[styles.itemMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {`Combined ${Math.round(d.combined_score * 100)}% · Sem ${Math.round(d.semantic_score * 100)}%`}
                        {d.geo_score != null ? ` · Geo ${Math.round(d.geo_score * 100)}%` : ""}
                        {d.temporal_score != null ? ` · Time ${Math.round(d.temporal_score * 100)}%` : ""}
                        {` · ${d.incident_reference ? `LINKED ${d.incident_reference}` : d.review_state}`}
                      </Text>
                    </Pressable>
                    {d.review_state === "PENDING" && (
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <ActionButton
                          size="sm"
                          onAction={async () => {
                            try {
                              const res = await staffOpsService.linkDuplicateToIncident(d.id);
                              showToast(
                                "success",
                                `Grouped into ${res.data?.incident_reference ?? "incident"} — both IDs preserved.`,
                              );
                              await loadAll();
                            } catch (err) {
                              showToast("error", err instanceof Error ? err.message : "Could not link incident.");
                            }
                          }}
                        >
                          Link Incident
                        </ActionButton>
                        <ActionButton
                          variant="outline"
                          size="sm"
                          onAction={async () => {
                            try {
                              await staffOpsService.dismissDuplicateCandidate(d.id);
                              showToast("info", "Candidate dismissed.");
                              await loadAll();
                            } catch (err) {
                              showToast("error", err instanceof Error ? err.message : "Dismiss failed.");
                            }
                          }}
                        >
                          Dismiss
                        </ActionButton>
                      </View>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {canSeeDuplicates && incidents.length > 0 && (
            <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <View style={styles.sectionHeader}>
                <Feather name="layers" size={16} color={colors.primary} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  Root Incident Groups ({incidents.length})
                </Text>
              </View>
              {incidents.map((inc) => (
                <View
                  key={inc.id}
                  style={[styles.escCard, { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle }]}
                >
                  <Text style={[styles.itemTitle, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {inc.incident_reference} · {inc.linked_count} IDs preserved
                  </Text>
                  <Text style={[styles.itemMeta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {inc.members.map((m) => m.public_reference).join(" · ")}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {(canSeeStateEscalations || canRunSlaCheck) && (
            <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <View style={styles.sectionHeader}>
                <Feather name="alert-triangle" size={16} color={colors.statusWarning} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  SLA Escalations ({escalations.length})
                </Text>
              </View>
              {canRunSlaCheck && (
                <ActionButton variant="outline" size="sm" onAction={handleRunSlaCheck}>
                  Run SLA Escalation Check
                </ActionButton>
              )}
              {canSeeStateEscalations && escalations.length === 0 ? (
                <Text style={[styles.hint, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  No open SLA escalations.
                </Text>
              ) : (
                escalations.map((esc) => (
                  <View
                    key={esc.id}
                    style={[styles.escCard, { backgroundColor: colors.bgCream, borderColor: esc.status === "OPEN" ? colors.statusWarningBorder : colors.borderSubtle }]}
                  >
                    <View style={styles.escTop}>
                      <Pressable
                        onPress={() => esc.grievance_public_reference && onOpenCase(esc.grievance_public_reference)}
                        style={styles.flex}
                      >
                        <Text style={[styles.itemTitle, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                          {esc.grievance_public_reference ?? "Grievance"} · {esc.escalation_type}
                        </Text>
                        <Text style={[styles.itemMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                          Rule: {esc.trigger_rule} · Status: {esc.status}
                        </Text>
                      </Pressable>
                    </View>
                    {esc.status === "OPEN" && (
                      <ActionButton size="sm" onAction={() => handleAcknowledge(esc.id)}>
                        Acknowledge
                      </ActionButton>
                    )}
                  </View>
                ))
              )}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 14, gap: 12, paddingBottom: 28 },
  flex: { flex: 1 },
  heading: { fontSize: 20 },
  section: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 15 },
  hint: { fontSize: 12, lineHeight: 18 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  itemTitle: { fontSize: 13 },
  itemMeta: { fontSize: 11, marginTop: 2 },
  escCard: { borderRadius: Radii.md, borderWidth: 1, padding: 12, gap: 8 },
  escTop: { flexDirection: "row", alignItems: "center", gap: 8 },
});
