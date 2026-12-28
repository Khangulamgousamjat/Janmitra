import React, { useRef, useState } from "react";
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
import type { AuthUser, LocaleCode } from "@janmitra/shared";
import {
  ActionButton,
  CopyableIdPill,
  useToast,
  VoiceRecorderNative,
} from "@/components";
import { citizenService, type PublicTrackingPayload } from "@/services/citizenService";
import { intakeService, type AdvisoryAnalysis } from "@/services/intakeService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

type ChatLanguage = LocaleCode | "hinglish";

const CHAT_LANGS: { code: ChatLanguage; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
  { code: "hinglish", label: "Hinglish" },
];

const COPY: Record<
  ChatLanguage,
  {
    greeting: string;
    placeholder: string;
    confirmBtn: string;
    submittedPrefix: string;
    trackNotFound: string;
    draftNote: string;
  }
> = {
  en: {
    greeting:
      "Namaste! Type or record your complaint in your own words — or paste a Grievance ID (GRV-2026-...) to track live status.",
    placeholder: "Type complaint or Grievance ID…",
    confirmBtn: "Confirm & Submit",
    submittedPrefix: "Submitted! Your Grievance ID:",
    trackNotFound: "Could not find that Grievance ID. Please double-check.",
    draftNote: "I structured your complaint below. Review and tap Confirm & Submit:",
  },
  hi: {
    greeting:
      "नमस्ते! अपनी शिकायत लिखें या बोलें — या स्थिति देखने के लिए शिकायत आईडी (GRV-2026-...) भेजें।",
    placeholder: "शिकायत या आईडी लिखें…",
    confirmBtn: "पुष्टि करें और दर्ज करें",
    submittedPrefix: "शिकायत दर्ज! आपकी आईडी:",
    trackNotFound: "यह शिकायत आईडी नहीं मिली। कृपया दोबारा जाँचें।",
    draftNote: "आपकी शिकायत का सारांश तैयार है। जाँचकर पुष्टि करें:",
  },
  mr: {
    greeting:
      "नमस्कार! तुमची तक्रार लिहा किंवा बोला — किंवा स्थिती पाहण्यासाठी तक्रार आयडी (GRV-2026-...) टाका.",
    placeholder: "तक्रार किंवा आयडी लिहा…",
    confirmBtn: "खात्री करा व नोंदवा",
    submittedPrefix: "तक्रार नोंदवली! तुमचा आयडी:",
    trackNotFound: "हा तक्रार आयडी सापडला नाही. कृपया पुन्हा तपासा.",
    draftNote: "तक्रार खाली तयार केली आहे. कृपया खात्री करा:",
  },
  hinglish: {
    greeting:
      "Namaste! Apni complaint simple Hinglish mein likho ya bolo — ya status check karne ke liye Grievance ID (GRV-2026-...) bhejo.",
    placeholder: "Complaint ya Grievance ID likho…",
    confirmBtn: "Confirm & Submit Karo",
    submittedPrefix: "Complaint submit ho gayi! Grievance ID:",
    trackNotFound: "Yeh Grievance ID nahi mili. Code check karke phir bhejo.",
    draftNote: "Maine aapki complaint structure kar di hai. Check karke confirm karo:",
  },
};

type ChatEntry =
  | { id: string; role: "assistant" | "user"; text: string }
  | {
      id: string;
      role: "assistant";
      kind: "draft";
      text: string;
      rawText: string;
      analysis: AdvisoryAnalysis;
      submittedRef?: string;
    }
  | {
      id: string;
      role: "assistant";
      kind: "track";
      text: string;
      tracking: PublicTrackingPayload;
    };

const GRV_REF_RE = /\b(GRV-\d{4}-[A-Z0-9]{4,12})\b/i;

