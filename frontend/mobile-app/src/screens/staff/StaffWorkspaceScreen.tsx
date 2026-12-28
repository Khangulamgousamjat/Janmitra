import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import type { AuthUser } from "@janmitra/shared";
import {
  ActionButton,
  AgentTraceModal,
  AnnouncementsManagerModal,
  EmptyState,
  ErrorState,
  FeedbackNotice,
  GrievanceDetailModal,
  hasCompletedStaffTutorial,
  JanMitraManualModal,
  JanMitraTutorialModal,
  NoResultsState,
  ScopedAccountsModal,
  SkeletonCard,
  ThemeSwatchPicker,
  useToast,
} from "@/components";
import { StaffClarificationsTab } from "@/screens/staff/StaffClarificationsTab";
import { StaffReviewIncidentsTab } from "@/screens/staff/StaffReviewIncidentsTab";
import { biometricService } from "@/services/biometricService";
import { NetworkService } from "@/services/networkService";
import { pdfExportService } from "@/services/pdfExportService";
import { staffOpsService, type MainTechHealthSnapshot } from "@/services/staffOpsService";
import {
  staffService,
  type StaffDashboardPayload,
  type StaffQueueItem,
} from "@/services/staffService";
import { Radii, resolveFont, tabularNums, Timings, useAppTheme } from "@/theme";

type StaffTab = 0 | 1 | 2 | 3 | 4;

const TABS: { index: StaffTab; label: string; icon: React.ComponentProps<typeof Feather>["name"] }[] = [
  { index: 0, label: "Dashboard", icon: "grid" },
  { index: 1, label: "Queue", icon: "inbox" },
  { index: 2, label: "Review", icon: "shield" },
  { index: 3, label: "Clarify", icon: "message-square" },
  { index: 4, label: "Ops", icon: "settings" },
];

const STATUS_FILTERS = ["", "SUBMITTED", "PENDING_OFFICER_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED"];

interface StaffWorkspaceScreenProps {
  user: AuthUser;
  activeTab: StaffTab;
  onChangeTab: (tab: StaffTab) => void;
  onOpenChangePassword: () => void;
  onOpenSessions: () => void;
  onSignOut: () => Promise<void>;
  externalCaseRef?: string | null;
  onExternalCaseHandled?: () => void;
  reviewTabSlot?: React.ReactNode;
  clarifyTabSlot?: React.ReactNode;
  opsExtrasSlot?: React.ReactNode;
}

/**
 * Unified 5-Tab Staff & Admin Workspace (All 3 Admin Roles — Phase M8 / MOB-14):
 * 0: Role-scoped Dashboard (Personal-only KPIs for field workers; State/Main Admin totals)
 * 1: Queue (FlatList + debounced 180ms search + AbortController cancellation + Case Detail modal)
 * 2: Review / Incidents (slot extended in Phase M9)
 * 3: Clarifications (slot extended in Phase M9)
 * 4: Operations (Change PW, Active Sessions, Biometrics, Sign Out + M9 extras)
 */
