import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Audio } from "expo-av";
import {
  normalizeTimestamp,
  sanitizeGrievanceId,
  SUPPORTED_LOCALES,
  type AuthUser,
  type LocaleCode,
  type OfflineDraft,
} from "@janmitra/shared";
import {
  ActionButton,
  AutoText,
  CopyableIdPill,
  DynamicFollowUpCardNative,
  EmptyState,
  ErrorState,
  EscalationTimelineCitizenCardNative,
  FeedbackNotice,
  LinkedTasksCitizenCardNative,
  SkeletonCard,
  VerificationStatusCitizenCardNative,
  useAutoTranslate,
  useToast,
} from "@/components";
import { mobileEnv } from "@/config/env";
import { CitizenChatScreen } from "@/screens/citizen/CitizenChatScreen";
import { GrievanceIntakeWizardScreen } from "@/screens/citizen/GrievanceIntakeWizardScreen";
import { biometricService } from "@/services/biometricService";
import { citizenExtensionsService } from "@/services/citizenExtensionsService";
import {
  citizenService,
  type CitizenGrievanceDetail,
  type CitizenGrievanceRow,
  type CitizenGrievanceSummary,
} from "@/services/citizenService";
import { draftStorageService } from "@/services/draftStorageService";
import { pdfExportService } from "@/services/pdfExportService";
import { secureTokenService } from "@/services/secureTokenService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

type CitizenTab = 0 | 1 | 2 | 3 | 4;

const TABS: { index: CitizenTab; label: string; icon: React.ComponentProps<typeof Feather>["name"] }[] = [
  { index: 0, label: "Home", icon: "home" },
  { index: 1, label: "Submit", icon: "plus-circle" },
  { index: 2, label: "Cases", icon: "folder" },
  { index: 3, label: "Track", icon: "search" },
  { index: 4, label: "Profile", icon: "user" },
];

interface CitizenWorkspaceScreenProps {
  user: AuthUser;
  activeTab: CitizenTab;
  onChangeTab: (tab: CitizenTab) => void;
  onUserUpdated: (user: AuthUser) => void;
  onIntakeDirtyChange: (dirty: boolean) => void;
  onOpenChangePassword: () => void;
  onOpenSessions: () => void;
  onOpenDeleteAccount: () => void;
  onOpenLiveTraces: () => void;
  onSignOut: () => Promise<void>;
}

/**
 * Citizen 5-Tab Persistent Workspace (Phase M7 / MOB-13):
 * 0: Home (5 KPI cards + quick actions)
 * 1: Submit (GrievanceIntakeWizardScreen in REGISTERED_CITIZEN mode)
 * 2: My Grievances (FlatList + pull-to-refresh + status filters + multi-select PDF export)
 * 3: Track / Detail (30-min edit/withdraw, scoped clarification reply, 5-star rating, demo dispute)
 * 4: Profile (Edit name/lang, Link Guest ID, Offline Drafts, Biometric toggle, Change PW, Sessions, Delete OTP, Sign Out)
 */
