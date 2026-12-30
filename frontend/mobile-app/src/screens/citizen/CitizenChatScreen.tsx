import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import {
  isValidEmail,
  isValidIndianMobile,
  type AuthUser,
  type LocaleCode,
} from "@janmitra/shared";
import {
  ActionButton,
  CopyableIdPill,
  TurnstileWidgetNative,
  useToast,
  VoiceRecorderNative,
} from "@/components";
import { citizenService, type PublicTrackingPayload } from "@/services/citizenService";
import { intakeService, type AdvisoryAnalysis, type UploadableFile } from "@/services/intakeService";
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
    headerTitle: string;
    guestSubtitle: string;
    signedInPrefix: string;
    greeting: string;
    placeholder: string;
    sendBtn: string;
    confirmBtn: string;
    submittedPrefix: string;
    trackNotFound: string;
    draftNote: string;
    guestNote: string;
    guestEmailPlaceholder: string;
    guestMobilePlaceholder: string;
    locationLabel: string;
    suggestedLabel: string;
    advisoryNote: string;
    decl1: string;
    decl2: string;
    decl3: string;
  }
> = {
  en: {
    headerTitle: "Citizen Chat Assistant",
    guestSubtitle: "Guest Mode · No login required",
    signedInPrefix: "Signed in as",
    greeting:
      "Namaste! Type or record your complaint in your own words — or paste a Grievance ID (GRV-2026-...) to track live status.",
    placeholder: "Type complaint or Grievance ID…",
    sendBtn: "Send",
    confirmBtn: "Confirm & Submit",
    submittedPrefix: "Submitted! Your Grievance ID:",
    trackNotFound: "Could not find that Grievance ID. Please double-check.",
    draftNote: "I structured your complaint below. Review and tap Confirm & Submit:",
    guestNote: "Guest mode — enter email & mobile to receive your receipt (no login required).",
    guestEmailPlaceholder: "Email for receipt (e.g. you@example.com)",
    guestMobilePlaceholder: "10-digit Indian mobile number",
    locationLabel: "Location:",
    suggestedLabel: "Suggested detail:",
    advisoryNote: "Advisory draft only — routed directly to the assigned department on the shared portal.",
    decl1: "1. Information is true and accurate to my knowledge",
    decl2: "2. Complaint details directly relate to this civic issue.",
    decl3: "3. I understand false reporting may carry legal consequences.",
  },
  hi: {
    headerTitle: "नागरिक चैट सहायक",
    guestSubtitle: "गेस्ट मोड · लॉगिन आवश्यक नहीं",
    signedInPrefix: "लॉगिन:",
    greeting:
      "नमस्ते! अपनी शिकायत लिखें या बोलें — या स्थिति देखने के लिए शिकायत आईडी (GRV-2026-...) भेजें।",
    placeholder: "शिकायत या आईडी लिखें…",
    sendBtn: "भेजें",
    confirmBtn: "पुष्टि करें और दर्ज करें",
    submittedPrefix: "शिकायत दर्ज! आपकी आईडी:",
    trackNotFound: "यह शिकायत आईडी नहीं मिली। कृपया दोबारा जाँचें।",
    draftNote: "आपकी शिकायत का सारांश तैयार है। जाँचकर पुष्टि करें:",
    guestNote: "गेस्ट मोड — बिना लॉगिन के रसीद पाने हेतु ईमेल व मोबाइल नंबर दर्ज करें।",
    guestEmailPlaceholder: "रसीद के लिए ईमेल (जैसे you@example.com)",
    guestMobilePlaceholder: "10 अंकों का मोबाइल नंबर",
    locationLabel: "स्थान:",
    suggestedLabel: "अतिरिक्त जानकारी सुझाव:",
    advisoryNote: "केवल परामर्श मसुदा — पुष्टि के बाद सीधे संबंधित विभाग को भेजा जाएगा।",
    decl1: "1. दी गई जानकारी मेरी जानकारी के अनुसार सही व सटीक है",
    decl2: "2. शिकायत का विवरण सीधे इसी जन-समस्या से जुड़ा है।",
    decl3: "3. गलत शिकायत दर्ज करने के कानूनी परिणाम मैं समझता/समझती हूँ।",
  },
  mr: {
    headerTitle: "नागरिक चॅट सहाय्यक",
    guestSubtitle: "गेस्ट मोड · लॉगिन आवश्यक नाही",
    signedInPrefix: "साइन इन:",
    greeting:
      "नमस्कार! तुमची तक्रार लिहा किंवा बोला — किंवा स्थिती पाहण्यासाठी तक्रार आयडी (GRV-2026-...) टाका.",
    placeholder: "तक्रार किंवा आयडी लिहा…",
    sendBtn: "पाठवा",
    confirmBtn: "खात्री करा व नोंदवा",
    submittedPrefix: "तक्रार नोंदवली! तुमचा आयडी:",
    trackNotFound: "हा तक्रार आयडी सापडला नाही. कृपया पुन्हा तपासा.",
    draftNote: "तक्रार खाली तयार केली आहे. कृपया खात्री करा:",
    guestNote: "गेस्ट मोड — लॉगिनशिवाय पावतीसाठी ईमेल व मोबाईल नंबर टाका.",
    guestEmailPlaceholder: "पावतीसाठी ईमेल (उदा. you@example.com)",
    guestMobilePlaceholder: "10 अंकी मोबाईल नंबर",
    locationLabel: "ठिकाण:",
    suggestedLabel: "सुचवलेला तपशील:",
    advisoryNote: "हा केवळ प्राथमिक मसुदा आहे — खात्री केल्यावर थेट संबंधित विभागाकडे पाठवला जाईल.",
    decl1: "1. माझ्या माहितीनुसार ही माहिती खरी व अचूक आहे",
    decl2: "2. तक्रारीचा तपशील थेट या नागरी समस्येशी संबंधित आहे.",
    decl3: "3. खोटी तक्रार नोंदवण्याचे कायदेशीर परिणाम मला माहीत आहेत.",
  },
  hinglish: {
    headerTitle: "Citizen Chat Assistant",
    guestSubtitle: "Guest Mode · Bina login ke",
    signedInPrefix: "Signed in:",
    greeting:
      "Namaste! Apni complaint simple Hinglish mein likho ya bolo — ya status check karne ke liye Grievance ID (GRV-2026-...) bhejo.",
    placeholder: "Complaint ya Grievance ID likho…",
    sendBtn: "Bhejo",
    confirmBtn: "Confirm & Submit Karo",
    submittedPrefix: "Complaint submit ho gayi! Grievance ID:",
    trackNotFound: "Yeh Grievance ID nahi mili. Code check karke phir bhejo.",
    draftNote: "Maine aapki complaint structure kar di hai. Check karke confirm karo:",
    guestNote: "Guest mode — bina login ke receipt ke liye email aur 10-digit mobile daalo.",
    guestEmailPlaceholder: "Receipt ke liye email (e.g. you@example.com)",
    guestMobilePlaceholder: "10-digit Indian mobile number",
    locationLabel: "Location:",
    suggestedLabel: "Suggested detail:",
    advisoryNote: "Advisory draft hai — confirm karne par seedha department portal par route hoga.",
    decl1: "1. Meri samajh se yeh sabhi jaankari sahi aur accurate hai",
    decl2: "2. Complaint details seedha isi civic issue se judi hain.",
    decl3: "3. Galat reporting par legal action ho sakta hai, yeh mujhe pata hai.",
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
  user: AuthUser | null;
  onClose: () => void;
}) {
  const { colors, fontsLoaded, locale } = useAppTheme();
  const { showToast } = useToast();
  const isGuest = !user;
  const [chatLang, setChatLang] = useState<ChatLanguage>(locale);
  const c = COPY[chatLang];

  const [entries, setEntries] = useState<ChatEntry[]>([
    { id: "init", role: "assistant", text: COPY[locale].greeting },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [declAccuracy, setDeclAccuracy] = useState(false);
  const [declEvidence, setDeclEvidence] = useState(false);
  const [declConsequences, setDeclConsequences] = useState(false);
  const lastAudioRef = useRef<UploadableFile | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (visible) {
      setChatLang(locale);
    }
  }, [visible, locale]);

  useEffect(() => {
    setEntries((prev) =>
      prev.map((e) => (e.id === "init" ? { ...e, text: COPY[chatLang].greeting } : e)),
    );
  }, [chatLang]);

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
      setDeclAccuracy(false);
      setDeclEvidence(false);
      setDeclConsequences(false);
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
    const cleanGuestEmail = guestEmail.trim().toLowerCase();
    const cleanGuestMobile = guestMobile.trim();
    if (isGuest) {
      if (!isValidEmail(cleanGuestEmail)) {
        showToast("warning", "Enter a valid email address to receive your receipt.");
        return;
      }
      if (!isValidIndianMobile(cleanGuestMobile)) {
        showToast("warning", "Enter a valid 10-digit Indian mobile number.");
        return;
      }
    }
    if (!declAccuracy || !declEvidence || !declConsequences) {
      showToast("warning", "Please confirm all 3 mandatory declarations before submitting.");
      return;
    }

    const submitLocale: LocaleCode = chatLang === "hinglish" ? "hi" : chatLang;
    try {
      const draft = await intakeService.createDraft({
        submission_mode: isGuest ? "GUEST" : "REGISTERED_CITIZEN",
        locale: submitLocale,
        guest_email: isGuest ? cleanGuestEmail : undefined,
        guest_mobile: isGuest ? cleanGuestMobile : undefined,
        payload: {
          title: analysis.suggested_title || rawText.slice(0, 90),
          description: analysis.ai_summary || rawText,
          category_id: analysis.suggested_category_id || "C001",
          taluka_code: analysis.extracted_location?.taluka_code ?? undefined,
          address: analysis.extracted_location?.address ?? "",
          landmark: analysis.extracted_location?.landmark ?? "",
        },
      });
      const draftData = draft.data;
      if (!draftData?.id) {
        throw new Error("Could not initialize complaint draft.");
      }

      if (lastAudioRef.current) {
        await intakeService
          .uploadEvidence(draftData.id, lastAudioRef.current, isGuest ? draftData.guest_draft_token : null)
          .catch(() => {
            // Keep submission flowing even if optional voice note upload fails.
          });
      }

      const receipt = await intakeService.submitGrievanceAtomic({
        idempotencyKey: `mchat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        guestDraftToken: isGuest ? draftData.guest_draft_token : null,
        captchaToken: isGuest ? captchaToken : null,
        payload: {
          draft_id: draftData.id,
          title: (analysis.suggested_title || rawText.slice(0, 90)).slice(0, 200),
          description: (analysis.ai_summary || rawText).slice(0, 4000),
          language: submitLocale,
          category_id: analysis.suggested_category_id || "C001",
          taluka_code: analysis.extracted_location?.taluka_code ?? undefined,
          address: analysis.extracted_location?.address ?? "",
          landmark: analysis.extracted_location?.landmark ?? "",
          guest_email: isGuest ? cleanGuestEmail : undefined,
          guest_mobile: isGuest ? cleanGuestMobile : undefined,
          accuracy_accepted: true,
          evidence_relevance_accepted: true,
          consequences_accepted: true,
        },
      });
      const ref = receipt.public_reference;
      lastAudioRef.current = null;
      setEntries((prev) => [
        ...prev.map((e) =>
          e.id === entryId && "kind" in e && e.kind === "draft" ? { ...e, submittedRef: ref } : e,
        ),
        { id: `done-${Date.now()}`, role: "assistant", text: `${c.submittedPrefix} ${ref}` },
      ]);
      showToast("success", `Submitted: ${ref}`);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      if (isGuest && captchaToken) setCaptchaReset((v) => v + 1);
      showToast("error", err instanceof Error ? err.message : "Could not submit grievance.");
      throw err;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={["top", "bottom"]} style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <View>
            <Text style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
              {c.headerTitle}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }}>
              {isGuest ? c.guestSubtitle : `${c.signedInPrefix} ${user.display_name}`}
            </Text>
          </View>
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
                  <View style={[styles.cardInner, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                    <CopyableIdPill value={entry.tracking.public_reference} />
                    <Text style={[tabularNums, { fontSize: 12, color: colors.textSecondary }]}>
                      {`${entry.tracking.department_name} · ${entry.tracking.status.replace(/_/g, " ")}`}
                    </Text>
                  </View>
                )}
                {"kind" in entry && entry.kind === "draft" && (
                  <View style={[styles.cardInner, { backgroundColor: colors.bgCream, borderColor: colors.primary }]}>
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
                        {entry.analysis.extracted_location?.taluka_name ? (
                          <Text style={{ fontSize: 11, color: colors.textMuted }}>
                            {c.locationLabel} {entry.analysis.extracted_location.taluka_name}
                          </Text>
                        ) : null}
                        {(entry.analysis.missing_details?.length ?? 0) > 0 ? (
                          <Text style={{ fontSize: 11, color: colors.statusWarning }}>
                            {c.suggestedLabel} {entry.analysis.missing_details![0]!.prompt}
                          </Text>
                        ) : null}
                        <Text style={{ fontSize: 10, color: colors.textMuted, fontStyle: "italic" }}>
                          {c.advisoryNote}
                        </Text>

                        {isGuest && (
                          <View style={styles.guestFields}>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                              {c.guestNote}
                            </Text>
                            <TextInput
                              value={guestEmail}
                              onChangeText={setGuestEmail}
                              autoCapitalize="none"
                              autoCorrect={false}
                              keyboardType="email-address"
                              placeholder={c.guestEmailPlaceholder}
                              placeholderTextColor={colors.textMuted}
                              style={[styles.guestInput, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                            />
                            <TextInput
                              value={guestMobile}
                              onChangeText={setGuestMobile}
                              keyboardType="phone-pad"
                              placeholder={c.guestMobilePlaceholder}
                              placeholderTextColor={colors.textMuted}
                              style={[styles.guestInput, tabularNums, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                            />
                          </View>
                        )}

                        <Pressable
                          onPress={() => setDeclAccuracy((v) => !v)}
                          style={styles.checkRow}
                        >
                          <Feather
                            name={declAccuracy ? "check-square" : "square"}
                            size={16}
                            color={colors.primary}
                          />
                          <Text style={{ flex: 1, fontSize: 11, color: colors.textMuted }}>
                            {c.decl1}
                            {user ? ` (${user.display_name})` : ""}.
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setDeclEvidence((v) => !v)}
                          style={styles.checkRow}
                        >
                          <Feather
                            name={declEvidence ? "check-square" : "square"}
                            size={16}
                            color={colors.primary}
                          />
                          <Text style={{ flex: 1, fontSize: 11, color: colors.textMuted }}>
                            {c.decl2}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setDeclConsequences((v) => !v)}
                          style={styles.checkRow}
                        >
                          <Feather
                            name={declConsequences ? "check-square" : "square"}
                            size={16}
                            color={colors.primary}
                          />
                          <Text style={{ flex: 1, fontSize: 11, color: colors.textMuted }}>
                            {c.decl3}
                          </Text>
                        </Pressable>

                        {isGuest && (
                          <TurnstileWidgetNative
                            action="guest_submit"
                            onVerify={setCaptchaToken}
                            resetSignal={captchaReset}
                          />
                        )}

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
            compact
            language={chatLang === "hinglish" ? "hi" : chatLang}
            onAudioRecorded={async (file) => {
              lastAudioRef.current = file;
            }}
            onAudioRemoved={() => {
              lastAudioRef.current = null;
            }}
            onTranscript={(txt: string) => setInput((prev) => (prev ? `${prev} ${txt}` : txt))}
          />
          <View style={styles.composerRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={c.placeholder}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />
            <ActionButton size="sm" isLoading={busy} onAction={() => handleSend()}>
              {c.sendBtn}
            </ActionButton>
          </View>
        </View>
        </KeyboardAvoidingView>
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
    padding: 10,
    gap: 8,
  },
  guestFields: {
    gap: 6,
    paddingTop: 2,
  },
  guestInput: {
    minHeight: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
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
