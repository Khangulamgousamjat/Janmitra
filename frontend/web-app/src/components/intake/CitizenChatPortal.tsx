"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Mic, MicOff, Send, Sparkles, User } from "lucide-react";
import { isValidEmail, isValidIndianMobile } from "@janmitra/shared";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { fetchPublicStatus, type PublicTrackingPayload } from "@/lib/citizenApi";
import {
  createDraft,
  structureComplaintText,
  submitGrievanceAtomic,
  type AdvisoryAnalysis,
} from "@/lib/intakeApi";

export type ChatLanguage = "en" | "hi" | "mr" | "hinglish";

const CHAT_LANG_OPTIONS: { code: ChatLanguage; label: string; speechLang: string }[] = [
  { code: "en", label: "EN", speechLang: "en-IN" },
  { code: "hi", label: "हिंदी", speechLang: "hi-IN" },
  { code: "mr", label: "मराठी", speechLang: "mr-IN" },
  { code: "hinglish", label: "Hinglish", speechLang: "hi-IN" },
];

const CHAT_COPY: Record<
  ChatLanguage,
  {
    chatLanguageLabel: string;
    greeting: string;
    placeholder: string;
    send: string;
    micStart: string;
    micStop: string;
    examples: string[];
    confirmHeading: string;
    confirmBtn: string;
    submittedBadge: string;
    deptLabel: string;
    slaLabel: string;
    openTimeline: string;
    categoryLabel: string;
    talukaLabel: string;
    urgencyLabel: string;
    guestEmailLabel: string;
    guestMobileLabel: string;
    decl1: string;
    decl2: string;
    decl3: string;
    uploadHint: string;
    submittedPrefix: string;
    trackNotFound: string;
    structuringNote: string;
  }
