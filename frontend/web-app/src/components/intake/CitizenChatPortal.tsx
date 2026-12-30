"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { isValidEmail, isValidIndianMobile } from "@janmitra/shared";
import { VoiceNoteRecorder } from "@/components/intake/VoiceNoteRecorder";
import { ChatHelpSidebar } from "@/components/intake/ChatHelpSidebar";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { fetchPublicStatus, type PublicTrackingPayload } from "@/lib/citizenApi";
import {
  createDraft,
  sendConversationalChatTurn,
  submitGrievanceAtomic,
  uploadEvidenceFile,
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
    voiceAttachedText: (count: number) => string;
    clearBtn: string;
    voiceOn: string;
    voiceMuted: string;
    listenBtn: string;
    stopVoiceBtn: string;
    thinkingLabel: string;
    speakingLabel: string;
    talkGreetingBtn: string;
    trackSpoken: (ref: string, status: string, dept: string) => string;
    submittedSpoken: (ref: string) => string;
  }
> = {
  en: {
    chatLanguageLabel: "Chat Language",
    greeting:
      "Namaste! I am JanMitra AI. What is your grievance today? You can type or speak in your own words — or paste a Grievance ID (e.g. GRV-2026-...) to track status.",
    placeholder: "Type complaint or Grievance ID…",
    send: "Send",
    micStart: "Speak",
    micStop: "Stop",
    examples: [
      "Namaste",
      "No water supply",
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
    voiceAttachedText: (n) => `${n} voice note(s) attached — will be sent to the officer on submit`,
    clearBtn: "Clear",
    voiceOn: "AI Voice On",
    voiceMuted: "Muted",
    listenBtn: "Listen",
    stopVoiceBtn: "Stop",
    thinkingLabel: "JanMitra is thinking…",
    speakingLabel: "Speaking…",
    talkGreetingBtn: "Hear AI Greeting",
    trackSpoken: (ref, status, dept) =>
      `Grievance ${ref} is currently ${status}, handled by ${dept}.`,
    submittedSpoken: (ref) =>
      `Your complaint has been registered. Your Grievance ID is ${ref}.`,
  },
  hi: {
    chatLanguageLabel: "चैट भाषा",
    greeting:
      "नमस्ते! मैं जनमित्र हूँ। आपकी क्या समस्या है? आप बोलकर या लिखकर बता सकते हैं — या शिकायत आईडी (जैसे GRV-2026-...) भेजकर स्थिति जान सकते हैं।",
    placeholder: "शिकायत या शिकायत आईडी लिखें…",
    send: "भेजें",
    micStart: "बोलें",
    micStop: "रोकें",
    examples: [
      "नमस्ते",
      "पानी नहीं आ रहा है",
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
    voiceAttachedText: (n) => `${n} वॉइस नोट जोड़ा गया — सबमिट करने पर अधिकारी को भेजा जाएगा`,
    clearBtn: "हटाएँ",
    voiceOn: "आवाज़ चालू",
    voiceMuted: "म्यूट",
    listenBtn: "सुनें",
    stopVoiceBtn: "रोकें",
    thinkingLabel: "जनमित्र सोच रहा है…",
    speakingLabel: "बोल रहा है…",
    talkGreetingBtn: "AI से बात सुनें",
    trackSpoken: (ref, status, dept) =>
      `शिकायत ${ref} की स्थिति ${status} है। यह ${dept} के पास है।`,
    submittedSpoken: (ref) =>
      `आपकी शिकायत दर्ज हो गई है। आपकी शिकायत आईडी है ${ref}।`,
  },
  mr: {
    chatLanguageLabel: "चॅट भाषा",
    greeting:
      "नमस्कार! मी जनमित्र आहे. तुमची तक्रार काय आहे? तुम्ही बोलून किंवा लिहून सांगू शकता — किंवा तक्रार आयडी (उदा. GRV-2026-...) टाकून स्थिती पाहू शकता.",
    placeholder: "तक्रार किंवा तक्रार आयडी लिहा…",
    send: "पाठवा",
    micStart: "बोला",
    micStop: "थांबा",
    examples: [
      "नमस्कार",
      "पाणी येत नाही आहे",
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
    voiceAttachedText: (n) => `${n} व्हॉइस नोट जोडली आहे — सबमिट केल्यावर अधिकाऱ्यांना पाठवली जाईल`,
    clearBtn: "काढा",
    voiceOn: "आवाज सुरू",
    voiceMuted: "म्यूट",
    listenBtn: "ऐका",
    stopVoiceBtn: "थांबवा",
    thinkingLabel: "जनमित्र विचार करत आहे…",
    speakingLabel: "बोलत आहे…",
    talkGreetingBtn: "AI चे स्वागत ऐका",
    trackSpoken: (ref, status, dept) =>
      `तक्रार ${ref} ची स्थिती ${status} आहे. संबंधित विभाग ${dept} आहे.`,
    submittedSpoken: (ref) =>
      `तुमची तक्रार नोंदवली गेली आहे. तुमचा तक्रार आयडी आहे ${ref}.`,
  },
  hinglish: {
    chatLanguageLabel: "Chat Language",
    greeting:
      "Namaste! Main JanMitra hoon. Aapka kya problem hai? Aap bolkar ya likhkar bata sakte ho — ya Grievance ID (jaise GRV-2026-...) bhejkar status dekh sakte ho.",
    placeholder: "Complaint ya Grievance ID likho…",
    send: "Bhejo",
    micStart: "Bolo",
    micStop: "Roko",
    examples: [
      "Namaste",
      "Mere ghar paani nahi aa raha",
      "Nanded bus stand ke paas streetlight band hai",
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
    voiceAttachedText: (n) => `${n} voice note(s) attach ho gaye — submit karne par officer ko bheje jayenge`,
    clearBtn: "Clear",
    voiceOn: "AI Voice On",
    voiceMuted: "Muted",
    listenBtn: "Suno",
    stopVoiceBtn: "Roko",
    thinkingLabel: "JanMitra soch raha hai…",
    speakingLabel: "Bol raha hai…",
    talkGreetingBtn: "AI Greeting Suno",
    trackSpoken: (ref, status, dept) =>
      `Grievance ${ref} ka status ${status} hai, aur yeh ${dept} ke paas hai.`,
    submittedSpoken: (ref) =>
      `Aapki complaint register ho gayi hai. Aapka Grievance ID hai ${ref}.`,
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

function sanitizeForSpeech(raw: string): string {
  return raw
    .replace(/[→•*#_`]/g, " ")
    .replace(/GRV-(\d{4})-([A-Z0-9]+)/gi, (_m, yr: string, tail: string) => {
      return `GRV ${yr} ${tail.split("").join(" ")}`;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestVoice(lang: ChatLanguage): { voice: SpeechSynthesisVoice | null; langTag: string } {
  const targetMap: Record<ChatLanguage, string[]> = {
    en: ["en-in", "en-gb", "en-us", "en"],
    hi: ["hi-in", "hi"],
    mr: ["mr-in", "mr", "hi-in", "hi"],
    hinglish: ["hi-in", "en-in", "hi", "en"],
  };
  const fallbackTag = CHAT_LANG_OPTIONS.find((o) => o.code === lang)?.speechLang ?? "en-IN";
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { voice: null, langTag: fallbackTag };
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, langTag: fallbackTag };
  for (const pref of targetMap[lang]) {
    const exact = voices.find((v) => v.lang.toLowerCase() === pref);
    if (exact) return { voice: exact, langTag: exact.lang };
    const partial = voices.find((v) => v.lang.toLowerCase().startsWith(pref));
    if (partial) return { voice: partial, langTag: partial.lang };
  }
  return { voice: null, langTag: fallbackTag };
}

export function CitizenChatPortal() {
  const { locale, showToast } = useAppUi();
  const [chatLang, setChatLang] = useState<ChatLanguage>(locale);
  const c = CHAT_COPY[chatLang];

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "assistant", text: CHAT_COPY[locale].greeting },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [collectedText, setCollectedText] = useState("");
  const [turnCount, setTurnCount] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel race
      }
    }
    setSpeakingMsgId(null);
  }, []);

  const speakText = useCallback(
    (text: string, msgId: string, force = false) => {
      if (!force && !voiceEnabled) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const cleaned = sanitizeForSpeech(text);
      if (!cleaned) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleaned);
        const { voice, langTag } = pickBestVoice(chatLang);
        if (voice) utter.voice = voice;
        utter.lang = langTag;
        utter.rate = chatLang === "en" ? 0.98 : 0.95;
        utter.pitch = 1.0;
        utter.onstart = () => setSpeakingMsgId(msgId);
        utter.onend = () => setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
        utter.onerror = () => setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
        setSpeakingMsgId(msgId);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeakingMsgId(null);
      }
    },
    [chatLang, voiceEnabled],
  );

  // Clean up speech on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [stopSpeaking]);

  // Inline confirmation form state (shared cleanly for the active draft card)
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");
  const [decl1, setDecl1] = useState(false);
  const [decl2, setDecl2] = useState(false);
  const [decl3, setDecl3] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftCatId, setDraftCatId] = useState("C001");
  const [pendingAudios, setPendingAudios] = useState<{ blob: Blob; filename: string }[]>([]);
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
    stopSpeaking();
    setMessages((prev) =>
      prev.map((m) => (m.id === "welcome" ? { ...m, text: CHAT_COPY[chatLang].greeting } : m)),
    );
  }, [chatLang, stopSpeaking]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, busy]);

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;
    stopSpeaking();
    setInput("");
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const refMatch = text.match(GRV_REF_RE);
      if (refMatch && refMatch[1]) {
        const ref = refMatch[1].toUpperCase();
        try {
          const res = await fetchPublicStatus(ref);
          if (res.data) {
            const statusPretty = res.data.status.replace(/_/g, " ");
            const msgId = `t-${Date.now()}`;
            setMessages((prev) => [
              ...prev,
              {
                id: msgId,
                role: "assistant",
                kind: "track",
                text: `${ref} — ${statusPretty}`,
                tracking: res.data!,
              },
            ]);
            speakText(c.trackSpoken(ref, statusPretty, res.data.department_name), msgId);
            return;
          }
        } catch {
          const msgId = `e-${Date.now()}`;
          setMessages((prev) => [
            ...prev,
            { id: msgId, role: "assistant", text: c.trackNotFound },
          ]);
          speakText(c.trackNotFound, msgId);
          return;
        }
      }

      const historyPayload = messages
        .filter((m) => m.id !== "welcome")
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text.slice(0, 800) }));

      const turn = await sendConversationalChatTurn({
        message: text,
        language: chatLang,
        history: historyPayload,
        collected_text: collectedText,
        turn_count: turnCount,
      });

      setCollectedText(turn.collected_text || "");
      setTurnCount(turn.turn_count || 0);

      if (turn.ready_to_submit && turn.analysis) {
        const analysis = turn.analysis;
        const rawCombined = turn.collected_text || text;
        setDraftTitle(analysis.suggested_title || rawCombined.slice(0, 90));
        setDraftCatId(analysis.suggested_category_id || "C001");
        setDecl1(false);
        setDecl2(false);
        setDecl3(false);
        const msgId = `d-${Date.now()}`;
        setMessages((prev) => [
          ...prev,
          {
            id: msgId,
            role: "assistant",
            kind: "draft",
            text: turn.reply || c.structuringNote,
            analysis,
            rawText: rawCombined,
          },
        ]);
        speakText(turn.reply || c.structuringNote, msgId);
      } else {
        const msgId = `a-${Date.now()}`;
        setMessages((prev) => [
          ...prev,
          {
            id: msgId,
            role: "assistant",
            text: turn.reply,
          },
        ]);
        speakText(turn.reply, msgId);
      }
    } catch (err) {
      const errText = err instanceof Error ? err.message : "Could not process message right now.";
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: errText,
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

    // Attach any recorded citizen voice notes so the officer receives the actual audio!
    if (pendingAudios.length > 0) {
      for (const rec of pendingAudios.slice(0, 3)) {
        try {
          const audioFile = new File([rec.blob], rec.filename, {
            type: rec.blob.type || "audio/webm",
          });
          await uploadEvidenceFile(draftId, audioFile, guestToken);
        } catch {
          // Non-fatal: still submit structured text grievance
        }
      }
      setPendingAudios([]);
    }

    let receipt;
    try {
      receipt = await submitGrievanceAtomic({
        idempotencyKey: `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        guestDraftToken: guestToken,
        captchaToken: null,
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
      showToast("error", err instanceof Error ? err.message : "Could not submit grievance.");
      throw err;
    }
    const pubRef = receipt.public_reference;
    const doneId = `done-${Date.now()}`;
    setCollectedText("");
    setTurnCount(0);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId && "kind" in m && m.kind === "draft" ? { ...m, submittedRef: pubRef } : m)),
      {
        id: doneId,
        role: "assistant",
        text: `${c.submittedPrefix} ${pubRef}`,
      },
    ]);
    speakText(c.submittedSpoken(pubRef), doneId);
    showToast("success", `Submitted: ${pubRef}`);
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* Main Big Talking AI Chatbot */}
      <div
        className="flex min-w-0 flex-col overflow-hidden rounded-3xl border-2 lg:col-span-8"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-primary)",
          boxShadow: "var(--jm-shadow-md)",
        }}
      >
        {/* Big Branded Talking AI Header + Language & Voice Controls */}
        <div
          className="space-y-3 border-b px-4 py-4 sm:px-6"
          style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                <Bot className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display flex items-center gap-2 text-base font-extrabold tracking-tight sm:text-lg">
                  <span>JanMitra AI</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--jm-bg-almond)",
                      color: "var(--jm-primary)",
                    }}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span data-no-translate="true">
                      {busy ? c.thinkingLabel : speakingMsgId ? c.speakingLabel : c.voiceOn}
                    </span>
                  </span>
                </p>
                <p data-no-translate="true" className="text-xs font-medium" style={{ color: "var(--jm-text-muted)" }}>
                  {c.chatLanguageLabel} · EN / हिंदी / मराठी / Hinglish
                </p>
              </div>
            </div>

            <button
              type="button"
              data-no-translate="true"
              onClick={() => {
                if (voiceEnabled) {
                  stopSpeaking();
                  setVoiceEnabled(false);
                } else {
                  setVoiceEnabled(true);
                  speakText(c.greeting, "welcome", true);
                }
              }}
              aria-label={voiceEnabled ? c.voiceOn : c.voiceMuted}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-xs font-bold transition-colors"
              style={{
                backgroundColor: voiceEnabled ? "var(--jm-primary)" : "var(--jm-surface)",
                borderColor: voiceEnabled ? "var(--jm-primary)" : "var(--jm-border-strong)",
                color: voiceEnabled ? "#fff" : "var(--jm-text-secondary)",
              }}
            >
              {voiceEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{voiceEnabled ? c.voiceOn : c.voiceMuted}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chat language">
            {CHAT_LANG_OPTIONS.map((opt) => {
              const active = chatLang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setChatLang(opt.code)}
                  className="inline-flex min-h-9 items-center rounded-full border px-4 text-xs font-bold transition-colors"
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
        <div className="max-h-[62vh] min-h-[400px] space-y-4 overflow-y-auto p-4 sm:min-h-[460px] sm:p-6">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {m.role === "assistant" && (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: "var(--jm-primary)" }}
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
              <div
                className="max-w-[90%] space-y-2.5 rounded-2xl border px-4 py-3.5 text-[15px] sm:max-w-[82%]"
                style={{
                backgroundColor: m.role === "user" ? "var(--jm-primary)" : "var(--jm-bg-cream)",
                borderColor: m.role === "user" ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                color: m.role === "user" ? "#fff" : "var(--jm-text-primary)",
              }}
            >
              <p className="leading-relaxed">{m.text}</p>
              {m.role === "assistant" && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    data-no-translate="true"
                    onClick={() => {
                      if (speakingMsgId === m.id) {
                        stopSpeaking();
                      } else {
                        speakText(m.text, m.id, true);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors hover:bg-[#f4e9dc]"
                    style={{
                      backgroundColor:
                        speakingMsgId === m.id ? "var(--jm-primary)" : "var(--jm-surface)",
                      borderColor:
                        speakingMsgId === m.id
                          ? "var(--jm-primary)"
                          : "var(--jm-border-subtle)",
                      color: speakingMsgId === m.id ? "#fff" : "var(--jm-primary)",
                    }}
                  >
                    {speakingMsgId === m.id ? (
                      <>
                        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>{c.stopVoiceBtn}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        <span>{m.id === "welcome" ? c.talkGreetingBtn : c.listenBtn}</span>
                      </>
                    )}
                  </button>
                  {speakingMsgId === m.id && (
                    <span
                      data-no-translate="true"
                      className="text-[11px] font-semibold"
                      style={{ color: "var(--jm-primary)" }}
                    >
                      {c.speakingLabel}
                    </span>
                  )}
                </div>
              )}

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
        {busy && (
          <div className="flex items-center gap-2.5 justify-start">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div
              data-no-translate="true"
              className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--jm-bg-cream)",
                borderColor: "var(--jm-border-subtle)",
                color: "var(--jm-text-secondary)",
              }}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
              <span>{c.thinkingLabel}</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Example Prompts */}
      <div className="flex flex-wrap gap-2 border-t px-4 py-3 sm:px-6" style={{ borderColor: "var(--jm-border-subtle)" }}>
        {c.examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => void handleSend(ex)}
            className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-secondary)" }}
          >
            {ex}
          </button>
        ))}
      </div>

      {/* Composer */}
      {pendingAudios.length > 0 && (
        <div
          data-no-translate="true"
          className="flex items-center justify-between gap-2 border-t px-4 py-2 text-xs font-semibold sm:px-6"
          style={{ backgroundColor: "var(--jm-bg-ginger-cream)", borderColor: "var(--jm-border-subtle)", color: "var(--jm-primary)" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {c.voiceAttachedText(pendingAudios.length)}
          </span>
          <button
            type="button"
            onClick={() => setPendingAudios([])}
            className="shrink-0 underline"
            style={{ color: "var(--jm-text-muted)" }}
          >
            {c.clearBtn}
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex flex-wrap items-center gap-2.5 border-t p-4 sm:flex-nowrap sm:p-5"
        style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
      >
        <input
          id="chat-composer-input"
          name="chatMessage"
          aria-label={c.placeholder}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={c.placeholder}
          className="min-h-12 w-full min-w-0 flex-1 rounded-full border-2 px-5 text-[15px] font-medium outline-none focus:ring-2 sm:w-auto"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-strong)",
            color: "var(--jm-text-primary)",
          }}
        />

        <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
          <div className="shrink-0">
            <VoiceNoteRecorder
              compact
              language={chatLang === "hinglish" ? "hi" : chatLang}
              onRecordingStart={stopSpeaking}
              onTranscript={(txt) => setInput((prev) => (prev ? `${prev} ${txt}` : txt))}
              onAudioRecorded={(blob, filename) => {
                setPendingAudios((prev) => [...prev, { blob, filename }].slice(-3));
              }}
            />
          </div>

          <ActionButton
            type="submit"
            isLoading={busy}
            size="md"
            className="min-h-12 shrink-0 rounded-full px-6 text-sm font-bold"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{c.send}</span>
          </ActionButton>
        </div>
      </form>
      </div>

      {/* Multilingual Side Help Guide (Guest Login, Citizen Login, Voice Tips & Tracking) */}
      <div className="min-w-0 lg:col-span-4">
        <ChatHelpSidebar chatLang={chatLang} />
      </div>
    </div>
  );
}