export function CitizenChatScreen({
  visible,
  user,
  onClose,
}: {
  visible: boolean;
  user: AuthUser;
  onClose: () => void;
}) {
  const { colors, fontsLoaded, locale } = useAppTheme();
  const { showToast } = useToast();
  const [chatLang, setChatLang] = useState<ChatLanguage>(locale);
  const c = COPY[chatLang];

  const [entries, setEntries] = useState<ChatEntry[]>([
    { id: "init", role: "assistant", text: COPY[locale].greeting },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [declAccepted, setDeclAccepted] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;
    setInput("");
    setEntries((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
    setBusy(true);

    try {
      const refMatch = text.match(GRV_REF_RE);
      if (refMatch && refMatch[1]) {
        try {
          const res = await citizenService.fetchPublicStatus(refMatch[1].toUpperCase());
          if (res.data) {
            setEntries((prev) => [
              ...prev,
              {
                id: `t-${Date.now()}`,
                role: "assistant",
                kind: "track",
                text: `${res.data!.public_reference} · ${res.data!.status.replace(/_/g, " ")}`,
                tracking: res.data!,
              },
            ]);
            return;
          }
        } catch {
          setEntries((prev) => [
            ...prev,
            { id: `nf-${Date.now()}`, role: "assistant", text: c.trackNotFound },
          ]);
          return;
        }
      }

      const analysis = await intakeService.structureComplaint({
        raw_text: text,
        language: chatLang,
      });
      setDeclAccepted(false);
      setEntries((prev) => [
        ...prev,
        {
          id: `d-${Date.now()}`,
          role: "assistant",
          kind: "draft",
          text: c.draftNote,
          rawText: text,
          analysis,
        },
      ]);
    } catch (err) {
      setEntries((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: err instanceof Error ? err.message : "Could not process message right now.",
        },
      ]);
    } finally {
      setBusy(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
  };

  const handleConfirm = async (entryId: string, rawText: string, analysis: AdvisoryAnalysis) => {
    if (!declAccepted) {
      showToast("warning", "Please confirm accuracy declaration before submitting.");
      return;
    }
    const submitLocale: LocaleCode = chatLang === "hinglish" ? "hi" : chatLang;
    const draft = await intakeService.createDraft({
      submission_mode: "REGISTERED_CITIZEN",
      locale: submitLocale,
      payload: {
        title: analysis.suggested_title || rawText.slice(0, 90),
        description: analysis.ai_summary || rawText,
        category_id: analysis.suggested_category_id || "C001",
      },
    });
    const receipt = await intakeService.submitGrievanceAtomic({
      idempotencyKey: `mchat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      payload: {
        draft_id: draft.data!.id,
        title: (analysis.suggested_title || rawText.slice(0, 90)).slice(0, 200),
        description: (analysis.ai_summary || rawText).slice(0, 4000),
        language: submitLocale,
        category_id: analysis.suggested_category_id || "C001",
        taluka_code: analysis.extracted_location?.taluka_code ?? undefined,
        address: analysis.extracted_location?.address ?? "",
        landmark: analysis.extracted_location?.landmark ?? "",
        accuracy_accepted: true,
        evidence_relevance_accepted: true,
        consequences_accepted: true,
      },
    });
    const ref = receipt.public_reference;
    setEntries((prev) => [
      ...prev.map((e) => (e.id === entryId && "kind" in e && e.kind === "draft" ? { ...e, submittedRef: ref } : e)),
      { id: `done-${Date.now()}`, role: "assistant", text: `${c.submittedPrefix} ${ref}` },
    ]);
    showToast("success", `Submitted: ${ref}`);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <Text style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
            Citizen Chat Assistant
          </Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close chat assistant">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        {/* Chat-Only Language Switcher: EN | हिंदी | मराठी | Hinglish */}
        <View style={[styles.langBar, { backgroundColor: colors.bgGingerCream, borderBottomColor: colors.borderSubtle }]}>
          {CHAT_LANGS.map((opt) => {
            const active = chatLang === opt.code;
            return (
              <Pressable
                key={opt.code}
                onPress={() => setChatLang(opt.code)}
                style={[
                  styles.langChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.borderStrong,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, color: active ? "#FFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.feed}>
          {entries.map((entry) => {
            const isUser = entry.role === "user";
            return (
              <View
                key={entry.id}
                style={[
                  styles.bubble,
                  {
                    alignSelf: isUser ? "flex-end" : "flex-start",
                    backgroundColor: isUser ? colors.primary : colors.surface,
                    borderColor: isUser ? colors.primary : colors.borderSubtle,
                  },
                ]}
              >
                <Text style={{ fontSize: 14, lineHeight: 20, color: isUser ? "#FFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }}>
                  {entry.text}
                </Text>
                {"kind" in entry && entry.kind === "track" && (
                  <View style={styles.cardInner}>
                    <CopyableIdPill value={entry.tracking.public_reference} />
                    <Text style={[tabularNums, { fontSize: 12, color: colors.textSecondary }]}>
                      {`${entry.tracking.department_name} · ${entry.tracking.status.replace(/_/g, " ")}`}
                    </Text>
                  </View>
                )}
                {"kind" in entry && entry.kind === "draft" && (
                  <View style={[styles.cardInner, { borderColor: colors.primary }]}>
                    {entry.submittedRef ? (
                      <CopyableIdPill value={entry.submittedRef} />
                    ) : (
                      <>
                        <Text style={{ fontSize: 12, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                          {entry.analysis.suggested_category_name ?? "General Issue"}
                          {entry.analysis.advisory_urgency ? ` · ${entry.analysis.advisory_urgency.level}` : ""}
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textPrimary }}>
                          {entry.analysis.ai_summary}
                        </Text>
                        <Pressable
                          onPress={() => setDeclAccepted((v) => !v)}
                          style={styles.checkRow}
                        >
                          <Feather
                            name={declAccepted ? "check-square" : "square"}
                            size={16}
                            color={colors.primary}
                          />
                          <Text style={{ flex: 1, fontSize: 11, color: colors.textMuted }}>
                            I confirm details are accurate and directly related to this issue ({user.display_name}).
                          </Text>
                        </Pressable>
                        <ActionButton
                          size="sm"
                          onAction={() => handleConfirm(entry.id, entry.rawText, entry.analysis)}
                        >
                          {c.confirmBtn}
                        </ActionButton>
                      </>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        <View style={[styles.composerWrap, { backgroundColor: colors.surface, borderTopColor: colors.borderSubtle }]}>
          <VoiceRecorderNative
            language={chatLang === "hinglish" ? "hi" : chatLang}
            onTranscript={(txt: string) => setInput((prev) => (prev ? `${prev} ${txt}` : txt))}
          />
          <View style={styles.composerRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={c.placeholder}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />
            <ActionButton size="sm" isLoading={busy} onAction={() => handleSend()}>
              Send
            </ActionButton>
          </View>
        </View>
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
  title: { fontSize: 18 },
  langBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  langChip: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  feed: { padding: 14, gap: 10 },
  bubble: {
    maxWidth: "88%",
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  cardInner: {
    marginTop: 4,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: "#E5D6C5",
    padding: 10,
    gap: 8,
    backgroundColor: "#FFFDF9",
  },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  composerWrap: { borderTopWidth: 1, padding: 12, gap: 8 },
  composerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
});
