import React, { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  ActionButton,
  ConfirmationModal,
  ErrorState,
  FeedbackNotice,
  FieldError,
  PermissionDeniedState,
  SkeletonCard,
  useToast,
} from "@/components";
import { MobileApiError } from "@/services/apiClient";
import {
  staffOpsService,
  validateTickerLinkUrl,
  type AdminAnnouncementItem,
} from "@/services/staffOpsService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface AnnouncementsManagerModalProps {
  visible: boolean;
  allowed: boolean;
  onClose: () => void;
}

/**
 * Self-Service Updates Ticker Manager (APR-050 — ONLY state_admin & developer_main_admin):
 * Create/update/delete multilingual (en/hi/mr) portal announcements.
 * Preserves unsaved edits on HTTP 409 version conflict with explicit Reload Latest option.
 */
export function AnnouncementsManagerModal({
  visible,
  allowed,
  onClose,
}: AnnouncementsManagerModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [items, setItems] = useState<AdminAnnouncementItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState(false);

  const [editing, setEditing] = useState<AdminAnnouncementItem | null>(null);
  const [msgEn, setMsgEn] = useState("");
  const [msgHi, setMsgHi] = useState("");
  const [msgMr, setMsgMr] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminAnnouncementItem | null>(null);

  const loadList = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await staffOpsService.fetchAdminAnnouncements();
      setItems(res.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load announcements.");
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    if (visible && allowed) {
      setConflictBanner(false);
      void loadList();
    }
  }, [visible, allowed, loadList]);

  const resetForm = () => {
    setEditing(null);
    setMsgEn("");
    setMsgHi("");
    setMsgMr("");
    setLinkUrl("");
    setIsPinned(false);
    setIsActive(true);
    setFormError(null);
    setConflictBanner(false);
  };

  const startEdit = (item: AdminAnnouncementItem) => {
    setEditing(item);
    setMsgEn(item.message_en);
    setMsgHi(item.message_hi ?? "");
    setMsgMr(item.message_mr ?? "");
    setLinkUrl(item.link_url ?? "");
    setIsPinned(item.is_pinned);
    setIsActive(item.is_active);
    setFormError(null);
    setConflictBanner(false);
  };

  const handleSave = async () => {
    setFormError(null);
    setConflictBanner(false);
    if (msgEn.trim().length < 5) {
      setFormError("English ticker message must be at least 5 characters.");
      return;
    }
    const urlCheck = validateTickerLinkUrl(linkUrl);
    if (!urlCheck.ok) {
      setFormError(urlCheck.error ?? "Invalid link URL.");
      return;
    }

    try {
      if (editing) {
        await staffOpsService.updateAnnouncement(editing.id, {
          message_en: msgEn.trim(),
          message_hi: msgHi.trim() || null,
          message_mr: msgMr.trim() || null,
          link_url: urlCheck.normalized,
          is_pinned: isPinned,
          is_active: isActive,
          expected_version: editing.version,
        });
        showToast("success", "Ticker announcement updated.");
      } else {
        await staffOpsService.createAnnouncement({
          message_en: msgEn.trim(),
          message_hi: msgHi.trim() || null,
          message_mr: msgMr.trim() || null,
          link_url: urlCheck.normalized,
          is_pinned: isPinned,
          is_active: isActive,
          display_order: items.length + 1,
        });
        showToast("success", "Ticker announcement published.");
      }
      resetForm();
      await loadList();
    } catch (err) {
      if (err instanceof MobileApiError && err.isConflict) {
        setConflictBanner(true);
        showToast("warning", "Version conflict — reload latest while keeping your edits.");
      } else {
        setFormError(err instanceof Error ? err.message : "Could not save announcement.");
      }
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    try {
      await staffOpsService.deleteAnnouncement(targetId);
      showToast("success", "Ticker announcement deleted.");
      if (editing?.id === targetId) resetForm();
      await loadList();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not delete announcement.");
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
            Updates Ticker Manager
          </Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close ticker manager">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        {!allowed ? (
          <View style={styles.pad}>
            <PermissionDeniedState message="Only State Admin and Developer Main Admin can manage the live Updates Ticker." />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
            <FeedbackNotice
              label="Live Portal Sync"
              message="Changes appear on both Web and Mobile Welcome ticker on refresh — no app update required. Every edit is audit-logged."
            />

            {conflictBanner && (
              <View style={[styles.conflictCard, { backgroundColor: colors.statusWarningBg, borderColor: colors.statusWarningBorder }]}>
                <Text style={{ color: colors.statusWarning, fontSize: 12, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                  Updated by another admin. Your draft text is preserved below.
                </Text>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    void loadList();
                    setConflictBanner(false);
                  }}
                >
                  Reload Latest
                </ActionButton>
              </View>
            )}

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                {editing ? `Edit Notice (v${editing.version})` : "Publish New Notice"}
              </Text>
              <TextInput
                value={msgEn}
                onChangeText={setMsgEn}
                placeholder="English ticker text (min 5 chars) *"
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
              />
              <TextInput
                value={msgHi}
                onChangeText={setMsgHi}
                placeholder="हिंदी संदेश (optional)"
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, { borderColor: colors.borderSubtle, color: colors.textPrimary }]}
              />
              <TextInput
                value={msgMr}
                onChangeText={setMsgMr}
                placeholder="मराठी संदेश (optional)"
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, { borderColor: colors.borderSubtle, color: colors.textPrimary }]}
              />
              <TextInput
                value={linkUrl}
                onChangeText={setLinkUrl}
                placeholder="Optional safe link (/path or https://...)"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.inputSingle, { borderColor: colors.borderSubtle, color: colors.textPrimary }]}
              />

              <View style={styles.toggleRow}>
                <Pressable onPress={() => setIsActive((v) => !v)} style={styles.toggle}>
                  <Feather name={isActive ? "check-square" : "square"} size={18} color={colors.primary} />
                  <Text style={{ color: colors.textPrimary, fontSize: 13, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                    Active
                  </Text>
                </Pressable>
                <Pressable onPress={() => setIsPinned((v) => !v)} style={styles.toggle}>
                  <Feather name={isPinned ? "check-square" : "square"} size={18} color={colors.primary} />
                  <Text style={{ color: colors.textPrimary, fontSize: 13, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                    Pinned
                  </Text>
                </Pressable>
              </View>

              <FieldError message={formError} />

              <View style={styles.btnRow}>
                <View style={styles.flex}>
                  <ActionButton onAction={handleSave}>
                    {editing ? "Save Changes" : "Publish Notice"}
                  </ActionButton>
                </View>
                {editing && (
                  <ActionButton variant="outline" onPress={resetForm}>
                    Cancel
                  </ActionButton>
                )}
              </View>
            </View>

            {loading && items.length === 0 ? (
              <SkeletonCard height={90} />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void loadList()} />
            ) : (
              items.map((item) => (
                <View key={item.id} style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                  <Text style={[styles.itemText, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                    {item.message_en}
                  </Text>
                  <Text style={[styles.meta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    v{item.version} · {item.is_active ? "ACTIVE" : "PAUSED"}
                    {item.is_pinned ? " · PINNED" : ""}
                    {item.link_url ? ` · ${item.link_url}` : ""}
                  </Text>
                  <View style={styles.btnRow}>
                    <ActionButton variant="outline" size="sm" onPress={() => startEdit(item)}>
                      Edit
                    </ActionButton>
                    <ActionButton variant="ghost" size="sm" onPress={() => setDeleteTarget(item)}>
                      Delete
                    </ActionButton>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}

        <ConfirmationModal
          visible={Boolean(deleteTarget)}
          title="Delete Ticker Notice?"
          message="This permanently removes the notice from both Web and Mobile Welcome tickers (audited)."
          confirmLabel="Delete"
          destructive
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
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
  headerTitle: { fontSize: 18 },
  pad: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 10 },
  cardTitle: { fontSize: 15 },
  conflictCard: { borderRadius: Radii.md, borderWidth: 1, padding: 12, gap: 8 },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: 10,
    fontSize: 14,
    lineHeight: 21,
    textAlignVertical: "top",
  },
  inputSingle: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  toggleRow: { flexDirection: "row", gap: 20, paddingVertical: 2 },
  toggle: { flexDirection: "row", alignItems: "center", gap: 6 },
  btnRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  itemCard: { borderRadius: Radii.lg, borderWidth: 1, padding: 12, gap: 6 },
  itemText: { fontSize: 13, lineHeight: 19 },
  meta: { fontSize: 11 },
});