export function StaffWorkspaceScreen({
  user,
  activeTab,
  onChangeTab,
  onOpenChangePassword,
  onOpenSessions,
  onSignOut,
  externalCaseRef,
  onExternalCaseHandled,
  reviewTabSlot,
  clarifyTabSlot,
  opsExtrasSlot,
}: StaffWorkspaceScreenProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [dashboard, setDashboard] = useState<StaffDashboardPayload | null>(null);
  const [dashError, setDashError] = useState<string | null>(null);
  const [dashLoading, setDashLoading] = useState(true);

  const [queue, setQueue] = useState<StaffQueueItem[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);

  // Phase M9 modal & diagnostic states
  const [tickerOpen, setTickerOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [techSnapshot, setTechSnapshot] = useState<MainTechHealthSnapshot | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const permissions = dashboard?.permissions ?? [];
  const canManageTicker =
    user.role === "developer_main_admin" ||
    user.role === "state_admin" ||
    permissions.includes("announcements.manage");
  const canManageAccounts =
    user.role === "developer_main_admin" ||
    user.role === "state_admin" ||
    permissions.includes("account.district.manage");

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    setDashError(null);
    try {
      const data = await staffService.fetchDashboardForRole(user.role);
      setDashboard(data);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : "Could not load dashboard.");
    } finally {
      setDashLoading(false);
    }
  }, [user.role]);

  const loadQueue = useCallback(async (q: string, st: string) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setQueueLoading(true);
    setQueueError(null);
    try {
      const res = await staffService.fetchQueue({
        search: q,
        status: st,
        signal: ctrl.signal,
      });
      if (!ctrl.signal.aborted) {
        setQueue(res.data?.items ?? []);
      }
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setQueueError(err instanceof Error ? err.message : "Could not load queue.");
      }
    } finally {
      if (!ctrl.signal.aborted) {
        setQueueLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    void biometricService.isDeviceSupported().then(setBioSupported);
    void biometricService.loadPreference().then((p) => setBioEnabled(p.enabled));
    void hasCompletedStaffTutorial().then((done) => {
      if (!done) setTutorialOpen(true);
    });
    return () => {
      abortRef.current?.abort();
    };
  }, [loadDashboard]);

  // Phase M10: Open target GrievanceDetailModal triggered by push deep-link / NotificationCenter.
  useEffect(() => {
    if (externalCaseRef) {
      setSelectedRef(externalCaseRef);
      onExternalCaseHandled?.();
    }
  }, [externalCaseRef, onExternalCaseHandled]);

  const handleRunDiagnostics = async () => {
    setHealthNote("Probing network & backend health…");
    try {
      const online = await NetworkService.probeNetwork();
      if (!online) {
        setHealthNote("Offline — device has no active internet connection.");
        return;
      }
      await staffOpsService.probePublicHealth();
      if (user.role === "developer_main_admin") {
        const tech = await staffOpsService.fetchMainTechHealth();
        setTechSnapshot(tech.data ?? null);
        setHealthNote(
          tech.data?.observability_configured
            ? "API & DB UP · Langfuse connected."
            : "API & DB UP · Observability not configured.",
        );
      } else {
        setHealthNote("Network online · FastAPI backend reachable.");
      }
    } catch (err) {
      setHealthNote(err instanceof Error ? err.message : "Health probe failed.");
    }
  };

  const handleExportQueuePdf = async () => {
    try {
      await pdfExportService.printAndShareMultiExport({
        generated_at: new Date().toISOString(),
        count: queue.length,
        privacy_note: "Authorised staff queue snapshot — excludes citizen contact PII and raw evidence bytes.",
        items: queue.map((item) => ({
          public_reference: item.public_reference,
          title: item.title,
          status: item.status,
          department_name: item.department_name,
          submitted_at: item.resolution_due_at,
        })),
      });
      showToast("success", "Queue snapshot PDF ready.");
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "PDF export failed.");
    }
  };

  // Debounced 180ms search + AbortController cancellation!
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadQueue(search, statusFilter);
    }, Timings.searchDebounceMs);
    return () => clearTimeout(timer);
  }, [search, statusFilter, loadQueue]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bgCream }]}>
      <View style={styles.flex}>
        {activeTab === 0 && (
          <ScrollView
            contentContainerStyle={styles.pad}
            refreshControl={<RefreshControl refreshing={dashLoading} onRefresh={() => void loadDashboard()} colors={[colors.primary]} />}
          >
            <Text style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
              {user.role === "developer_main_admin"
                ? "Developer Main Admin"
                : user.role === "state_admin"
                  ? "State Oversight Dashboard"
                  : "Local Operations Dashboard"}
            </Text>

            {dashboard?.scope_mode === "PERSONAL_ONLY" && (
              <FeedbackNotice
                label="Field Worker Mode"
                message="Personal KPIs Only — department totals and direct rejection controls are restricted to leads."
              />
            )}

            {dashLoading && !dashboard ? (
              <SkeletonCard height={110} />
            ) : dashError ? (
              <ErrorState message={dashError} onRetry={() => void loadDashboard()} />
            ) : dashboard ? (
              <View style={styles.kpiGrid}>
                {Object.entries(dashboard.kpis).map(([key, val]) => (
                  <View key={key} style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                    <Text style={[styles.kpiVal, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
                      {val}
                    </Text>
                    <Text style={[styles.kpiLbl, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      {key.replace(/_/g, " ")}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <ActionButton showArrow onPress={() => onChangeTab(1)}>
              Open Grievance Queue
            </ActionButton>
          </ScrollView>
        )}

        {activeTab === 1 && (
          <View style={styles.flex}>
            <View style={[styles.filterBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search ID or title…"
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {STATUS_FILTERS.map((st) => {
                  const active = statusFilter === st;
                  return (
                    <Pressable
                      key={st || "ALL"}
                      onPress={() => setStatusFilter(st)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.bgGingerCream,
                          borderColor: active ? colors.primary : colors.borderSubtle,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? "#FFFFFF" : colors.textPrimary, fontSize: 11, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                        {st ? st.replace(/_/g, " ") : "ALL"}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <FlatList
              data={queue}
              keyExtractor={(item) => item.public_reference}
              contentContainerStyle={styles.pad}
              refreshControl={<RefreshControl refreshing={queueLoading} onRefresh={() => void loadQueue(search, statusFilter)} colors={[colors.primary]} />}
              ListEmptyComponent={
                queueLoading ? (
                  <SkeletonCard height={84} />
                ) : queueError ? (
                  <ErrorState message={queueError} onRetry={() => void loadQueue(search, statusFilter)} />
                ) : search || statusFilter ? (
                  <NoResultsState
                    onClear={() => {
                      setSearch("");
                      setStatusFilter("");
                    }}
                  />
                ) : (
                  <EmptyState
                    title="You are all caught up — no grievances match this queue."
                    description="Pull down to refresh for newly submitted complaints."
                  />
                )
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setSelectedRef(item.public_reference)}
                  style={[
                    styles.rowCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: item.has_sla_alert
                        ? colors.statusWarningBorder
                        : item.sensitive
                          ? colors.statusDangerBorder
                          : colors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.rowCol}>
                    <View style={styles.rowTop}>
                      <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {item.title}
                      </Text>
                      {item.sensitive && (
                        <Text style={[styles.sensBadge, { color: colors.statusDanger, backgroundColor: colors.statusDangerBg, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                          SENSITIVE
                        </Text>
                      )}
                      {item.has_sla_alert && (
                        <Text style={[styles.sensBadge, { color: colors.statusWarning, backgroundColor: colors.statusWarningBg, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                          {item.sla_state === "BREACHED"
                            ? "BREACHED"
                            : item.active_escalations_count
                              ? `ESC (${item.active_escalations_count})`
                              : `${item.breach_risk_forecast ?? "RISK"}`}
                        </Text>
                      )}
                    </View>
                    <Text style={[styles.rowMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      {`${item.public_reference} · ${item.department_name} · ${item.priority}`}
                      {item.ai_confidence != null ? ` · ${Math.round(item.ai_confidence * 100)}%` : ""}
                      {item.holistic_priority_score != null ? ` · HP ${item.holistic_priority_score}/100` : ""}
                      {item.sentiment ? ` · ${item.sentiment}` : ""}
                      {(item.rag_cases_count ?? 0) > 0 ? ` · RAG:${item.rag_cases_count}` : ""}
                    </Text>
                    {item.incident_reference ? (
                      <Text style={[styles.rowMeta, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {`Cluster ${item.incident_reference} (${item.incident_linked_count ?? 1} linked)`}
                      </Text>
                    ) : (item.duplicate_candidates_count ?? 0) > 0 ? (
                      <Text style={[styles.rowMeta, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {`${item.duplicate_candidates_count} duplicate match(es)`}
                      </Text>
                    ) : null}
                    {item.ai_summary ? (
                      <Text numberOfLines={2} style={[styles.rowMeta, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {`Advisory (Unverified): ${item.ai_summary}`}
                      </Text>
                    ) : null}
                    {item.policy_gate_reason ? (
                      <Text numberOfLines={1} style={[styles.rowMeta, { color: item.auto_close_blocked ? colors.statusDanger : colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {`Gate: ${item.policy_gate_reason}`}
                      </Text>
                    ) : null}
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.textMuted} />
                </Pressable>
              )}
            />
          </View>
        )}

        {activeTab === 2 && (
          reviewTabSlot ?? (
            <StaffReviewIncidentsTab
              user={user}
              permissions={permissions}
              onOpenCase={setSelectedRef}
            />
          )
        )}

        {activeTab === 3 && (
          clarifyTabSlot ?? (
            <StaffClarificationsTab onOpenCase={setSelectedRef} />
          )
        )}

        {activeTab === 4 && (
          <ScrollView contentContainerStyle={styles.pad}>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Account &amp; Security
              </Text>
              <Text style={[styles.rowMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                {user.display_name} · {user.email_masked}
              </Text>
              <ThemeSwatchPicker />
              {bioSupported && (
                <Pressable
                  onPress={() => {
                    const next = !bioEnabled;
                    setBioEnabled(next);
                    void biometricService.savePreference({ enabled: next, autoLockMinutes: 5 });
                    showToast("info", next ? "Biometric app lock enabled." : "Biometric app lock disabled.");
                  }}
                  style={styles.bioRow}
                >
                  <Feather name={bioEnabled ? "check-square" : "square"} size={18} color={colors.primary} />
                  <Text style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Biometric App Lock
                  </Text>
                </Pressable>
              )}
              <ActionButton onPress={onOpenChangePassword}>Change My Password</ActionButton>
              <ActionButton variant="outline" onPress={onOpenSessions}>
                Active Sessions &amp; Devices
              </ActionButton>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Operations &amp; Governance
              </Text>
              <ActionButton variant="outline" onPress={() => setTraceOpen(true)}>
                AI Agent Traces (8-Node Inspector)
              </ActionButton>
              {canManageTicker ? (
                <ActionButton variant="outline" onPress={() => setTickerOpen(true)}>
                  Updates Ticker Manager
                </ActionButton>
              ) : (
                <Text style={[styles.rowMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  Updates Ticker editing is restricted to State Admin &amp; Developer Main Admin.
                </Text>
              )}
              {canManageAccounts && (
                <ActionButton variant="outline" onPress={() => setAccountsOpen(true)}>
                  {user.role === "developer_main_admin" ? "Global Accounts Directory" : "Local Admin Accounts"}
                </ActionButton>
              )}
              <ActionButton variant="outline" onAction={handleExportQueuePdf}>
                Export Queue Snapshot (PDF)
              </ActionButton>
              <ActionButton variant="outline" onAction={handleRunDiagnostics}>
                Run Network &amp; Health Probe
              </ActionButton>
              {healthNote && (
                <Text style={[styles.rowMeta, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  {healthNote}
                </Text>
              )}
              {techSnapshot?.components.map((comp) => (
                <View key={comp.name} style={[styles.diagRow, { borderTopColor: colors.borderSubtle }]}>
                  <Text style={[styles.diagName, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {comp.name}
                  </Text>
                  <Text style={[styles.diagVal, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {comp.status} · {comp.detail}
                  </Text>
                </View>
              ))}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Guides &amp; Privacy
              </Text>
              <ActionButton variant="outline" onPress={() => setManualOpen(true)}>
                JanMitra Staff Manual
              </ActionButton>
              <ActionButton variant="outline" onPress={() => setTutorialOpen(true)}>
                Replay Staff Tutorial
              </ActionButton>
              <Text style={[styles.rowMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                Tokens are stored strictly in hardware-backed Expo SecureStore with zero hidden chain-of-thought and immutable audit logging on sensitive reads.
              </Text>
            </View>

            {opsExtrasSlot}

            <ActionButton variant="ghost" onAction={onSignOut}>
              Sign Out
            </ActionButton>
          </ScrollView>
        )}
      </View>

      <GrievanceDetailModal
        publicRef={selectedRef}
        onClose={() => setSelectedRef(null)}
        onUpdated={() => {
          void loadQueue(search, statusFilter);
          void loadDashboard();
        }}
      />
      <AnnouncementsManagerModal
        visible={tickerOpen}
        allowed={canManageTicker}
        onClose={() => setTickerOpen(false)}
      />
      <AgentTraceModal visible={traceOpen} onClose={() => setTraceOpen(false)} />
      <ScopedAccountsModal
        visible={accountsOpen}
        user={user}
        permissions={permissions}
        onClose={() => setAccountsOpen(false)}
      />
      <JanMitraManualModal visible={manualOpen} onClose={() => setManualOpen(false)} />
      <JanMitraTutorialModal visible={tutorialOpen} onClose={() => setTutorialOpen(false)} />

      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderTopColor: colors.borderSubtle }]}>
        {TABS.map((t) => {
          const active = activeTab === t.index;
          return (
            <Pressable
              key={t.index}
              onPress={() => onChangeTab(t.index)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={styles.tabItem}
            >
              <Feather name={t.icon} size={20} color={active ? colors.primary : colors.textMuted} />
              <Text
                style={[
                  styles.tabLbl,
                  {
                    color: active ? colors.primary : colors.textMuted,
                    fontFamily: resolveFont(fontsLoaded, active ? "latoBold" : "latoRegular"),
                  },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: 14, gap: 12, paddingBottom: 28 },
  heading: { fontSize: 20 },
  secTitle: { fontSize: 16 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpiCard: { flexGrow: 1, minWidth: 100, borderRadius: Radii.md, borderWidth: 1, padding: 12, alignItems: "center" },
  kpiVal: { fontSize: 22 },
  kpiLbl: { fontSize: 10, textTransform: "uppercase", marginTop: 2, textAlign: "center" },
  filterBar: { padding: 12, gap: 8, borderBottomWidth: 1 },
  searchInput: { minHeight: 42, borderRadius: Radii.md, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: { borderRadius: Radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  rowCard: { flexDirection: "row", alignItems: "center", borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 10 },
  rowCol: { flex: 1, gap: 3 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowTitle: { flex: 1, fontSize: 14 },
  rowMeta: { fontSize: 12 },
  sensBadge: { fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radii.pill, overflow: "hidden" },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 10 },
  bioRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  diagRow: { borderTopWidth: 1, paddingTop: 6, gap: 2 },
  diagName: { fontSize: 12 },
  diagVal: { fontSize: 11 },
  tabBar: { flexDirection: "row", borderTopWidth: 1, paddingVertical: 6 },
  tabItem: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 3 },
  tabLbl: { fontSize: 11 },
});