export function CitizenWorkspaceScreen({
  user,
  activeTab,
  onChangeTab,
  onUserUpdated,
  onIntakeDirtyChange,
  onOpenChangePassword,
  onOpenSessions,
  onOpenDeleteAccount,
  onOpenLiveTraces,
  onSignOut,
}: CitizenWorkspaceScreenProps) {
  const { colors, locale, setLocale, fontsLoaded } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const withdrawPh = useAutoTranslate("Optional reason for withdrawal…");
  const clarPh = useAutoTranslate("Type your clarification reply…");
  const feedbackPh = useAutoTranslate("Optional feedback comment…");
  const disputePh = useAutoTranslate("Explain why issue is not resolved…");

  // Dashboard + Cases
  const [summary, setSummary] = useState<CitizenGrievanceSummary>({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
  });
  const [cases, setCases] = useState<CitizenGrievanceRow[]>([]);
  const [casesLoading, setCasesLoading] = useState(true);
  const [casesError, setCasesError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRefs, setSelectedRefs] = useState<Record<string, boolean>>({});

  // Track / Detail
  const [trackRefInput, setTrackRefInput] = useState("");
  const [detail, setDetail] = useState<CitizenGrievanceDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editDesc, setEditDesc] = useState("");
  const [withdrawReason, setWithdrawReason] = useState("");
  const [clarReply, setClarReply] = useState("");
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [ladderDisputeReason, setLadderDisputeReason] = useState("");
  const [ladderRefreshTick, setLadderRefreshTick] = useState(0);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioSoundRef = React.useRef<Audio.Sound | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const stopVoicePlayback = useCallback(async () => {
    const s = audioSoundRef.current;
    audioSoundRef.current = null;
    if (s) {
      try {
        await s.stopAsync();
      } catch {
        // ignore
      }
      try {
        await s.unloadAsync();
      } catch {
        // ignore
      }
    }
    setPlayingAudioId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (audioSoundRef.current) {
        void audioSoundRef.current.unloadAsync().catch(() => {});
        audioSoundRef.current = null;
      }
    };
  }, []);

  const toggleCaseVoiceNote = useCallback(
    async (id: string, downloadUrl?: string) => {
      if (!downloadUrl) return;
      if (playingAudioId === id) {
        await stopVoicePlayback();
        return;
      }
      await stopVoicePlayback();
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
        const tok = secureTokenService.getCachedToken();
        const uri = downloadUrl.startsWith("http")
          ? downloadUrl
          : `${mobileEnv.apiBaseUrl}${downloadUrl}`;
        const { sound } = await Audio.Sound.createAsync(
          { uri, headers: tok ? { Authorization: `Bearer ${tok}` } : undefined },
          { shouldPlay: true },
        );
        audioSoundRef.current = sound;
        setPlayingAudioId(id);
        sound.setOnPlaybackStatusUpdate((st) => {
          if (st.isLoaded && st.didJustFinish) {
            void stopVoicePlayback();
          }
        });
      } catch {
        setPlayingAudioId(null);
        showToast("error", "Could not play voice note.");
      }
    },
    [playingAudioId, stopVoicePlayback, showToast],
  );

  // Profile & Drafts
  const [profName, setProfName] = useState(user.display_name);
  const [profLang, setProfLang] = useState<LocaleCode>(user.preferred_language || locale);
  useEffect(() => {
    setProfName(user.display_name);
    setProfLang(user.preferred_language || locale);
  }, [user.display_name, user.preferred_language, locale]);
  const [guestLinkRef, setGuestLinkRef] = useState("");
  const [drafts, setDrafts] = useState<OfflineDraft[]>([]);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);

  const loadCases = useCallback(async () => {
    setCasesError(null);
    try {
      const res = await citizenService.fetchMyGrievances({ page: 1, pageSize: 25 });
      if (res.data?.summary) setSummary(res.data.summary);
      setCases(res.data?.items ?? []);
    } catch (err) {
      setCasesError(err instanceof Error ? err.message : "Could not load your grievances.");
    } finally {
      setCasesLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCases();
    void draftStorageService.loadDrafts(user.id).then(setDrafts);
    void biometricService.isDeviceSupported().then(setBioSupported);
    void biometricService.loadPreference().then((p) => setBioEnabled(p.enabled));
  }, [loadCases, user.id]);

  const openDetail = useCallback(async (rawRef: string) => {
    const clean = sanitizeGrievanceId(rawRef);
    if (!clean) return;
    setDetailLoading(true);
    setDetailError(null);
    setTrackRefInput(clean);
    onChangeTab(3);
    try {
      const res = await citizenService.fetchMyGrievanceDetail(clean);
      const d = res.data ?? null;
      setDetail(d);
      setEditDesc(d?.description ?? "");
    } catch (err) {
      setDetail(null);
      setDetailError(err instanceof Error ? err.message : "Could not load grievance details.");
    } finally {
      setDetailLoading(false);
    }
  }, [onChangeTab]);

  const chosenRefs = Object.entries(selectedRefs)
    .filter(([, checked]) => checked)
    .map(([ref]) => ref);

  const handleExportSelected = async () => {
    if (chosenRefs.length === 0) return;
    const res = await citizenService.exportGrievancesReport(chosenRefs);
    if (res.data) {
      await pdfExportService.printAndShareMultiExport(res.data);
      showToast("success", `Exported ${res.data.count} grievance(s).`);
      setSelectedRefs({});
    }
  };

  if (activeTab === 1) {
    return (
      <GrievanceIntakeWizardScreen
        mode="REGISTERED_CITIZEN"
        onDirtyChange={onIntakeDirtyChange}
        onSubmitted={() => {
          void loadCases();
        }}
        onExit={() => {
          onIntakeDirtyChange(false);
          onChangeTab(0);
        }}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bgCream }]}>
      <View style={styles.body}>
        {/* Tab 0: Home Dashboard */}
        {activeTab === 0 && (
          <ScrollView
            contentContainerStyle={styles.scrollPad}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadCases(); }} colors={[colors.primary]} />}
          >
            <Text style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
              <AutoText>Welcome,</AutoText> {user.display_name}
            </Text>

            <View style={styles.kpiGrid}>
              {[
                { label: "Total", value: summary.total },
                { label: "Pending", value: summary.pending },
                { label: "In Progress", value: summary.in_progress },
                { label: "Resolved", value: summary.resolved },
                { label: "Rejected", value: summary.rejected },
              ].map((kpi) => (
                <View key={kpi.label} style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.kpiVal, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
                    {kpi.value}
                  </Text>
                  <AutoText style={[styles.kpiLbl, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {kpi.label}
                  </AutoText>
                </View>
              ))}
            </View>

            <ActionButton showArrow onPress={() => setChatOpen(true)}>
              AI Chat &amp; Voice Call
            </ActionButton>
            <ActionButton variant="outline" onPress={() => onChangeTab(1)}>
              File Full Grievance (Photos / Videos / PDFs)
            </ActionButton>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Recent Grievances
              </AutoText>
              {casesLoading ? (
                <SkeletonCard height={64} />
              ) : casesError ? (
                <ErrorState message={casesError} onRetry={() => void loadCases()} />
              ) : cases.length === 0 ? (
                <EmptyState
                  title="No grievances submitted yet."
                  description="Tap File New Grievance to report an issue with voice or media evidence."
                  ctaLabel="File Your First Grievance"
                  onCta={() => onChangeTab(1)}
                />
              ) : (
                cases.slice(0, 5).map((row) => (
                  <Pressable
                    key={row.public_reference}
                    onPress={() => void openDetail(row.public_reference)}
                    style={[styles.rowCard, { borderColor: colors.borderSubtle }]}
                  >
                    <View style={styles.rowCol}>
                      <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {row.title}
                      </Text>
                      <Text style={[styles.rowMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {row.public_reference} · {row.department_name}
                      </Text>
                    </View>
                    <Text style={[styles.pillTxt, { color: colors.primary, backgroundColor: colors.bgAlmond, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      {row.status.replace(/_/g, " ")}
                    </Text>
                  </Pressable>
                ))
              )}
            </View>
          </ScrollView>
        )}

        {/* Tab 2: My Grievances FlatList + Multi-Select PDF Export */}
        {activeTab === 2 && (
          <View style={styles.flex}>
            {chosenRefs.length > 0 && (
              <View style={[styles.exportBar, { backgroundColor: colors.bgGingerCream, borderBottomColor: colors.borderSubtle }]}>
                <AutoText style={[styles.rowMeta, tabularNums, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  {`${chosenRefs.length} selected`}
                </AutoText>
                <ActionButton size="sm" onAction={handleExportSelected}>
                  Export PDF
                </ActionButton>
              </View>
            )}
            <FlatList
              data={cases}
              keyExtractor={(item) => item.public_reference}
              contentContainerStyle={styles.scrollPad}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadCases(); }} colors={[colors.primary]} />}
              ListEmptyComponent={
                casesLoading ? (
                  <SkeletonCard height={84} />
                ) : casesError ? (
                  <ErrorState message={casesError} onRetry={() => void loadCases()} />
                ) : (
                  <EmptyState
                    title="No grievances submitted yet."
                    description="Your filed complaints will appear here."
                    ctaLabel="File New Grievance"
                    onCta={() => onChangeTab(1)}
                  />
                )
              }
              renderItem={({ item }) => {
                const checked = Boolean(selectedRefs[item.public_reference]);
                return (
                  <View style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: checked ? colors.primary : colors.borderSubtle }]}>
                    <Pressable
                      onPress={() =>
                        setSelectedRefs((prev) => ({ ...prev, [item.public_reference]: !checked }))
                      }
                      hitSlop={8}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                    >
                      <Feather name={checked ? "check-square" : "square"} size={18} color={checked ? colors.primary : colors.textMuted} />
                    </Pressable>
                    <Pressable style={styles.rowCol} onPress={() => void openDetail(item.public_reference)}>
                      <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {item.title}
                      </Text>
                      <Text style={[styles.rowMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {item.public_reference} · {item.status.replace(/_/g, " ")}
                      </Text>
                    </Pressable>
                    <Feather name="chevron-right" size={16} color={colors.textMuted} />
                  </View>
                );
              }}
            />
          </View>
        )}

        {/* Tab 3: Track & Detail (30-min edit/withdraw, clarification reply, 5-star rating, demo dispute) */}
        {activeTab === 3 && (
          <ScrollView contentContainerStyle={styles.scrollPad} keyboardShouldPersistTaps="handled">
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Track or Manage Grievance
              </AutoText>
              <View style={styles.inlineRow}>
                <TextInput
                  value={trackRefInput}
                  onChangeText={(v) => setTrackRefInput(v.toUpperCase())}
                  autoCapitalize="characters"
                  placeholder="GRV-2026-…"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, styles.flex, tabularNums, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                />
                <ActionButton size="sm" onAction={() => openDetail(trackRefInput)}>
                  Open
                </ActionButton>
              </View>
            </View>

            {detailLoading && <SkeletonCard height={120} />}
            {detailError && <ErrorState message={detailError} />}

            {detail && (
              <>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
                  <CopyableIdPill value={detail.public_reference} />
                  <Text style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                    {detail.title}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {detail.description}
                  </Text>
                  <Text style={[styles.rowMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    {detail.status.replace(/_/g, " ")} · {detail.department_name} · SLA:{" "}
                    {normalizeTimestamp(detail.resolution_due_at, locale).display}
                  </Text>
                </View>

                {/* Citizen-only Extensions 01, 03, 04, 07 (each self-hides if empty) */}
                {(detail.evidence ?? []).some((e) => e.file_kind === "AUDIO") && (
                  <View style={[styles.card, { backgroundColor: colors.statusSuccessBg, borderColor: colors.statusSuccessBorder }]}>
                    <View style={styles.inlineRow}>
                      <Feather name="volume-2" size={16} color={colors.statusSuccess} />
                      <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                        Attached Voice Note
                      </AutoText>
                    </View>
                    {(detail.evidence ?? [])
                      .filter((e) => e.file_kind === "AUDIO")
                      .map((ev) => {
                        const playing = playingAudioId === ev.id;
                        return (
                          <View
                            key={ev.id}
                            style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.statusSuccessBorder }]}
                          >
                            <View style={styles.rowCol}>
                              <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                                {ev.original_filename}
                              </Text>
                              <Text style={[styles.rowMeta, { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                                {`AUDIO · ${ev.scan_status}`}
                              </Text>
                            </View>
                            <ActionButton
                              size="sm"
                              onPress={() => void toggleCaseVoiceNote(ev.id, ev.download_url)}
                            >
                              {playing ? "Stop" : "Play"}
                            </ActionButton>
                          </View>
                        );
                      })}
                  </View>
                )}

                <DynamicFollowUpCardNative
                  publicRef={detail.public_reference}
                  onUpdated={() => void openDetail(detail.public_reference)}
                />
                <LinkedTasksCitizenCardNative publicRef={detail.public_reference} />
                <VerificationStatusCitizenCardNative publicRef={detail.public_reference} />
                <EscalationTimelineCitizenCardNative
                  publicRef={detail.public_reference}
                  refreshToken={ladderRefreshTick}
                />

                {/* 30-Minute Edit & Withdraw Window */}
                {detail.can_edit_or_withdraw ? (
                  <View style={[styles.card, { backgroundColor: colors.bgGingerCream, borderColor: colors.borderStrong }]}>
                    <FeedbackNotice
                      label="30-Minute Edit Window Active"
                      message={`You can edit or withdraw until ${normalizeTimestamp(detail.edit_window_expires_at, locale).display}.`}
                    />
                    <TextInput
                      value={editDesc}
                      onChangeText={setEditDesc}
                      multiline
                      style={[styles.input, styles.multiline, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                    />
                    <ActionButton
                      size="sm"
                      onAction={async () => {
                        await citizenService.editMyGrievance(detail.public_reference, {
                          description: editDesc,
                          expected_version: detail.version,
                        });
                        showToast("success", "Grievance updated.");
                        await openDetail(detail.public_reference);
                      }}
                    >
                      Save Edit
                    </ActionButton>
                    <TextInput
                      value={withdrawReason}
                      onChangeText={setWithdrawReason}
                      placeholder={withdrawPh}
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                    />
                    <ActionButton
                      variant="destructive"
                      size="sm"
                      onAction={async () => {
                        await citizenService.withdrawMyGrievance(detail.public_reference, withdrawReason);
                        showToast("info", "Grievance withdrawn.");
                        await openDetail(detail.public_reference);
                        await loadCases();
                      }}
                    >
                      Withdraw Grievance
                    </ActionButton>
                  </View>
                ) : (
                  <FeedbackNotice
                    label="Edit Window Closed"
                    message="The 30-minute citizen edit/withdraw window has expired. Your record is locked for official review."
                  />
                )}

                {/* Scoped Officer Clarification Replies (NO free chat!) */}
                {detail.clarifications.length > 0 && (
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                    <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                      Officer Clarification Request
                    </AutoText>
                    {detail.clarifications.map((c) => (
                      <View key={c.id} style={styles.clarBox}>
                        <Text style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                          {c.question}
                        </Text>
                        {c.responses.map((r) => (
                          <Text key={r.id} style={[styles.rowMeta, { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                            <AutoText>Reply:</AutoText> {r.response_text}
                          </Text>
                        ))}
                        {c.status !== "ANSWERED" && (
                          <View style={styles.inlineRow}>
                            <TextInput
                              value={clarReply}
                              onChangeText={setClarReply}
                              placeholder={clarPh}
                              placeholderTextColor={colors.textMuted}
                              style={[styles.input, styles.flex, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                            />
                            <ActionButton
                              size="sm"
                              disabled={clarReply.trim().length < 2}
                              onAction={async () => {
                                await citizenService.replyClarification(c.id, {
                                  response_text: clarReply.trim(),
                                  language: locale,
                                });
                                setClarReply("");
                                showToast("success", "Reply submitted.");
                                await openDetail(detail.public_reference);
                              }}
                            >
                              Send
                            </ActionButton>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                )}

                {/* 5-Star Feedback Rating */}
                {(detail.status === "RESOLVED" || detail.status === "CLOSED") && (
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                    <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                      Rate Resolution
                    </AutoText>
                    <View style={styles.inlineRow}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Pressable key={star} onPress={() => setRating(star)} hitSlop={8}>
                          <Feather
                            name="star"
                            size={24}
                            color={star <= rating ? colors.statusWarning : colors.borderStrong}
                          />
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      value={feedbackComment}
                      onChangeText={setFeedbackComment}
                      placeholder={feedbackPh}
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                    />
                    <ActionButton
                      size="sm"
                      onAction={async () => {
                        await citizenService.submitFeedback(detail.public_reference, {
                          rating,
                          comment: feedbackComment,
                        });
                        showToast("success", "Thank you for your feedback.");
                        await openDetail(detail.public_reference);
                      }}
                    >
                      Submit Rating
                    </ActionButton>
                  </View>
                )}

                {/* Before / After Resolution Photo Comparison */}
                {detail.before_after_evidence &&
                  (detail.before_after_evidence.before.length > 0 ||
                    detail.before_after_evidence.after.length > 0) && (
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
                      <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                        Before / After Verification
                      </AutoText>
                      {detail.before_after_evidence.before.map((img) => (
                        <View key={img.id} style={{ gap: 4 }}>
                          <Text style={[styles.rowMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                            {`Before: ${img.original_filename}`}
                          </Text>
                          {img.download_url ? (
                            <Image
                              source={{
                                uri: `${mobileEnv.apiBaseUrl}${img.download_url}`,
                                headers: secureTokenService.getCachedToken()
                                  ? { Authorization: `Bearer ${secureTokenService.getCachedToken()}` }
                                  : undefined,
                              }}
                              style={{ width: "100%", height: 150, borderRadius: Radii.md }}
                              resizeMode="cover"
                            />
                          ) : null}
                        </View>
                      ))}
                      {detail.before_after_evidence.after.map((img) => (
                        <View key={img.id} style={{ gap: 4 }}>
                          <Text style={[styles.rowMeta, { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                            {`After: ${img.original_filename}`}
                          </Text>
                          {img.download_url ? (
                            <Image
                              source={{
                                uri: `${mobileEnv.apiBaseUrl}${img.download_url}`,
                                headers: secureTokenService.getCachedToken()
                                  ? { Authorization: `Bearer ${secureTokenService.getCachedToken()}` }
                                  : undefined,
                              }}
                              style={{ width: "100%", height: 150, borderRadius: Radii.md }}
                              resizeMode="cover"
                            />
                          ) : null}
                        </View>
                      ))}
                    </View>
                  )}

                {/* Confirm Resolution OR Dispute & Auto-Reopen */}
                {detail.can_confirm_or_dispute && (
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
                    <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                      Verify Resolution
                    </AutoText>
                    <ActionButton
                      size="sm"
                      onAction={async () => {
                        await citizenService.confirmResolution(detail.public_reference);
                        showToast("success", "Resolution confirmed — case closed.");
                        await openDetail(detail.public_reference);
                      }}
                    >
                      Confirm Resolution (Close)
                    </ActionButton>
                    {/* Ext 07 (Citizen): Dispute & reopen same Case ID up the escalation ladder */}
                    <TextInput
                      value={ladderDisputeReason}
                      onChangeText={setLadderDisputeReason}
                      placeholder={disputePh}
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                    />
                    <ActionButton
                      variant="outline"
                      size="sm"
                      disabled={ladderDisputeReason.trim().length < 5}
                      onAction={async () => {
                        await citizenExtensionsService.submitLadderDispute(
                          detail.public_reference,
                          ladderDisputeReason.trim(),
                        );
                        setLadderDisputeReason("");
                        setLadderRefreshTick((v) => v + 1);
                        showToast("success", "Dispute raised — same case reopened and escalated.");
                        await openDetail(detail.public_reference);
                      }}
                    >
                      Dispute &amp; Reopen Same Case
                    </ActionButton>
                  </View>
                )}

                {/* Notifications & Action Updates */}
                {((detail.notifications?.length ?? 0) > 0 || (detail.work_orders?.length ?? 0) > 0) && (
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                    <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                      Notifications &amp; Webhooks
                    </AutoText>
                    {(detail.notifications ?? []).slice(0, 6).map((n, idx) => (
                      <Text key={`${n.event_type}-${idx}`} style={[styles.rowMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {`${n.channel}: ${n.event_type.replace(/_/g, " ")} (${n.status})`}
                      </Text>
                    ))}
                    {(detail.work_orders ?? []).slice(0, 3).map((w) => (
                      <Text key={w.external_reference} style={[styles.rowMeta, tabularNums, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                        {`${w.external_reference} · ${w.status} (${w.mock_mode ? "MOCK" : "LIVE"})`}
                      </Text>
                    ))}
                  </View>
                )}

                {/* Demo-Profile Dispute -> Auto-Reopen Loop */}
                {mobileEnv.appProfile === "hackfusion_demo" && (detail.status === "RESOLVED" || detail.status === "RESOLVED_PENDING_CITIZEN_CONFIRMATION" || detail.status === "CLOSED") && (
                  <View style={[styles.card, { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle }]}>
                    <AutoText style={[styles.secTitle, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                      Dispute &amp; Auto-Reopen
                    </AutoText>
                    <TextInput
                      value={disputeReason}
                      onChangeText={setDisputeReason}
                      placeholder={disputePh}
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                    />
                    <ActionButton
                      variant="outline"
                      size="sm"
                      disabled={disputeReason.trim().length < 5}
                      onAction={async () => {
                        await citizenService.submitDemoDispute(detail.public_reference, disputeReason.trim());
                        setDisputeReason("");
                        showToast("success", "Dispute filed — case automatically reopened!");
                        await openDetail(detail.public_reference);
                      }}
                    >
                      Submit Dispute &amp; Reopen
                    </ActionButton>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        )}

        {/* Tab 4: Profile, Drafts, Link Guest, Biometrics & Security */}
        {activeTab === 4 && (
          <ScrollView contentContainerStyle={styles.scrollPad} keyboardShouldPersistTaps="handled">
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Profile &amp; Preferences
              </AutoText>
              <TextInput
                value={profName}
                onChangeText={setProfName}
                style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
              />
              <View style={styles.chipRow}>
                {SUPPORTED_LOCALES.map((loc) => (
                  <Pressable
                    key={loc.code}
                    onPress={() => setProfLang(loc.code)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: profLang === loc.code ? colors.primary : colors.bgGingerCream,
                        borderColor: profLang === loc.code ? colors.primary : colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: profLang === loc.code ? "#FFFFFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold"), fontSize: 12 }}>
                      {loc.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <ActionButton
                size="sm"
                onAction={async () => {
                  const res = await citizenService.updateProfileMe({
                    display_name: profName.trim(),
                    preferred_language: profLang,
                  });
                  setLocale(profLang);
                  if (res.data) {
                    onUserUpdated({
                      ...user,
                      display_name: res.data.display_name,
                      preferred_language: res.data.preferred_language,
                    });
                  }
                  showToast("success", "Profile updated.");
                }}
              >
                Save Profile
              </ActionButton>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Link Prior Guest Grievance
              </AutoText>
              <View style={styles.inlineRow}>
                <TextInput
                  value={guestLinkRef}
                  onChangeText={(v) => setGuestLinkRef(v.toUpperCase())}
                  placeholder="GRV-2026-…"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, styles.flex, tabularNums, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
                />
                <ActionButton
                  size="sm"
                  disabled={guestLinkRef.trim().length < 6}
                  onAction={async () => {
                    await citizenService.linkGuestGrievance(guestLinkRef);
                    setGuestLinkRef("");
                    showToast("success", "Guest grievance linked.");
                    await loadCases();
                  }}
                >
                  Link
                </ActionButton>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Text style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                <AutoText>Saved Offline Drafts</AutoText> ({drafts.length})
              </Text>
              {drafts.length === 0 ? (
                <AutoText style={[styles.rowMeta, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  No local text drafts saved on this device.
                </AutoText>
              ) : (
                drafts.map((d) => (
                  <View key={d.localId} style={[styles.rowCard, { borderColor: colors.borderSubtle }]}>
                    <View style={styles.rowCol}>
                      <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.textPrimary }]}>{d.title || "Untitled Draft"}</Text>
                      <Text style={[styles.rowMeta, tabularNums, { color: colors.textMuted }]}>
                        {normalizeTimestamp(d.updatedAt, locale).display}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        void draftStorageService.removeDraft(user.id, d.localId).then(setDrafts)
                      }
                      hitSlop={8}
                    >
                      <Feather name="trash-2" size={16} color={colors.statusDanger} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <AutoText style={[styles.secTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Security &amp; Account
              </AutoText>
              {bioSupported && (
                <Pressable
                  onPress={() => {
                    const next = !bioEnabled;
                    setBioEnabled(next);
                    void biometricService.savePreference({ enabled: next, autoLockMinutes: 5 });
                    showToast("info", next ? "Biometric app lock enabled." : "Biometric app lock disabled.");
                  }}
                  style={styles.inlineRow}
                >
                  <Feather name={bioEnabled ? "check-square" : "square"} size={18} color={colors.primary} />
                  <AutoText style={[styles.rowTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    Biometric App Lock (returning sessions only)
                  </AutoText>
                </Pressable>
              )}
              <ActionButton onPress={onOpenChangePassword}>Change My Password</ActionButton>
              <ActionButton variant="outline" onPress={onOpenSessions}>
                Active Sessions &amp; Devices
              </ActionButton>
              <ActionButton variant="destructive" onPress={onOpenDeleteAccount}>
                Delete Account (Email OTP)
              </ActionButton>
              <ActionButton variant="ghost" onAction={onSignOut}>
                Sign Out
              </ActionButton>
            </View>
          </ScrollView>
        )}
      </View>

      {/* Persistent 5-Tab Bottom Bar */}
      <View
        style={[
          styles.tabBar,
          {
            paddingBottom: Math.max(insets.bottom, 6),
            backgroundColor: colors.surface,
            borderTopColor: colors.borderSubtle,
          },
        ]}
      >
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
              <AutoText
                style={[
                  styles.tabLbl,
                  {
                    color: active ? colors.primary : colors.textMuted,
                    fontFamily: resolveFont(fontsLoaded, active ? "latoBold" : "latoRegular"),
                  },
                ]}
              >
                {t.label}
              </AutoText>
            </Pressable>
          );
        })}
      </View>

      <CitizenChatScreen
        visible={chatOpen}
        user={user}
        onClose={() => setChatOpen(false)}
        onSubmitted={() => {
          void loadCases();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  body: { flex: 1 },
  scrollPad: { padding: 14, gap: 12, paddingBottom: 28 },
  heading: { fontSize: 20 },
  secTitle: { fontSize: 16 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpiCard: {
    flexGrow: 1,
    minWidth: 92,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
  },
  kpiVal: { fontSize: 22 },
  kpiLbl: { fontSize: 11, marginTop: 2 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 10 },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  rowCol: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14 },
  rowMeta: { fontSize: 12 },
  pillTxt: { fontSize: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radii.pill, overflow: "hidden" },
  exportBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  inlineRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingVertical: 10 },
  clarBox: { gap: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: Radii.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingVertical: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabLbl: { fontSize: 11 },
});