> = {
  en: {
    chatLanguageLabel: "Chat Language",
    greeting:
      "Namaste! Describe your complaint in your own words (type or speak) — or paste a Grievance ID (e.g. GRV-2026-...) to track status right here.",
    placeholder: "Type complaint or Grievance ID…",
    send: "Send",
    micStart: "Speak",
    micStop: "Stop",
    examples: [
      "No water supply in Ward 5 Bhokar for 3 days",
      "Streetlight broken near Nanded bus stand",
    ],
    confirmHeading: "Review structured complaint before submitting",
    confirmBtn: "Confirm & Submit Grievance",
    submittedBadge: "Submitted!",
    deptLabel: "Department:",
    slaLabel: "Target SLA:",
    openTimeline: "Open full timeline →",
    categoryLabel: "Category:",
    talukaLabel: "Taluka:",
    urgencyLabel: "Urgency:",
    guestEmailLabel: "Your Email (for receipt)",
    guestMobileLabel: "10-digit Mobile",
    decl1: "Information is accurate to the best of my knowledge.",
    decl2: "Details relate directly to this civic issue.",
    decl3: "I understand consequences of false filing.",
    uploadHint: "Need to attach up to 10 photos, 3 videos, or 3 PDFs? Open the Full Form.",
    submittedPrefix: "Complaint registered! Your unique Grievance ID is:",
    trackNotFound: "I could not find that Grievance ID. Please double-check the code.",
    structuringNote: "I structured your complaint below. Please review and confirm to submit:",
  },
  hi: {
    chatLanguageLabel: "चैट भाषा",
    greeting:
      "नमस्ते! अपनी शिकायत अपने शब्दों में लिखें या बोलें — या स्थिति देखने के लिए अपनी शिकायत आईडी (जैसे GRV-2026-...) भेजें।",
    placeholder: "शिकायत या शिकायत आईडी लिखें…",
    send: "भेजें",
    micStart: "बोलें",
    micStop: "रोकें",
    examples: [
      "भोकर वार्ड 5 में 3 दिनों से पानी नहीं आ रहा है",
      "नांदेड़ बस स्टैंड के पास स्ट्रीट लाइट बंद है",
    ],
    confirmHeading: "दर्ज करने से पहले विवरण जाँचें",
    confirmBtn: "पुष्टि करें और शिकायत दर्ज करें",
    submittedBadge: "शिकायत दर्ज!",
    deptLabel: "विभाग:",
    slaLabel: "लक्षित समयसीमा:",
    openTimeline: "पूरी टाइमलाइन खोलें →",
    categoryLabel: "श्रेणी:",
    talukaLabel: "तालुका:",
    urgencyLabel: "तात्कालिकता:",
    guestEmailLabel: "आपका ईमेल (रसीद के लिए)",
    guestMobileLabel: "10 अंकों का मोबाइल",
    decl1: "दी गई जानकारी मेरी जानकारी के अनुसार सही है।",
    decl2: "यह विवरण सीधे इस शिकायत से जुड़ा है।",
    decl3: "मैं गलत शिकायत के परिणाम समझता/समझती हूँ।",
    uploadHint: "10 फ़ोटो, 3 वीडियो या 3 PDF जोड़ना हो तो पूरा फ़ॉर्म खोलें।",
    submittedPrefix: "शिकायत दर्ज हो गई! आपकी यूनिक शिकायत आईडी है:",
    trackNotFound: "यह शिकायत आईडी नहीं मिली। कृपया आईडी दोबारा जाँचें।",
    structuringNote: "मैंने आपकी शिकायत का सारांश तैयार किया है। कृपया जाँचकर पुष्टि करें:",
  },
  mr: {
    chatLanguageLabel: "चॅट भाषा",
    greeting:
      "नमस्कार! तुमची तक्रार तुमच्या शब्दांत लिहा किंवा बोला — किंवा स्थिती पाहण्यासाठी तुमचा तक्रार आयडी (उदा. GRV-2026-...) येथे टाका.",
    placeholder: "तक्रार किंवा तक्रार आयडी लिहा…",
    send: "पाठवा",
    micStart: "बोला",
    micStop: "थांबा",
    examples: [
      "भोकर प्रभाग ५ मध्ये ३ दिवसांपासून पाणी येत नाही",
      "नांदेड बस स्थानकाजवळ स्ट्रीटलाईट बंद आहे",
    ],
    confirmHeading: "नोंदण्यापूर्वी तयार केलेला तपशील तपासा",
    confirmBtn: "खात्री करा आणि तक्रार नोंदवा",
    submittedBadge: "तक्रार नोंदवली!",
    deptLabel: "विभाग:",
    slaLabel: "अपेक्षित SLA:",
    openTimeline: "संपूर्ण टाइमलाइन पहा →",
    categoryLabel: "प्रकार:",
    talukaLabel: "तालुका:",
    urgencyLabel: "तातडी:",
    guestEmailLabel: "तुमचा ईमेल (पावतीसाठी)",
    guestMobileLabel: "10 अंकी मोबाइल",
    decl1: "माझ्या माहितीनुसार दिलेली माहिती अचूक आहे.",
    decl2: "तपशील थेट या तक्रारीशी संबंधित आहे.",
    decl3: "खोटी तक्रार करण्याचे परिणाम मला माहीत आहेत.",
    uploadHint: "10 फोटो, 3 व्हिडिओ किंवा 3 PDF जोडायचे असल्यास पूर्ण फॉर्म उघडा.",
    submittedPrefix: "तक्रार नोंदवली गेली! तुमचा युनिक तक्रार आयडी:",
    trackNotFound: "हा तक्रार आयडी सापडला नाही. कृपया पुन्हा तपासा.",
    structuringNote: "मी तुमची तक्रार खालीलप्रमाणे व्यवस्थित केली आहे. कृपया खात्री करा:",
  },
  hinglish: {
    chatLanguageLabel: "Chat Language",
    greeting:
      "Namaste! Apni complaint simple Hinglish mein likhiye ya boliye — ya status track karne ke liye Grievance ID (jaise GRV-2026-...) yahan paste karo.",
    placeholder: "Complaint ya Grievance ID likho…",
    send: "Bhejo",
    micStart: "Bolo",
    micStop: "Roko",
    examples: [
      "Mere ward 5 Bhokar mein 3 din se paani nahi aa raha",
      "Nanded bus stand ke paas bijli aur streetlight band hai",
    ],
    confirmHeading: "Submit karne se pehle detail check kar lo",
    confirmBtn: "Confirm & Submit Karo",
    submittedBadge: "Submitted!",
    deptLabel: "Department:",
    slaLabel: "Target SLA:",
    openTimeline: "Puri timeline dekho →",
    categoryLabel: "Category:",
    talukaLabel: "Taluka:",
    urgencyLabel: "Urgency:",
    guestEmailLabel: "Aapka Email (receipt ke liye)",
    guestMobileLabel: "10-digit Mobile",
    decl1: "Yeh jaankari meri samajh se bilkul sahi hai.",
    decl2: "Sabhi details isi civic problem se judi hain.",
    decl3: "Mujhe pata hai galat complaint file karna galat hai.",
    uploadHint: "10 photos, 3 videos ya 3 PDFs lagani hon to Full Form kholein.",
    submittedPrefix: "Complaint register ho gayi! Aapka Grievance ID hai:",
    trackNotFound: "Yeh Grievance ID nahi mili. Ek baar code check karke phir bhejo.",
    structuringNote: "Maine aapki complaint structure kar di hai. Check karke confirm karo:",
  },
};

type ChatMessage =
  | { id: string; role: "assistant" | "user"; text: string }
  | {
      id: string;
      role: "assistant";
      kind: "draft";
      text: string;
      analysis: AdvisoryAnalysis;
      rawText: string;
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

export function CitizenChatPortal() {
  const { locale, showToast } = useAppUi();
  const [chatLang, setChatLang] = useState<ChatLanguage>(locale);
  const c = CHAT_COPY[chatLang];

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "assistant", text: CHAT_COPY[locale].greeting },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const finalTranscriptRef = useRef("");
  const endRef = useRef<HTMLDivElement>(null);

  // Inline confirmation form state (shared cleanly for the active draft card)
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [decl1, setDecl1] = useState(false);
  const [decl2, setDecl2] = useState(false);
  const [decl3, setDecl3] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftCatId, setDraftCatId] = useState("C001");
  const sessionUser = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isLoggedIn = Boolean(sessionUser);

  useEffect(() => {
    setChatLang(locale);
  }, [locale]);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.id === "welcome" ? { ...m, text: CHAT_COPY[chatLang].greeting } : m)),
    );
  }, [chatLang]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages]);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop race.
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const toggleVoice = () => {
    if (listening) {
      stopListening();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      showToast("warning", "Voice typing is not supported in this browser. Type your message instead.");
      return;
    }
    const rec = new Rec();
    const langMeta = CHAT_LANG_OPTIONS.find((l) => l.code === chatLang) ?? CHAT_LANG_OPTIONS[0]!;
    rec.lang = langMeta.speechLang;
    rec.continuous = false;
    rec.interimResults = true;
    finalTranscriptRef.current = input ? `${input.trim()} ` : "";
    rec.onresult = (ev) => {
      let interim = "";
      let finals = finalTranscriptRef.current;
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const resultItem = ev.results[i];
        if (!resultItem) continue;
        const chunk = resultItem[0].transcript.trim();
        if (resultItem.isFinal) {
          if (chunk && !finals.toLowerCase().endsWith(chunk.toLowerCase())) {
            finals = `${finals}${chunk} `;
          }
        } else {
          interim = chunk;
        }
      }
      finalTranscriptRef.current = finals;
      setInput(`${finals}${interim}`.trim());
    };
    rec.onerror = () => stopListening();
    rec.onend = () => stopListening();
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      stopListening();
    }
  };

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;
    stopListening();
    setInput("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
    setBusy(true);

    try {
      const refMatch = text.match(GRV_REF_RE);
      if (refMatch && refMatch[1]) {
        const ref = refMatch[1].toUpperCase();
        try {
          const res = await fetchPublicStatus(ref);
          if (res.data) {
            setMessages((prev) => [
              ...prev,
              {
                id: `t-${Date.now()}`,
                role: "assistant",
                kind: "track",
                text: `${ref} — ${res.data!.status.replace(/_/g, " ")}`,
                tracking: res.data!,
              },
            ]);
            return;
          }
        } catch {
          setMessages((prev) => [
            ...prev,
            { id: `e-${Date.now()}`, role: "assistant", text: c.trackNotFound },
          ]);
          return;
        }
      }

      const analysis = await structureComplaintText({
        raw_text: text,
        language: chatLang,
      });
      if (analysis) {
        setDraftTitle(analysis.suggested_title || text.slice(0, 90));
        setDraftCatId(analysis.suggested_category_id || "C001");
        setDecl1(false);
        setDecl2(false);
        setDecl3(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `d-${Date.now()}`,
            role: "assistant",
            kind: "draft",
            text: c.structuringNote,
            analysis,
            rawText: text,
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: err instanceof Error ? err.message : "Could not process message right now.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSubmit = async (msgId: string, rawText: string, analysis: AdvisoryAnalysis) => {
    if (!decl1 || !decl2 || !decl3) {
      showToast("warning", "Please tick all 3 declaration boxes before submitting.");
      return;
    }
    if (!isLoggedIn) {
      if (!isValidEmail(guestEmail)) {
        showToast("warning", "Enter a valid email address for your receipt.");
        return;
      }
      if (!isValidIndianMobile(guestMobile)) {
        showToast("warning", "Enter a valid 10-digit Indian mobile number.");
        return;
      }
    }

    // Store official DB language as en|hi|mr (Hinglish maps cleanly to 'hi' for downstream record).
    const submitLocale: "en" | "hi" | "mr" = chatLang === "hinglish" ? "hi" : chatLang;
    const draftRes = await createDraft({
      submission_mode: isLoggedIn ? "REGISTERED_CITIZEN" : "GUEST",
      locale: submitLocale,
      guest_email: isLoggedIn ? undefined : guestEmail.trim().toLowerCase(),
      guest_mobile: isLoggedIn ? undefined : guestMobile.trim(),
      payload: {
        title: draftTitle || analysis.suggested_title || rawText.slice(0, 90),
        description: analysis.ai_summary || rawText,
        category_id: draftCatId || analysis.suggested_category_id || "C001",
      },
    });
    const draftId = draftRes.data!.id;
    const guestToken = draftRes.data?.guest_draft_token ?? undefined;

    let receipt;
    try {
      receipt = await submitGrievanceAtomic({
        idempotencyKey: `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        guestDraftToken: guestToken,
        captchaToken: isLoggedIn ? null : captchaToken,
        payload: {
          draft_id: draftId,
          title: (draftTitle || analysis.suggested_title || rawText.slice(0, 90)).slice(0, 200),
          description: (analysis.ai_summary || rawText).slice(0, 4000),
          language: submitLocale,
          category_id: draftCatId || analysis.suggested_category_id || "C001",
          state_code: "IN-MH",
          district_code: "IN-MH-NANDED",
          taluka_code: analysis.extracted_location?.taluka_code ?? null,
          address: analysis.extracted_location?.address ?? "",
          landmark: analysis.extracted_location?.landmark ?? "",
          latitude: null,
          longitude: null,
          guest_email: isLoggedIn ? undefined : guestEmail.trim().toLowerCase(),
          guest_mobile: isLoggedIn ? undefined : guestMobile.trim(),
          accuracy_accepted: true,
          evidence_relevance_accepted: true,
          consequences_accepted: true,
        },
      });
    } catch (err) {
      if (!isLoggedIn && captchaToken) {
        setCaptchaReset((v) => v + 1);
      }
      showToast("error", err instanceof Error ? err.message : "Could not submit grievance.");
      throw err;
    }
    const pubRef = receipt.public_reference;
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId && "kind" in m && m.kind === "draft" ? { ...m, submittedRef: pubRef } : m)),
      {
        id: `done-${Date.now()}`,
        role: "assistant",
        text: `${c.submittedPrefix} ${pubRef}`,
      },
    ]);
    showToast("success", `Submitted: ${pubRef}`);
  };

  return (
    <div
      className="flex flex-col overflow-hidden rounded-3xl border"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-border-subtle)",
        boxShadow: "var(--jm-shadow-sm)",
      }}
    >
      {/* Chat-Only Language Bar: EN | हिंदी | मराठी | Hinglish */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
        style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="flex items-center gap-2 text-xs font-bold">
          <Sparkles className="h-4 w-4" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
          <span data-no-translate="true">{c.chatLanguageLabel}</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chat language">
          {CHAT_LANG_OPTIONS.map((opt) => {
            const active = chatLang === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setChatLang(opt.code)}
                className="inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors"
                style={{
                  backgroundColor: active ? "var(--jm-primary)" : "var(--jm-surface)",
                  borderColor: active ? "var(--jm-primary)" : "var(--jm-border-strong)",
                  color: active ? "#fff" : "var(--jm-text-primary)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="max-h-[60vh] min-h-[340px] space-y-3 overflow-y-auto p-4 sm:p-5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.role === "assistant" && (
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <div
              className="max-w-[88%] space-y-2.5 rounded-2xl border px-4 py-3 text-sm sm:max-w-[78%]"
              style={{
                backgroundColor: m.role === "user" ? "var(--jm-primary)" : "var(--jm-bg-cream)",
                borderColor: m.role === "user" ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                color: m.role === "user" ? "#fff" : "var(--jm-text-primary)",
              }}
            >
              <p className="leading-relaxed">{m.text}</p>

              {"kind" in m && m.kind === "track" && (
                <div
                  className="space-y-2 rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border-subtle)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CopyableIdPill value={m.tracking.public_reference} />
                    <span
                      className="rounded-full px-2.5 py-0.5 font-bold"
                      style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                    >
                      {m.tracking.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p>
                    <strong data-no-translate="true">{c.deptLabel}</strong> {m.tracking.department_name}
                  </p>
                  {m.tracking.resolution_due_at && (
                    <p className="tabular-nums">
                      <strong data-no-translate="true">{c.slaLabel}</strong>{" "}
                      {new Date(m.tracking.resolution_due_at).toLocaleDateString()}
                    </p>
                  )}
                  <Link
                    href={`/track?id=${encodeURIComponent(m.tracking.public_reference)}`}
                    className="inline-block font-bold underline"
                    style={{ color: "var(--jm-primary)" }}
                    data-no-translate="true"
                  >
                    {c.openTimeline}
                  </Link>
                </div>
              )}

              {"kind" in m && m.kind === "draft" && (
                <div
                  className="space-y-3 rounded-xl border p-3.5 text-xs"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-primary)",
                  }}
                >
                  {m.submittedRef ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: "var(--jm-status-ok)" }} data-no-translate="true">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>{c.submittedBadge}</span>
                      </span>
                      <CopyableIdPill value={m.submittedRef} />
                    </div>
                  ) : (
                    <>
                      <p className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                        {c.confirmHeading}
                      </p>
                      <input
                        type="text"
                        aria-label="Draft title"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-semibold"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                      <p style={{ color: "var(--jm-text-secondary)" }}>{m.analysis.ai_summary}</p>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full px-2.5 py-0.5 font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }} data-no-translate="true">
                          {c.categoryLabel} {m.analysis.suggested_category_name ?? draftCatId}
                        </span>
                        {m.analysis.extracted_location?.taluka_name && (
                          <span className="rounded-full px-2.5 py-0.5 font-bold" style={{ backgroundColor: "var(--jm-bg-ginger-cream)" }} data-no-translate="true">
                            {c.talukaLabel} {m.analysis.extracted_location.taluka_name}
                          </span>
                        )}
                        {m.analysis.advisory_urgency && (
                          <span className="rounded-full px-2.5 py-0.5 font-bold" style={{ backgroundColor: "var(--jm-status-warn-bg)", color: "var(--jm-status-warn)" }} data-no-translate="true">
                            {c.urgencyLabel} {m.analysis.advisory_urgency.level}
                          </span>
                        )}
                      </div>
                      {m.analysis.missing_details && m.analysis.missing_details.length > 0 && (
                        <ul className="space-y-1 rounded-lg border p-2" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                          {m.analysis.missing_details.slice(0, 2).map((md) => (
                            <li key={md.field}>• {md.prompt}</li>
                          ))}
                        </ul>
                      )}
                      {!isLoggedIn && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="email"
                            value={guestEmail}
                            onChange={(e) => setGuestEmail(e.target.value)}
                            placeholder={c.guestEmailLabel}
                            className="min-h-9 rounded-lg border px-2.5 text-xs"
                            style={{ borderColor: "var(--jm-border-strong)" }}
                          />
                          <input
                            type="tel"
                            value={guestMobile}
                            onChange={(e) => setGuestMobile(e.target.value)}
                            placeholder={c.guestMobileLabel}
                            className="min-h-9 rounded-lg border px-2.5 text-xs"
                            style={{ borderColor: "var(--jm-border-strong)" }}
                          />
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <label className="flex items-start gap-2">
                          <input type="checkbox" checked={decl1} onChange={(e) => setDecl1(e.target.checked)} />
                          <span>{c.decl1}</span>
                        </label>
                        <label className="flex items-start gap-2">
                          <input type="checkbox" checked={decl2} onChange={(e) => setDecl2(e.target.checked)} />
                          <span>{c.decl2}</span>
                        </label>
                        <label className="flex items-start gap-2">
                          <input type="checkbox" checked={decl3} onChange={(e) => setDecl3(e.target.checked)} />
                          <span>{c.decl3}</span>
                        </label>
                      </div>
                      {!isLoggedIn && (
                        <TurnstileWidget
                          action="guest_submit"
                          onVerify={setCaptchaToken}
                          resetSignal={captchaReset}
                        />
                      )}
                      <ActionButton
                        size="sm"
                        className="w-full"
                        onAction={() => handleConfirmSubmit(m.id, m.rawText, m.analysis)}
                      >
                        {c.confirmBtn}
                      </ActionButton>
                      <Link
                        href={`/submit/guest?q=${encodeURIComponent(m.rawText)}`}
                        className="block text-center text-[11px] font-semibold underline"
                        style={{ color: "var(--jm-text-muted)" }}
                      >
                        {c.uploadHint}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
            {m.role === "user" && (
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
                style={{
                  backgroundColor: "var(--jm-bg-almond)",
                  borderColor: "var(--jm-border-subtle)",
                  color: "var(--jm-primary)",
                }}
              >
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Quick Example Prompts */}
      <div className="flex flex-wrap gap-1.5 border-t px-4 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
        {c.examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => void handleSend(ex)}
            className="rounded-full border px-3 py-1 text-[11px] font-semibold hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-secondary)" }}
          >
            {ex}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex items-center gap-2 border-t p-3 sm:p-4"
        style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
      >
        <button
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? c.micStop : c.micStart}
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-bold"
          style={{
            backgroundColor: listening ? "var(--jm-status-danger)" : "var(--jm-surface)",
            borderColor: listening ? "var(--jm-status-danger)" : "var(--jm-border-strong)",
            color: listening ? "#fff" : "var(--jm-text-primary)",
          }}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span className="hidden sm:inline">{listening ? c.micStop : c.micStart}</span>
        </button>

        <input
          id="chat-composer-input"
          name="chatMessage"
          aria-label={c.placeholder}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={c.placeholder}
          className="min-h-11 flex-1 rounded-full border px-4 text-sm"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-strong)",
          }}
        />

        <ActionButton type="submit" isLoading={busy} size="sm" className="rounded-full">
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{c.send}</span>
        </ActionButton>
      </form>
    </div>
  );
}
