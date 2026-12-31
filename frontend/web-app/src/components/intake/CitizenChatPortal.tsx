"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  Phone,
  Send,
  Square,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { isValidEmail, isValidIndianMobile } from "@janmitra/shared";
import { VoiceNoteRecorder } from "@/components/intake/VoiceNoteRecorder";
import { ChatHelpSidebar } from "@/components/intake/ChatHelpSidebar";
import { LiveVoiceStudio } from "@/components/intake/LiveVoiceStudio";
import {
  VOICE_COPY,
  createEmptyInterviewFields,
  detectCancel,
  detectCheckInGreeting,
  detectConfirmNo,
  detectConfirmYes,
  detectEditField,
  detectRepeat,
  detectReset,
  detectSkip,
  findNextMissingStep,
  parseSpokenEmail,
  parseSpokenMobile,
  type CallPhase,
  type InterviewFields,
  type InterviewStepId,
} from "@/components/intake/voiceInterview";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { ReceiptDownloadButtons } from "@/components/ui/ReceiptDownloadButtons";
import { fetchMe, type AuthUserProfile } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { webEnv } from "@/lib/env";
import { fetchPublicStatus, type PublicTrackingPayload } from "@/lib/citizenApi";
import {
  createDraft,
  sendConversationalChatTurn,
  submitGrievanceAtomic,
  transcribeVoiceNoteDetailed,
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
    greetWord: string;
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
    greetWord: "Hi",
    greeting:
      "Hi! I am JanMitra AI. What is your grievance today? You can type or speak in your own words — or paste a Grievance ID (e.g. GRV-2026-...) to track status.",
    placeholder: "Type complaint or Grievance ID…",
    send: "Send",
    micStart: "Speak",
    micStop: "Stop",
    examples: ["Hi"],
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
    greetWord: "नमस्ते",
    greeting:
      "नमस्ते! मैं जनमित्र हूँ। आपकी क्या समस्या है? आप बोलकर या लिखकर बता सकते हैं — या शिकायत आईडी (जैसे GRV-2026-...) भेजकर स्थिति जान सकते हैं।",
    placeholder: "शिकायत या शिकायत आईडी लिखें…",
    send: "भेजें",
    micStart: "बोलें",
    micStop: "रोकें",
    examples: ["नमस्ते"],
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
    greetWord: "नमस्कार",
    greeting:
      "नमस्कार! मी जनमित्र आहे. तुमची तक्रार काय आहे? तुम्ही बोलून किंवा लिहून सांगू शकता — किंवा तक्रार आयडी (उदा. GRV-2026-...) टाकून स्थिती पाहू शकता.",
    placeholder: "तक्रार किंवा तक्रार आयडी लिहा…",
    send: "पाठवा",
    micStart: "बोला",
    micStop: "थांबा",
    examples: ["नमस्कार"],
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
    greetWord: "Namaste",
    greeting:
      "Namaste! Main JanMitra hoon. Aapka kya problem hai? Aap bolkar ya likhkar bata sakte ho — ya Grievance ID (jaise GRV-2026-...) bhejkar status dekh sakte ho.",
    placeholder: "Complaint ya Grievance ID likho…",
    send: "Bhejo",
    micStart: "Bolo",
    micStop: "Roko",
    examples: ["Namaste"],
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
    }
  | {
      id: string;
      role: "assistant";
      kind: "voice_contact";
      text: string;
      saved?: boolean;
    }
  | {
      id: string;
      role: "assistant";
      kind: "voice_review";
      text: string;
      submittedRef?: string;
      submittedDept?: string;
      submittedSla?: string | null;
      submittedSnapshot?: InterviewFields;
    };

const GRV_REF_RE = /\b(GRV-\d{4}-[A-Z0-9]{4,12})\b/i;
const AUTO_GREET_WORDS = new Set(Object.values(CHAT_COPY).map((entry) => entry.greetWord));
const SHORT_ISSUE_PROMPT: Record<ChatLanguage, string> = {
  en: "What is your grievance or problem?",
  hi: "आपकी क्या समस्या है?",
  mr: "तुमची तक्रार काय आहे?",
  hinglish: "Aapki kya problem hai?",
};
const INCOMPLETE_END_WORDS = new Set([
  "is", "am", "are", "was", "were", "about", "the", "a", "an", "to", "in", "at", "on",
  "for", "of", "with", "and", "or", "but", "near", "from", "because", "my", "our", "your",
  "not", "no", "this", "that", "there", "here", "very", "having", "facing", "like", "want",
  "hai", "hain", "tha", "thi", "ka", "ki", "ke", "ko", "mein", "me", "par", "pe", "aur",
  "ya", "se", "nahi", "mera", "mere", "meri", "aahe", "ahe", "chya", "madhe", "ani", "pan",
  "आहे", "नाही", "आणि", "पण", "मध्ये", "है", "हैं", "का", "की", "के", "को", "में", "और", "नहीं",
]);

function isLikelyIncompleteSpeech(text: string): boolean {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length <= 4) return true;
  const last = (words[words.length - 1] ?? "").replace(/[.,!?;:।]+$/g, "");
  return INCOMPLETE_END_WORDS.has(last);
}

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
  const fallbackTag = CHAT_LANG_OPTIONS.find((o) => o.code === lang)?.speechLang ?? "en-IN";
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { voice: null, langTag: fallbackTag };
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, langTag: fallbackTag };

  // Keep Prabhat strictly for English; native Manohar/Aarohi for Marathi, Madhur/Swara for Hindi & Hinglish.
  const isNotPrabhat = (v: SpeechSynthesisVoice) => !v.name.toLowerCase().includes("prabhat");
  const pool = lang === "en" ? voices : voices.filter(isNotPrabhat);
  const searchPool = pool.length > 0 ? pool : voices;

  const findByNames = (names: string[]) => {
    for (const np of names) {
      const match = searchPool.find((v) => v.name.toLowerCase().includes(np));
      if (match) return match;
    }
    return null;
  };
  const findByLocales = (locales: string[]) => {
    for (const pref of locales) {
      const exact = searchPool.find((v) => v.lang.toLowerCase() === pref);
      if (exact) return exact;
      const partial = searchPool.find((v) => v.lang.toLowerCase().startsWith(pref));
      if (partial) return partial;
    }
    return null;
  };

  let picked: SpeechSynthesisVoice | null = null;
  if (lang === "en") {
    picked = findByNames(["prabhat", "ravi", "neerja"]) ?? findByLocales(["en-in", "en-gb", "en-us", "en"]);
  } else if (lang === "mr") {
    picked =
      findByNames(["manohar", "aarohi"]) ??
      findByLocales(["mr-in", "mr"]) ??
      findByNames(["madhur", "hemant", "swara", "kalpana"]) ??
      findByLocales(["hi-in", "hi"]);
  } else {
    // Both Hindi and Hinglish stay on Indian Hindi voices — never English Prabhat
    picked =
      findByNames(["madhur", "hemant", "swara", "kalpana"]) ??
      findByLocales(lang === "hi" ? ["hi-in", "hi"] : ["hi-in", "hi", "en-in", "en"]);
  }
  return picked ? { voice: picked, langTag: picked.lang } : { voice: null, langTag: fallbackTag };
}

interface LiveSpeechRecognitionEvent {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface LiveSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: LiveSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type LiveSpeechCtor = new () => LiveSpeechRecognition;

function getLiveSpeechCtor(): LiveSpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: LiveSpeechCtor;
    webkitSpeechRecognition?: LiveSpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function buildRichDescription(f: InterviewFields, lang: ChatLanguage): string {
  const parts: string[] = [];
  if (f.issue.trim()) parts.push(f.issue.trim());
  const loc = [f.address.trim(), f.taluka_name.trim()].filter(Boolean).join(", ");
  if (loc) parts.push(`Location: ${loc}`);
  if (f.landmark.trim()) parts.push(`Landmark: ${f.landmark.trim()}`);
  if (f.duration.trim()) parts.push(`Duration: ${f.duration.trim()}`);
  if (f.impact.trim()) parts.push(`Impact/Risk: ${f.impact.trim()}`);
  const joined = parts.join("\n").trim();
  if (joined.length >= 10) return joined.slice(0, 4000);
  const pad =
    lang === "hi"
      ? "नागरिक वॉइस शिकायत"
      : lang === "mr"
        ? "नागरिक व्हॉइस तक्रार"
        : "Citizen voice grievance";
  return `${pad}: ${joined || f.title}`.slice(0, 4000);
}

export interface CitizenChatPortalProps {
  /** Compact embedded mode for the main homepage hero (hides side help guide & keeps balanced height). */
  embedded?: boolean;
  /** Authenticated Citizen Workspace mode (/citizen/chat) — guarantees account-linked submission & skips guest contact prompts. */
  citizenMode?: boolean;
}

export function CitizenChatPortal({
  embedded = false,
  citizenMode = false,
}: CitizenChatPortalProps = {}) {
  const { locale, theme, showToast } = useAppUi();
  const sealSrc = `/assets/brand/logo/seal-${theme}.png`;
  const [chatLang, setChatLang] = useState<ChatLanguage>(locale);
  const c = CHAT_COPY[chatLang];

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "assistant", text: CHAT_COPY[locale].greeting },
  ]);
  const [input, setInput] = useState(() => CHAT_COPY[locale].greetWord);
  const [busy, setBusy] = useState(false);
  const [collectedText, setCollectedText] = useState("");
  const [turnCount, setTurnCount] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Live Hands-Free Voice Interview State
  const [callActive, setCallActive] = useState(false);
  const [callPhase, setCallPhase] = useState<CallPhase>("idle");
  const [currentStep, setCurrentStep] = useState<InterviewStepId>("issue");
  const [interviewFields, setInterviewFields] = useState<InterviewFields>(createEmptyInterviewFields);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [submittedVoiceRef, setSubmittedVoiceRef] = useState<string | null>(null);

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
  const [verifiedUser, setVerifiedUser] = useState<AuthUserProfile | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const isLoggedIn = Boolean(citizenMode || verifiedUser || sessionUser);
  const activeUserName = verifiedUser?.display_name || sessionUser?.display_name || undefined;

  // Verify live HttpOnly session cookie & refresh in-memory CSRF token on mount
  // so logged-in citizens are NEVER mistakenly treated as Guests after a reload/new tab!
  useEffect(() => {
    let cancelled = false;
    void fetchMe({ skipIdleRefresh: true })
      .then((res) => {
        if (!cancelled) setVerifiedUser(res.data?.user ?? null);
      })
      .catch(() => {
        // Stay gracefully in guest mode when unauthenticated or offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Always-fresh refs for live voice callbacks (prevents stale closures)
  const callActiveRef = useRef(false);
  const callPausedRef = useRef(false);
  const callPhaseRef = useRef<CallPhase>("idle");
  const currentStepRef = useRef<InterviewStepId>("issue");
  const fieldsRef = useRef<InterviewFields>(interviewFields);
  const collectedTextRef = useRef("");
  const turnCountRef = useRef(0);
  const chatLangRef = useRef<ChatLanguage>(chatLang);
  const isLoggedInRef = useRef(isLoggedIn);
  const pendingAudiosRef = useRef(pendingAudios);
  const busyRef = useRef(false);
  const interviewIdemKeyRef = useRef<string>(`voice-${Date.now()}-${Math.random().toString(16).slice(2)}`);

  const recognitionRef = useRef<LiveSpeechRecognition | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const silenceTimerRef = useRef<number | null>(null);
  const ttsFallbackTimerRef = useRef<number | null>(null);
  const afterSpeakTimerRef = useRef<number | null>(null);
  const capturedTranscriptRef = useRef("");
  const noSpeechRetriesRef = useRef(0);
  const handlingTurnRef = useRef(false);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsBlobCacheRef = useRef<Map<string, string>>(new Map());
  const ttsPrefetchInflightRef = useRef<Set<string>>(new Set());
  const speechGenRef = useRef(0);
  const activeUtterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechSpeakDelayRef = useRef<number | null>(null);
  const listeningOpenedAtRef = useRef(0);
  const hasIntroducedInCallRef = useRef(false);
  const prevChatLangRef = useRef<ChatLanguage>(chatLang);
  const lastAskKeyRef = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const recErrorRef = useRef<string | null>(null);

  // Sync refs
  useEffect(() => {
    fieldsRef.current = interviewFields;
  }, [interviewFields]);
  useEffect(() => {
    collectedTextRef.current = collectedText;
  }, [collectedText]);
  useEffect(() => {
    turnCountRef.current = turnCount;
  }, [turnCount]);
  useEffect(() => {
    chatLangRef.current = chatLang;
  }, [chatLang]);
  useEffect(() => {
    isLoggedInRef.current = isLoggedIn;
  }, [isLoggedIn]);
  useEffect(() => {
    pendingAudiosRef.current = pendingAudios;
  }, [pendingAudios]);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  useEffect(() => {
    setSpeechSupported(Boolean(getLiveSpeechCtor()));
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore unavailable voices API
      }
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (ttsFallbackTimerRef.current !== null) {
      window.clearTimeout(ttsFallbackTimerRef.current);
      ttsFallbackTimerRef.current = null;
    }
    if (afterSpeakTimerRef.current !== null) {
      window.clearTimeout(afterSpeakTimerRef.current);
      afterSpeakTimerRef.current = null;
    }
  }, []);

  const stopMediaCapture = useCallback(() => {
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      try {
        mediaRecRef.current.stop();
      } catch {
        // Ignore stop race
      }
    }
    mediaRecRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  }, []);

  const stopRecognitionOnly = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop race
      }
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    // Advance generation token so NO stale fetch/audio/timer can ever resume, overlap, or reopen mic!
    speechGenRef.current += 1;
    if (ttsFallbackTimerRef.current !== null) {
      window.clearTimeout(ttsFallbackTimerRef.current);
      ttsFallbackTimerRef.current = null;
    }
    if (afterSpeakTimerRef.current !== null) {
      window.clearTimeout(afterSpeakTimerRef.current);
      afterSpeakTimerRef.current = null;
    }
    if (speechSpeakDelayRef.current !== null) {
      window.clearTimeout(speechSpeakDelayRef.current);
      speechSpeakDelayRef.current = null;
    }
    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {
        // Ignore abort race
      }
      ttsAbortRef.current = null;
    }
    if (ttsAudioRef.current) {
      try {
        ttsAudioRef.current.onloadedmetadata = null;
        ttsAudioRef.current.onplaying = null;
        ttsAudioRef.current.onended = null;
        ttsAudioRef.current.onerror = null;
        ttsAudioRef.current.pause();
        ttsAudioRef.current.removeAttribute("src");
        ttsAudioRef.current.load();
      } catch {
        // Ignore audio stop race
      }
      ttsAudioRef.current = null;
    }
    activeUtterRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel race
      }
    }
    setSpeakingMsgId(null);
  }, []);

  const setPhaseSafe = useCallback((phase: CallPhase) => {
    callPhaseRef.current = phase;
    setCallPhase(phase);
  }, []);

  const setStepSafe = useCallback((step: InterviewStepId) => {
    currentStepRef.current = step;
    setCurrentStep(step);
  }, []);

  const playBrowserSpeechFallback = useCallback(
    (cleaned: string, msgId: string, onDone: () => void, inCall: boolean, myGen: number) => {
      if (speechGenRef.current !== myGen) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onDone();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume?.();
        // Wait 80ms after cancel() so Chromium doesn't silently truncate or drop onend mid-sentence!
        speechSpeakDelayRef.current = window.setTimeout(() => {
          speechSpeakDelayRef.current = null;
          if (speechGenRef.current !== myGen) return;
          try {
            const utter = new SpeechSynthesisUtterance(cleaned);
            const { voice, langTag } = pickBestVoice(chatLangRef.current);
            if (voice) utter.voice = voice;
            utter.lang = langTag;
            utter.rate = 0.98;
            utter.pitch = 1.0;
            utter.volume = 0.85;
            // Hold a live ref so Chromium GC never kills the utterance mid-sentence!
            activeUtterRef.current = utter;
            utter.onstart = () => {
              if (speechGenRef.current !== myGen) return;
              setSpeakingMsgId(msgId);
              if (inCall && callActiveRef.current) setPhaseSafe("speaking");
            };
            utter.onend = () => {
              if (speechGenRef.current !== myGen) return;
              activeUtterRef.current = null;
              onDone();
            };
            utter.onerror = () => {
              if (speechGenRef.current !== myGen) return;
              activeUtterRef.current = null;
              onDone();
            };
            setSpeakingMsgId(msgId);
            if (inCall && callActiveRef.current) setPhaseSafe("speaking");
            window.speechSynthesis.speak(utter);
            // Generous safety net (never truncates long natural sentences!)
            const estMs = Math.max(cleaned.length * 170, 14000);
            if (ttsFallbackTimerRef.current !== null) window.clearTimeout(ttsFallbackTimerRef.current);
            ttsFallbackTimerRef.current = window.setTimeout(() => {
              if (speechGenRef.current !== myGen) return;
              activeUtterRef.current = null;
              onDone();
            }, estMs);
          } catch {
            if (speechGenRef.current === myGen) onDone();
          }
        }, 80);
      } catch {
        if (speechGenRef.current === myGen) onDone();
      }
    },
    [setPhaseSafe],
  );

  /** Unlock a single persistent Audio element on user click so async MP3s never get autoplay-blocked. */
  const unlockAudioElement = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!persistentAudioRef.current) {
      persistentAudioRef.current = new Audio();
      persistentAudioRef.current.preload = "auto";
    }
    try {
      window.speechSynthesis?.resume?.();
    } catch {
      // Ignore unavailable API
    }
  }, []);

  /** Silently pre-fetch neural TTS MP3 for upcoming call prompts so turn-taking plays in 0ms! */
  const prefetchTts = useCallback((rawText: string, lang: ChatLanguage) => {
    if (typeof window === "undefined" || typeof fetch === "undefined") return;
    const cleaned = sanitizeForSpeech(rawText);
    if (!cleaned) return;
    const cacheKey = `${lang}:${cleaned}`;
    if (ttsBlobCacheRef.current.has(cacheKey) || ttsPrefetchInflightRef.current.has(cacheKey)) {
      return;
    }
    ttsPrefetchInflightRef.current.add(cacheKey);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    void fetch(`${webEnv.apiBaseUrl}/api/v1/intake/tts`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text: cleaned.slice(0, 1150), language: lang }),
      signal: controller.signal,
    })
      .then(async (resp) => {
        if (!resp.ok) return;
        const blob = await resp.blob();
        if (blob && blob.size >= 200) {
          ttsBlobCacheRef.current.set(cacheKey, URL.createObjectURL(blob));
        }
      })
      .catch(() => {
        // Silent prefetch failure — live call still fetches or falls back cleanly
      })
      .finally(() => {
        window.clearTimeout(timer);
        ttsPrefetchInflightRef.current.delete(cacheKey);
      });
  }, []);

  const playNeuralVoiceOrFallback = useCallback(
    (cleaned: string, msgId: string, onDone: () => void, inCall: boolean) => {
      const myGen = speechGenRef.current;
      const lang = chatLangRef.current;
      const cacheKey = `${lang}:${cleaned}`;
      const cachedUrl = ttsBlobCacheRef.current.get(cacheKey);

      const safeOnDone = () => {
        if (speechGenRef.current !== myGen) return;
        if (ttsFallbackTimerRef.current !== null) {
          window.clearTimeout(ttsFallbackTimerRef.current);
          ttsFallbackTimerRef.current = null;
        }
        onDone();
      };

      const startAudioEl = (url: string) => {
        if (speechGenRef.current !== myGen) return;
        try {
          if (!persistentAudioRef.current) {
            persistentAudioRef.current = new Audio();
            persistentAudioRef.current.preload = "auto";
          }
          const audio = persistentAudioRef.current;
          audio.onloadedmetadata = null;
          audio.onplaying = null;
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.src = url;
          audio.volume = 0.85; // Clean, soft, natural neural voice level
          ttsAudioRef.current = audio;

          const armTimerFromDuration = () => {
            if (speechGenRef.current !== myGen) return;
            if (ttsFallbackTimerRef.current !== null) window.clearTimeout(ttsFallbackTimerRef.current);
            const durSec = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
            // Always allow the FULL real MP3 duration + 4.5s cushion — NEVER cut off mid-sentence!
            const safeMs = durSec > 0 ? durSec * 1000 + 4500 : Math.max(cleaned.length * 180, 18000);
            ttsFallbackTimerRef.current = window.setTimeout(safeOnDone, safeMs);
          };

          audio.onloadedmetadata = armTimerFromDuration;
          audio.onplaying = armTimerFromDuration;
          audio.onended = () => {
            if (ttsAudioRef.current === audio) ttsAudioRef.current = null;
            safeOnDone();
          };
          audio.onerror = () => {
            if (ttsAudioRef.current === audio) ttsAudioRef.current = null;
            if (speechGenRef.current !== myGen) return;
            playBrowserSpeechFallback(cleaned, msgId, safeOnDone, inCall, myGen);
          };

          setSpeakingMsgId(msgId);
          if (inCall && callActiveRef.current) setPhaseSafe("speaking");
          armTimerFromDuration();
          void audio.play().catch(() => {
            if (ttsAudioRef.current === audio) ttsAudioRef.current = null;
            if (speechGenRef.current !== myGen) return;
            playBrowserSpeechFallback(cleaned, msgId, safeOnDone, inCall, myGen);
          });
        } catch {
          playBrowserSpeechFallback(cleaned, msgId, safeOnDone, inCall, myGen);
        }
      };

      if (cachedUrl) {
        startAudioEl(cachedUrl);
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;
      // Fail fast on transient Edge TTS stalls so users never sit in 8-12s silence!
      const reqTimer = window.setTimeout(() => controller.abort(), cleaned.length > 350 ? 9000 : 5200);
      setSpeakingMsgId(msgId);
      if (inCall && callActiveRef.current) setPhaseSafe("speaking");

      void fetch(`${webEnv.apiBaseUrl}/api/v1/intake/tts`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text: cleaned.slice(0, 1150), language: lang }),
        signal: controller.signal,
      })
        .then(async (resp) => {
          window.clearTimeout(reqTimer);
          if (speechGenRef.current !== myGen || ttsAbortRef.current !== controller) return;
          ttsAbortRef.current = null;
          if (!resp.ok) {
            playBrowserSpeechFallback(cleaned, msgId, safeOnDone, inCall, myGen);
            return;
          }
          const blob = await resp.blob();
          if (speechGenRef.current !== myGen) return;
          if (!blob || blob.size < 200) {
            playBrowserSpeechFallback(cleaned, msgId, safeOnDone, inCall, myGen);
            return;
          }
          const objUrl = URL.createObjectURL(blob);
          ttsBlobCacheRef.current.set(cacheKey, objUrl);
          startAudioEl(objUrl);
        })
        .catch(() => {
          window.clearTimeout(reqTimer);
          if (speechGenRef.current !== myGen) return;
          if (ttsAbortRef.current === controller) ttsAbortRef.current = null;
          playBrowserSpeechFallback(cleaned, msgId, safeOnDone, inCall, myGen);
        });
    },
    [playBrowserSpeechFallback, setPhaseSafe],
  );

  const speakText = useCallback(
    (text: string, msgId: string, force = false) => {
      if (!force && !voiceEnabled) return;
      if (typeof window === "undefined") return;
      const cleaned = sanitizeForSpeech(text);
      if (!cleaned) return;
      unlockAudioElement();
      stopSpeaking();
      const onDone = () => {
        if (ttsFallbackTimerRef.current !== null) {
          window.clearTimeout(ttsFallbackTimerRef.current);
          ttsFallbackTimerRef.current = null;
        }
        setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
      };
      playNeuralVoiceOrFallback(cleaned, msgId, onDone, false);
    },
    [playNeuralVoiceOrFallback, stopSpeaking, unlockAudioElement, voiceEnabled],
  );

  // Clean up all timers, mic, audio & blob URLs on unmount
  useEffect(() => {
    const cache = ttsBlobCacheRef.current;
    return () => {
      callActiveRef.current = false;
      clearTimers();
      stopRecognitionOnly();
      stopMediaCapture();
      stopSpeaking();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [clearTimers, stopMediaCapture, stopRecognitionOnly, stopSpeaking]);

  const appendAssistantMessage = useCallback((text: string): string => {
    const id = `a-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setMessages((prev) => [...prev, { id, role: "assistant", text }]);
    return id;
  }, []);

  // Forward refs for mutually recursive live call handlers
  const startListeningRef = useRef<() => void>(() => {});
  const processAnswerRef = useRef<(raw: string) => Promise<void>>(async () => {});

  const speakAndThenListen = useCallback(
    (text: string, msgId: string, shouldListenAfter = true) => {
      // Echo prevention: ALWAYS kill mic & prior speech BEFORE speaking aloud!
      stopRecognitionOnly();
      stopMediaCapture();
      clearTimers();
      stopSpeaking();

      if (typeof window === "undefined") {
        return;
      }

      const cleaned = sanitizeForSpeech(text);
      if (!cleaned) {
        if (shouldListenAfter && callActiveRef.current && !callPausedRef.current) {
          afterSpeakTimerRef.current = window.setTimeout(() => startListeningRef.current(), 250);
        }
        return;
      }

      let finished = false;
      const onFinish = () => {
        if (finished) return;
        finished = true;
        if (ttsFallbackTimerRef.current !== null) {
          window.clearTimeout(ttsFallbackTimerRef.current);
          ttsFallbackTimerRef.current = null;
        }
        setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
        if (shouldListenAfter && callActiveRef.current && !callPausedRef.current) {
          // 550ms crisp gap after speaker stops so laptop speakers finish echoing before mic opens!
          afterSpeakTimerRef.current = window.setTimeout(() => {
            afterSpeakTimerRef.current = null;
            if (callActiveRef.current && !callPausedRef.current) {
              startListeningRef.current();
            }
          }, 550);
        }
      };

      playNeuralVoiceOrFallback(cleaned, msgId, onFinish, true);
    },
    [clearTimers, playNeuralVoiceOrFallback, stopMediaCapture, stopRecognitionOnly, stopSpeaking],
  );

  const finalizeListeningCapture = useCallback(() => {
    stopRecognitionOnly();
    const text = capturedTranscriptRef.current.replace(/\s+/g, " ").trim();
    capturedTranscriptRef.current = "";
    setInterimTranscript("");

    if (!callActiveRef.current || callPausedRef.current) return;

    if (!text || text.length < 2) {
      // Never nag or loop on aborted/network resets — silently re-listen once, then pause calmly!
      if (recErrorRef.current === "audio-capture") {
        recErrorRef.current = null;
        showToast("warning", "No microphone detected. Check your mic or type your answer below.");
        callPausedRef.current = true;
        setPhaseSafe("paused");
        return;
      }
      recErrorRef.current = null;
      noSpeechRetriesRef.current += 1;
      if (noSpeechRetriesRef.current === 1) {
        // Quiet first retry without cluttering chat with repeated prompts
        afterSpeakTimerRef.current = window.setTimeout(() => {
          afterSpeakTimerRef.current = null;
          if (callActiveRef.current && !callPausedRef.current && !handlingTurnRef.current) {
            startListeningRef.current();
          }
        }, 300);
        return;
      }
      callPausedRef.current = true;
      setPhaseSafe("paused");
      return;
    }

    recErrorRef.current = null;
    noSpeechRetriesRef.current = 0;
    void processAnswerRef.current(text);
  }, [setPhaseSafe, showToast, stopRecognitionOnly]);

  const startMediaFallbackRecording = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      showToast("warning", "Microphone unavailable — please type your answer below.");
      callPausedRef.current = true;
      setPhaseSafe("paused");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      mediaStreamRef.current = stream;
      mediaChunksRef.current = [];
      const rec = new MediaRecorder(stream);
      mediaRecRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) mediaChunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        const mime = rec.mimeType || "audio/webm";
        const blob = new Blob(mediaChunksRef.current, { type: mime });
        mediaChunksRef.current = [];
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        if (!callActiveRef.current || blob.size === 0) return;

        setPhaseSafe("processing");
        try {
          const lang: "en" | "hi" | "mr" =
            chatLangRef.current === "hinglish" ? "hi" : chatLangRef.current;
          const res = await transcribeVoiceNoteDetailed(blob, lang);
          const txt = (res.transcript || "").trim();
          if (txt) {
            void processAnswerRef.current(txt);
          } else {
            const v = VOICE_COPY[chatLangRef.current];
            const id = appendAssistantMessage(v.heardNothing);
            speakAndThenListen(v.heardNothing, id, false);
            callPausedRef.current = true;
            setPhaseSafe("paused");
          }
        } catch {
          callPausedRef.current = true;
          setPhaseSafe("paused");
        }
      };
      setPhaseSafe("listening");
      setInterimTranscript("Recording voice… tap Done Speaking when finished.");
      rec.start();
    } catch {
      showToast("warning", "Microphone permission denied. Please allow mic access or type below.");
      callPausedRef.current = true;
      setPhaseSafe("paused");
    }
  }, [appendAssistantMessage, setPhaseSafe, showToast, speakAndThenListen]);

  const startListeningTurn = useCallback(() => {
    if (!callActiveRef.current || callPausedRef.current || handlingTurnRef.current) return;
    stopSpeaking();
    stopRecognitionOnly();
    capturedTranscriptRef.current = "";
    setInterimTranscript("");

    const SpeechCtor = getLiveSpeechCtor();
    if (!SpeechCtor) {
      setSpeechSupported(false);
      void startMediaFallbackRecording();
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = CHAT_LANG_OPTIONS.find((o) => o.code === chatLangRef.current)?.speechLang ?? "en-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      recErrorRef.current = null;
      rec.onresult = (event) => {
        // Always rebuild from index 0 in continuous mode so Chrome never duplicates prior final words!
        let finalText = "";
        let interim = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i];
          const text = item?.[0]?.transcript ?? "";
          if (!text.trim()) continue;
          if (item?.isFinal) {
            finalText += ` ${text}`;
          } else {
            interim += ` ${text}`;
          }
        }
        const combined = `${finalText} ${interim}`.replace(/\s+/g, " ").trim();
        // Never arm the silence timer on blank interim events!
        if (!combined) return;
        // Ignore ultra-short speaker-tail echo within the first 350ms after opening the mic
        if (Date.now() - listeningOpenedAtRef.current < 350 && combined.length < 10) {
          return;
        }
        capturedTranscriptRef.current = combined;
        setInterimTranscript(combined);

        if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current);
        // Natural human pause: 2.4s normally, or 3.8s if sentence looks incomplete ("my problem is about...")!
        const pauseMs = isLikelyIncompleteSpeech(combined) ? 3800 : 2400;
        silenceTimerRef.current = window.setTimeout(() => {
          finalizeListeningCapture();
        }, pauseMs);
      };

      rec.onerror = (ev) => {
        recErrorRef.current = ev.error ?? null;
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          showToast("warning", "Microphone permission denied. Allow mic access or type below.");
          stopRecognitionOnly();
          callPausedRef.current = true;
          setPhaseSafe("paused");
        } else if (ev.error === "audio-capture") {
          showToast("warning", "No microphone detected. Check your mic or type below.");
          stopRecognitionOnly();
          callPausedRef.current = true;
          setPhaseSafe("paused");
        }
      };

      rec.onend = () => {
        if (!recognitionRef.current) return; // Manually cancelled/finalized
        recognitionRef.current = null;
        if (callActiveRef.current && !callPausedRef.current && !handlingTurnRef.current) {
          finalizeListeningCapture();
        }
      };

      recognitionRef.current = rec;
      listeningOpenedAtRef.current = Date.now();
      setPhaseSafe("listening");
      rec.start();
    } catch {
      void startMediaFallbackRecording();
    }
  }, [finalizeListeningCapture, setPhaseSafe, showToast, startMediaFallbackRecording, stopRecognitionOnly, stopSpeaking]);

  useEffect(() => {
    startListeningRef.current = startListeningTurn;
  }, [startListeningTurn]);

  const submitInterviewGrievance = useCallback(
    async (f: InterviewFields) => {
      const lang = chatLangRef.current;
      const v = VOICE_COPY[lang];
      const loggedIn = isLoggedInRef.current;

      if (!loggedIn) {
        if (!isValidEmail(f.guest_email) || !isValidIndianMobile(f.guest_mobile)) {
          const targetStep = !isValidEmail(f.guest_email) ? "guest_email" : "guest_mobile";
          setStepSafe(targetStep);
          callPausedRef.current = true;
          setPhaseSafe("paused");
          const msg = v.questions[targetStep];
          const msgId = `vc-${Date.now()}`;
          setMessages((prev) => [
            ...prev.filter((m) => !("kind" in m && m.kind === "voice_contact" && !m.saved)),
            { id: msgId, role: "assistant", kind: "voice_contact", text: msg },
          ]);
          speakAndThenListen(msg, msgId, false);
          return;
        }
      }

      setPhaseSafe("submitting");
      const ackId = appendAssistantMessage(v.submittingSpoken);
      speakAndThenListen(v.submittingSpoken, ackId, false);

      try {
        const submitLocale: "en" | "hi" | "mr" = lang === "hinglish" ? "hi" : lang;
        const cleanTitle = (f.title || f.issue || "Citizen voice grievance").slice(0, 200);
        const richDesc = buildRichDescription(f, lang);
        const draftRes = await createDraft({
          submission_mode: loggedIn ? "REGISTERED_CITIZEN" : "GUEST",
          locale: submitLocale,
          guest_email: loggedIn ? undefined : f.guest_email.trim().toLowerCase(),
          guest_mobile: loggedIn ? undefined : f.guest_mobile.trim(),
          payload: {
            title: cleanTitle,
            description: richDesc,
            category_id: f.category_id || "C001",
            citizen_verbal_confirmation: true,
            voice_interview_fields: {
              duration: f.duration,
              impact: f.impact,
              landmark: f.landmark,
            },
          },
        });
        const draftId = draftRes.data!.id;
        const guestToken = draftRes.data?.guest_draft_token ?? undefined;

        if (pendingAudiosRef.current.length > 0) {
          for (const rec of pendingAudiosRef.current.slice(0, 3)) {
            try {
              const audioFile = new File([rec.blob], rec.filename, {
                type: rec.blob.type || "audio/webm",
              });
              await uploadEvidenceFile(draftId, audioFile, guestToken);
            } catch {
              // Non-fatal
            }
          }
          setPendingAudios([]);
        }

        const receipt = await submitGrievanceAtomic({
          idempotencyKey: interviewIdemKeyRef.current,
          guestDraftToken: guestToken,
          captchaToken: null,
          payload: {
            draft_id: draftId,
            title: cleanTitle,
            description: richDesc,
            language: submitLocale,
            category_id: f.category_id || "C001",
            state_code: "IN-MH",
            district_code: "IN-MH-NANDED",
            taluka_code: f.taluka_code || null,
            address: f.address || f.taluka_name || "",
            landmark: f.landmark || "",
            latitude: null,
            longitude: null,
            guest_email: loggedIn ? undefined : f.guest_email.trim().toLowerCase(),
            guest_mobile: loggedIn ? undefined : f.guest_mobile.trim(),
            accuracy_accepted: true,
            evidence_relevance_accepted: true,
            consequences_accepted: true,
          },
        });

        const pubRef = receipt.public_reference;
        const snapshot: InterviewFields = { ...f };
        setSubmittedVoiceRef(pubRef);
        setCollectedText("");
        setTurnCount(0);
        callActiveRef.current = false;
        setCallActive(false);
        setPhaseSafe("done");
        stopRecognitionOnly();
        stopMediaCapture();
        const doneMsg = v.submittedSpoken(pubRef);
        const doneId = `vdone-${Date.now()}`;
        setMessages((prev) => {
          const hasOpenReview = prev.some(
            (m) => "kind" in m && m.kind === "voice_review" && !m.submittedRef,
          );
          const updated = hasOpenReview
            ? prev.map((m) =>
                "kind" in m && m.kind === "voice_review" && !m.submittedRef
                  ? {
                      ...m,
                      submittedRef: pubRef,
                      submittedDept: receipt.department_name || "",
                      submittedSla: receipt.resolution_due_at || null,
                      submittedSnapshot: snapshot,
                    }
                  : m,
              )
            : [
                ...prev,
                {
                  id: `vr-${Date.now()}`,
                  role: "assistant" as const,
                  kind: "voice_review" as const,
                  text: v.submittedBanner,
                  submittedRef: pubRef,
                  submittedDept: receipt.department_name || "",
                  submittedSla: receipt.resolution_due_at || null,
                  submittedSnapshot: snapshot,
                },
              ];
          return [...updated, { id: doneId, role: "assistant", text: doneMsg }];
        });
        speakAndThenListen(doneMsg, doneId, false);
        showToast("success", `Submitted by voice: ${pubRef}`);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("jm:grievance-submitted", { detail: { ref: pubRef } }));
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : v.submitFailedSpoken;
        showToast("error", errMsg);
        setPhaseSafe("paused");
        callPausedRef.current = true;
        const errId = appendAssistantMessage(v.submitFailedSpoken);
        speakAndThenListen(v.submitFailedSpoken, errId, false);
      }
    },
    [appendAssistantMessage, setPhaseSafe, setStepSafe, showToast, speakAndThenListen, stopMediaCapture, stopRecognitionOnly],
  );

  const askStepQuestion = useCallback(
    (step: InterviewStepId, updatedFields: InterviewFields, prefix = "") => {
      const lang = chatLangRef.current;
      const v = VOICE_COPY[lang];
      setStepSafe(step);
      let body: string;
      if (step === "confirm") {
        body = v.confirmReadout(updatedFields, isLoggedInRef.current);
      } else if (step === "issue") {
        // Play the friendly call intro strictly ONCE per call — never repeat on resume/retry/edit!
        body = hasIntroducedInCallRef.current ? SHORT_ISSUE_PROMPT[lang] : v.questions.issue;
        hasIntroducedInCallRef.current = true;
      } else {
        body = v.questions[step];
      }
      const fullText = prefix ? `${prefix} ${body}` : body;
      const askKey = `${step}|${fullText}`;
      const now = Date.now();
      // Hard guard: never emit/speak the exact same question twice within 1.2s
      if (lastAskKeyRef.current.key === askKey && now - lastAskKeyRef.current.at < 1200) {
        return;
      }
      lastAskKeyRef.current = { key: askKey, at: now };
      if (step === "guest_email" || step === "guest_mobile") {
        // NEVER listen via mic for email or 10-digit mobile — show clean in-chat typing card!
        stopRecognitionOnly();
        stopMediaCapture();
        callPausedRef.current = true;
        setPhaseSafe("paused");
        const msgId = `vc-${Date.now()}`;
        setMessages((prev) => [
          ...prev.filter((m) => !("kind" in m && m.kind === "voice_contact" && !m.saved)),
          { id: msgId, role: "assistant", kind: "voice_contact", text: fullText },
        ]);
        speakAndThenListen(fullText, msgId, false);
        return;
      }
      if (step === "confirm") {
        // Show one clean, live Review & Submit card right inside the chat stream (just like chatting!)
        const msgId = `vr-${Date.now()}`;
        setMessages((prev) => [
          ...prev.filter((m) => !("kind" in m && m.kind === "voice_review" && !m.submittedRef)),
          { id: msgId, role: "assistant", kind: "voice_review", text: fullText },
        ]);
        speakAndThenListen(fullText, msgId, true);
        return;
      }
      const msgId = appendAssistantMessage(fullText);
      speakAndThenListen(fullText, msgId, true);
      // Silently pre-fetch the very next likely call prompt so it plays instantaneously in 0ms!
      const nextMap: Partial<Record<InterviewStepId, InterviewStepId>> = {
        issue: "location",
        location: "landmark",
        landmark: "duration",
        duration: "impact",
        impact: isLoggedInRef.current ? undefined : "guest_email",
        guest_email: "guest_mobile",
      };
      const upcoming = nextMap[step];
      if (upcoming) {
        prefetchTts(v.questions[upcoming], lang);
      }
    },
    [appendAssistantMessage, prefetchTts, setStepSafe, speakAndThenListen],
  );

  const processInterviewAnswer = useCallback(
    async (rawAnswer: string) => {
      const text = rawAnswer.trim();
      if (!text || handlingTurnRef.current) return;
      handlingTurnRef.current = true;
      stopRecognitionOnly();
      stopSpeaking();

      const lang = chatLangRef.current;
      const v = VOICE_COPY[lang];
      const step = currentStepRef.current;
      const f = { ...fieldsRef.current };

      setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
      setPhaseSafe("processing");

      try {
        // 1. Live Grievance ID tracking anywhere inside the call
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
              speakAndThenListen(CHAT_COPY[lang].trackSpoken(ref, statusPretty, res.data.department_name), msgId, true);
              return;
            }
          } catch {
            const msgId = appendAssistantMessage(CHAT_COPY[lang].trackNotFound);
            speakAndThenListen(CHAT_COPY[lang].trackNotFound, msgId, true);
            return;
          }
        }

        // 2. Global voice commands
        if (detectReset(text)) {
          const fresh = createEmptyInterviewFields();
          interviewIdemKeyRef.current = `voice-${Date.now()}-${Math.random().toString(16).slice(2)}`;
          setInterviewFields(fresh);
          fieldsRef.current = fresh;
          setCollectedText("");
          setTurnCount(0);
          setSubmittedVoiceRef(null);
          askStepQuestion("issue", fresh);
          return;
        }
        if (detectCancel(text)) {
          callPausedRef.current = true;
          setPhaseSafe("paused");
          const msgId = appendAssistantMessage(v.cancelledSpoken);
          speakAndThenListen(v.cancelledSpoken, msgId, false);
          return;
        }
        if (detectRepeat(text)) {
          askStepQuestion(step, f);
          return;
        }
        // Prevent check-in words ("hello", "हॅलो", "are you there?") from overwriting fields like Impact!
        if (detectCheckInGreeting(text)) {
          askStepQuestion(step, f, v.listeningAck);
          return;
        }

        // 3. Optional skip commands
        if (detectSkip(text) && (step === "landmark" || step === "impact")) {
          if (step === "landmark") f.landmark_skipped = true;
          if (step === "impact") f.impact_skipped = true;
          setInterviewFields(f);
          fieldsRef.current = f;
          const next = findNextMissingStep(f, isLoggedInRef.current);
          askStepQuestion(next, f);
          return;
        }

        // 4. Typed email input from bottom composer (never re-opens mic!)
        if (step === "guest_email") {
          const candidate = text.replace(/\s+/g, "").toLowerCase();
          f.guest_email = candidate.includes("@") ? candidate : parseSpokenEmail(text);
          setInterviewFields(f);
          fieldsRef.current = f;
          if (!isValidEmail(f.guest_email)) {
            callPausedRef.current = true;
            setPhaseSafe("paused");
            const retryMsg = v.invalidEmail(f.guest_email);
            const id = appendAssistantMessage(retryMsg);
            speakAndThenListen(retryMsg, id, false);
            return;
          }
          setGuestEmail(f.guest_email);
          const next = findNextMissingStep(f, isLoggedInRef.current);
          if (next !== "guest_mobile") {
            callPausedRef.current = false;
            setMessages((prev) =>
              prev.map((m) => ("kind" in m && m.kind === "voice_contact" ? { ...m, saved: true } : m)),
            );
          }
          askStepQuestion(next, f);
          return;
        }

        // 5. Typed 10-digit Indian mobile input from bottom composer (never re-opens mic!)
        if (step === "guest_mobile") {
          const candidate = parseSpokenMobile(text);
          f.guest_mobile = candidate;
          setInterviewFields(f);
          fieldsRef.current = f;
          if (!isValidIndianMobile(candidate)) {
            callPausedRef.current = true;
            setPhaseSafe("paused");
            const retryMsg = v.invalidMobile(candidate);
            const id = appendAssistantMessage(retryMsg);
            speakAndThenListen(retryMsg, id, false);
            return;
          }
          setGuestMobile(candidate);
          callPausedRef.current = false;
          setMessages((prev) =>
            prev.map((m) => ("kind" in m && m.kind === "voice_contact" ? { ...m, saved: true } : m)),
          );
          const next = findNextMissingStep(f, isLoggedInRef.current);
          askStepQuestion(next, f);
          return;
        }

        // 6. Final verbal declaration & submission step
        if (step === "confirm") {
          if (detectConfirmYes(text)) {
            await submitInterviewGrievance(f);
            return;
          }
          const editTarget = detectEditField(text);
          if (editTarget) {
            if (editTarget === "guest_email") f.guest_email = "";
            if (editTarget === "guest_mobile") f.guest_mobile = "";
            if (editTarget === "landmark") {
              f.landmark = "";
              f.landmark_skipped = false;
            }
            if (editTarget === "impact") {
              f.impact = "";
              f.impact_skipped = false;
            }
            if (editTarget === "duration") f.duration = "";
            if (editTarget === "location") {
              f.address = "";
              f.taluka_code = "";
              f.taluka_name = "";
            }
            if (editTarget === "issue") {
              f.issue = "";
              f.title = "";
            }
            setInterviewFields(f);
            fieldsRef.current = f;
            askStepQuestion(editTarget, f, v.editJumpSpoken(v.stepLabels[editTarget]));
            return;
          }
          if (detectConfirmNo(text)) {
            const id = appendAssistantMessage(v.editPrompt);
            speakAndThenListen(v.editPrompt, id, true);
            return;
          }
          const id = appendAssistantMessage(v.confirmReadout(f, isLoggedInRef.current));
          speakAndThenListen(v.confirmReadout(f, isLoggedInRef.current), id, true);
          return;
        }

        // 7. Civic content steps (issue, location, landmark, duration, impact) -> Backend AI extraction
        const beforeHadLoc = Boolean(f.address || f.taluka_code);
        const beforeHadLandmark = Boolean(f.landmark);
        const beforeHadDuration = Boolean(f.duration);

        // Apply direct field value immediately so UI feels instantaneous
        if (step === "issue") f.issue = f.issue ? `${f.issue}. ${text}` : text;
        if (step === "location") f.address = text;
        if (step === "landmark") {
          f.landmark = text;
          f.landmark_skipped = false;
        }
        if (step === "duration") f.duration = text;
        if (step === "impact") {
          f.impact = text;
          f.impact_skipped = false;
        }

        let injectionNote = "";
        try {
          const turn = await sendConversationalChatTurn(
            {
              message: text,
              language: lang,
              history: [],
              collected_text: collectedTextRef.current,
              turn_count: turnCountRef.current,
              interview_mode: true,
              current_step: step,
              is_logged_in: isLoggedInRef.current,
              collected_fields: {
                issue: f.issue,
                title: f.title,
                category_id: f.category_id,
                taluka_code: f.taluka_code,
                address: f.address,
                landmark: f.landmark,
                duration: f.duration,
                impact: f.impact,
              },
            },
            5_000,
          );

          if (turn.injection_blocked && turn.reply) {
            injectionNote = turn.reply;
          }
          if (turn.intent === "security_blocked" && step === "issue") {
            const id = appendAssistantMessage(turn.reply || CHAT_COPY[lang].greeting);
            speakAndThenListen(turn.reply || CHAT_COPY[lang].greeting, id, true);
            return;
          }

          setCollectedText(turn.collected_text || collectedTextRef.current);
          setTurnCount(turn.turn_count || turnCountRef.current + 1);

          const extracted = turn.collected_fields || {};
          if (extracted.issue && !f.issue) f.issue = String(extracted.issue);
          if (extracted.title) f.title = String(extracted.title);
          if (extracted.summary) f.summary = String(extracted.summary);
          if (extracted.category_id) f.category_id = String(extracted.category_id);
          if (extracted.category_name) f.category_name = String(extracted.category_name);
          if (extracted.urgency) f.urgency = String(extracted.urgency);
          if (extracted.taluka_code) f.taluka_code = String(extracted.taluka_code);
          if (extracted.taluka_name) f.taluka_name = String(extracted.taluka_name);
          if (extracted.address && !f.address) f.address = String(extracted.address);
          if (extracted.landmark && !f.landmark) f.landmark = String(extracted.landmark);
          if (extracted.duration && !f.duration) f.duration = String(extracted.duration);
        } catch {
          // Graceful local continuation if backend wakes up slowly
          setCollectedText((prev) => (prev ? `${prev}. ${text}` : text));
        }

        setInterviewFields(f);
        fieldsRef.current = f;

        // Tell the user briefly if AI auto-captured extra fields from ONE sentence!
        const bonusCaptured: string[] = [];
        if (step === "issue") {
          if (!beforeHadLoc && (f.address || f.taluka_name)) bonusCaptured.push(v.stepLabels.location);
          if (!beforeHadLandmark && f.landmark) bonusCaptured.push(v.stepLabels.landmark);
          if (!beforeHadDuration && f.duration) bonusCaptured.push(v.stepLabels.duration);
        }
        const prefix = [
          injectionNote,
          bonusCaptured.length > 0 ? v.autoCapturedPrefix(bonusCaptured) : "",
        ]
          .filter(Boolean)
          .join(" ");

        const nextStep = findNextMissingStep(f, isLoggedInRef.current);
        askStepQuestion(nextStep, f, prefix);
      } finally {
        handlingTurnRef.current = false;
      }
    },
    [
      appendAssistantMessage,
      askStepQuestion,
      setPhaseSafe,
      speakAndThenListen,
      stopRecognitionOnly,
      stopSpeaking,
      submitInterviewGrievance,
    ],
  );

  useEffect(() => {
    processAnswerRef.current = processInterviewAnswer;
  }, [processInterviewAnswer]);

  const handleStartLiveCall = useCallback(() => {
    unlockAudioElement();
    clearTimers();
    stopRecognitionOnly();
    stopMediaCapture();
    stopSpeaking();
    noSpeechRetriesRef.current = 0;
    hasIntroducedInCallRef.current = false;
    lastAskKeyRef.current = { key: "", at: 0 };
    callPausedRef.current = false;
    callActiveRef.current = true;
    setCallActive(true);
    setVoiceEnabled(true);
    setSubmittedVoiceRef(null);
    // Clear pre-filled "Hi"/"नमस्ते"/"नमस्कार"/"Namaste" so the composer shows cleanly during the call!
    setInput((prev) => (AUTO_GREET_WORDS.has(prev.trim()) ? "" : prev));
    const nextStep = findNextMissingStep(fieldsRef.current, isLoggedInRef.current);
    askStepQuestion(nextStep, fieldsRef.current);
  }, [askStepQuestion, clearTimers, stopMediaCapture, stopRecognitionOnly, stopSpeaking, unlockAudioElement]);

  const handleEndLiveCall = useCallback(() => {
    callActiveRef.current = false;
    callPausedRef.current = false;
    clearTimers();
    stopRecognitionOnly();
    stopMediaCapture();
    stopSpeaking();
    setInterimTranscript("");
    setCallActive(false);
    setPhaseSafe("idle");
  }, [clearTimers, setPhaseSafe, stopMediaCapture, stopRecognitionOnly, stopSpeaking]);

  const handlePauseToggle = useCallback(() => {
    if (callPhaseRef.current === "paused") {
      callPausedRef.current = false;
      askStepQuestion(currentStepRef.current, fieldsRef.current);
    } else {
      callPausedRef.current = true;
      clearTimers();
      stopRecognitionOnly();
      stopMediaCapture();
      stopSpeaking();
      setInterimTranscript("");
      setPhaseSafe("paused");
    }
  }, [askStepQuestion, clearTimers, setPhaseSafe, stopMediaCapture, stopRecognitionOnly, stopSpeaking]);

  const handleInterruptAndSpeak = useCallback(() => {
    stopSpeaking();
    clearTimers();
    callPausedRef.current = false;
    startListeningTurn();
  }, [clearTimers, startListeningTurn, stopSpeaking]);

  const handleDoneSpeaking = useCallback(() => {
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      try {
        mediaRecRef.current.stop();
      } catch {
        // Ignore
      }
      return;
    }
    finalizeListeningCapture();
  }, [finalizeListeningCapture]);

  const handleRestartInterview = useCallback(() => {
    clearTimers();
    stopRecognitionOnly();
    stopMediaCapture();
    stopSpeaking();
    interviewIdemKeyRef.current = `voice-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const fresh = createEmptyInterviewFields();
    setInterviewFields(fresh);
    fieldsRef.current = fresh;
    setCollectedText("");
    setTurnCount(0);
    setSubmittedVoiceRef(null);
    setMessages((prev) =>
      prev.filter(
        (m) =>
          !(
            ("kind" in m && m.kind === "voice_review" && !m.submittedRef) ||
            ("kind" in m && m.kind === "voice_contact" && !m.saved)
          ),
      ),
    );
    noSpeechRetriesRef.current = 0;
    hasIntroducedInCallRef.current = false;
    lastAskKeyRef.current = { key: "", at: 0 };
    callPausedRef.current = false;
    callActiveRef.current = true;
    setCallActive(true);
    setVoiceEnabled(true);
    askStepQuestion("issue", fresh);
  }, [askStepQuestion, clearTimers, stopMediaCapture, stopRecognitionOnly, stopSpeaking]);

  const handleJumpToStep = useCallback(
    (step: InterviewStepId) => {
      if (!callActiveRef.current) return;
      clearTimers();
      stopRecognitionOnly();
      stopMediaCapture();
      stopSpeaking();
      callPausedRef.current = false;
      askStepQuestion(step, fieldsRef.current);
    },
    [askStepQuestion, clearTimers, stopMediaCapture, stopRecognitionOnly, stopSpeaking],
  );

  const handleInterviewFieldChange = useCallback((patch: Partial<InterviewFields>) => {
    setInterviewFields((prev) => {
      const next = { ...prev, ...patch };
      fieldsRef.current = next;
      return next;
    });
    if (patch.guest_email !== undefined) setGuestEmail(patch.guest_email);
    if (patch.guest_mobile !== undefined) setGuestMobile(patch.guest_mobile);
  }, []);

  useEffect(() => {
    setChatLang(locale);
  }, [locale]);

  const messagesCountRef = useRef(1);
  useEffect(() => {
    messagesCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    // Only stop speech when the user actually CHANGES chat language (never on initial mount / hydration!)
    if (prevChatLangRef.current !== chatLang) {
      prevChatLangRef.current = chatLang;
      if (!callActiveRef.current) {
        stopSpeaking();
      }
    }
    const nextCopy = CHAT_COPY[chatLang];
    if (voiceEnabled) {
      // Pre-warm Q1 for the active language silently so Live Call starts instantly!
      prefetchTts(VOICE_COPY[chatLang].questions.issue, chatLang);
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === "welcome" ? { ...m, text: nextCopy.greeting } : m)),
    );
    // Smart auto-switch greeting in chat box without ever overwriting a user's real complaint text!
    setInput((prev) => {
      const trimmed = prev.trim();
      if (AUTO_GREET_WORDS.has(trimmed)) {
        return nextCopy.greetWord;
      }
      if (!trimmed && messagesCountRef.current <= 1 && !callActiveRef.current) {
        return nextCopy.greetWord;
      }
      return prev;
    });
  }, [chatLang, prefetchTts, stopSpeaking, voiceEnabled]);

  useEffect(() => {
    // Scroll ONLY inside the chat feed container so embedded hero mode never jumps the whole page!
    if (feedRef.current) {
      feedRef.current.scrollTo({
        top: feedRef.current.scrollHeight,
        behavior: "smooth",
      });
    } else if (!embedded) {
      endRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }
  }, [messages, busy, embedded, interimTranscript, callPhase]);

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;
    setInput("");

    // If a Live Voice Call is active, typed input seamlessly answers the current interview step!
    if (callActiveRef.current && callPhaseRef.current !== "done") {
      await processInterviewAnswer(text);
      return;
    }

    stopSpeaking();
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

      const turn = await sendConversationalChatTurn(
        {
          message: text,
          language: chatLang,
          history: historyPayload,
          collected_text: collectedText,
          turn_count: turnCount,
        },
        10_000,
      );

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
    let draftId: string;
    let guestToken: string | undefined;
    try {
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
      draftId = draftRes.data!.id;
      guestToken = draftRes.data?.guest_draft_token ?? undefined;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not start grievance draft.");
      throw err;
    }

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
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("jm:grievance-submitted", { detail: { ref: pubRef } }));
    }
  };

  const isFreshWelcome = messages.length === 1 && !callActive && !busy;

  return (
    <div className="relative w-full text-left">
      {/* Main Sleek Full-Height AI Chat Workspace */}
      <div
        className={`flex min-w-0 flex-col overflow-hidden rounded-3xl border ${
          embedded
            ? "w-full"
            : "mx-auto h-[calc(100dvh-116px)] min-h-[520px] max-h-[820px] w-full max-w-5xl"
        }`}
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-border-subtle)",
          boxShadow: "var(--jm-shadow-md)",
        }}
      >
        {/* Slim Single-Row Header (~58px — official civic seal!) */}
        <header
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 sm:flex-nowrap sm:px-5"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white p-0.5 shadow-sm"
              style={{ borderColor: "var(--jm-primary)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sealSrc}
                alt="JanMitra Official Civic Seal"
                className="h-full w-full select-none object-contain"
              />
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <p className="font-display truncate text-sm font-extrabold tracking-tight sm:text-base">
                JanMitra AI
              </p>
              <span
                data-no-translate="true"
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={
                  isLoggedIn
                    ? { backgroundColor: "#e8f5ee", color: "#0f7a53" }
                    : { backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }
                }
                title={isLoggedIn && activeUserName ? `Linked to ${activeUserName}` : undefined}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: isLoggedIn ? "#0f7a53" : "var(--jm-primary)" }}
                />
                {isLoggedIn ? "Linked" : "Guest"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
            {/* Compact inline segmented language switcher (1-click, zero extra row!) */}
            <div
              className="inline-flex items-center rounded-full border p-0.5"
              role="group"
              aria-label="Chat language"
              style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
            >
              {CHAT_LANG_OPTIONS.map((opt) => {
                const active = chatLang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setChatLang(opt.code)}
                    className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                      active
                        ? "bg-[var(--jm-primary)] text-white"
                        : "bg-transparent text-[var(--jm-text-secondary)] hover:bg-[#efe1d1]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Single compact Voice On/Off toggle */}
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
              title={voiceEnabled ? c.voiceOn : c.voiceMuted}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                voiceEnabled
                  ? "border-[var(--jm-primary)] bg-[var(--jm-primary)] text-white hover:opacity-90"
                  : "border-[var(--jm-border-strong)] bg-white text-[var(--jm-text-secondary)] hover:bg-[#f4e9dc]"
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {embedded ? (
              <Link
                href="/chat"
                data-no-translate="true"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--jm-border-strong)] bg-white px-3 text-[11px] font-bold text-[var(--jm-primary)] transition-colors hover:bg-[#f4e9dc]"
              >
                {chatLang === "hi"
                  ? "फुल →"
                  : chatLang === "mr"
                    ? "पूर्ण →"
                    : "Expand →"}
              </Link>
            ) : (
              <button
                type="button"
                data-no-translate="true"
                onClick={() => setHelpOpen(true)}
                aria-label="Open help guide"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--jm-border-strong)] bg-white px-2.5 text-[11px] font-bold text-[var(--jm-text-primary)] transition-colors hover:bg-[#f4e9dc]"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Help</span>
              </button>
            )}
          </div>
        </header>

        {/* Slim Live Call Strip (renders null when idle; never covers the chat or clips the composer!) */}
        <LiveVoiceStudio
          chatLang={chatLang}
          isLoggedIn={isLoggedIn}
          callActive={callActive}
          callPhase={callPhase}
          currentStep={currentStep}
          interimTranscript={interimTranscript}
          speechRecognitionSupported={speechSupported}
          fields={interviewFields}
          submittedRef={submittedVoiceRef}
          onEndCall={handleEndLiveCall}
          onPauseToggle={handlePauseToggle}
          onInterruptAndSpeak={handleInterruptAndSpeak}
          onDoneSpeaking={handleDoneSpeaking}
          onRestart={handleRestartInterview}
          onConfirmSubmitClick={() => void submitInterviewGrievance(fieldsRef.current)}
          onJumpToStep={handleJumpToStep}
          onFieldChange={handleInterviewFieldChange}
        />

        {/* Scrollable Center Conversation Area */}
        <div
          ref={feedRef}
          className={`jm-shutter-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 ${
            embedded ? (callActive ? "max-h-[380px] min-h-[220px]" : "max-h-[300px] min-h-[200px]") : ""
          }`}
        >
          {isFreshWelcome && !embedded ? (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center py-6 text-center">
              {/* Official Government-Grade Sovereign JanMitra Civic Seal */}
              <div
                className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 bg-white p-1.5 shadow-sm"
                style={{
                  borderColor: "var(--jm-primary)",
                  boxShadow: "0 0 0 6px var(--jm-bg-almond)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sealSrc}
                  alt="JanMitra Official Public Grievance Seal"
                  className="h-full w-full select-none object-contain"
                />
              </div>
              <p
                className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ color: "var(--jm-text-muted)" }}
              >
                Public Grievance Assistant
              </p>
              <h2
                data-no-translate="true"
                className="font-display text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                {activeUserName ? `${c.greetWord}, ${activeUserName}` : `${c.greetWord} — JanMitra AI`}
              </h2>
              <p
                className="mt-2 max-w-lg text-sm leading-relaxed"
                style={{ color: "var(--jm-text-secondary)" }}
              >
                {messages[0]?.text}
              </p>

              <div className="mt-5 flex items-center justify-center">
                <button
                  type="button"
                  data-no-translate="true"
                  onClick={() => {
                    const welcomeMsg = messages[0];
                    if (!welcomeMsg) return;
                    if (speakingMsgId === welcomeMsg.id) {
                      stopSpeaking();
                    } else {
                      speakText(welcomeMsg.text, welcomeMsg.id, true);
                    }
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--jm-border-strong)] bg-[var(--jm-bg-cream)] px-5 text-xs font-bold text-[var(--jm-primary)] transition-colors hover:bg-[#f4e9dc]"
                >
                  {speakingMsgId === "welcome" ? (
                    <>
                      <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                      <span>{c.stopVoiceBtn}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{c.talkGreetingBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {m.role === "assistant" && (
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white p-0.5"
                  style={{ borderColor: "var(--jm-primary)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sealSrc}
                    alt="JanMitra"
                    className="h-full w-full select-none object-contain"
                  />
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
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                      speakingMsgId === m.id
                        ? "border-[var(--jm-primary)] bg-[var(--jm-primary)] text-white hover:bg-[var(--jm-primary-hover)]"
                        : "border-[var(--jm-border-subtle)] bg-[var(--jm-surface)] text-[var(--jm-primary)] hover:bg-[#f4e9dc]"
                    }`}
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

              {"kind" in m && m.kind === "voice_contact" && (() => {
                const v = VOICE_COPY[chatLang];
                const emailOk = isValidEmail(interviewFields.guest_email);
                const mobileOk = isValidIndianMobile(interviewFields.guest_mobile);
                const bothOk = emailOk && mobileOk;
                return (
                  <div
                    data-no-translate="true"
                    className="space-y-3 rounded-xl border p-3.5 text-xs"
                    style={{
                      backgroundColor: "var(--jm-surface)",
                      borderColor: m.saved ? "var(--jm-status-ok)" : "var(--jm-primary)",
                    }}
                  >
                    {m.saved ? (
                      <div className="flex flex-wrap items-center gap-2 font-bold" style={{ color: "var(--jm-status-ok)" }}>
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {v.contactSavedLabel}: {interviewFields.guest_email} · {interviewFields.guest_mobile}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p
                            className="font-extrabold uppercase tracking-wider"
                            style={{ color: "var(--jm-primary)" }}
                          >
                            {v.contactCardHeading}
                          </p>
                          <p className="mt-0.5 text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                            {v.contactCardSub}
                          </p>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <label className="block space-y-1">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.email}
                            </span>
                            <input
                              type="email"
                              autoComplete="email"
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              value={interviewFields.guest_email}
                              onChange={(e) =>
                                handleInterviewFieldChange({ guest_email: e.target.value.trimStart() })
                              }
                              placeholder="name@gmail.com"
                              className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium"
                              style={{
                                borderColor:
                                  interviewFields.guest_email && !emailOk
                                    ? "var(--jm-status-danger)"
                                    : emailOk
                                      ? "var(--jm-status-ok)"
                                      : "var(--jm-border-strong)",
                              }}
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.mobile}
                            </span>
                            <input
                              type="tel"
                              inputMode="numeric"
                              autoComplete="tel"
                              value={interviewFields.guest_mobile}
                              onChange={(e) => {
                                let d = e.target.value.replace(/\D/g, "");
                                if (d.startsWith("91") && d.length === 12) d = d.slice(2);
                                handleInterviewFieldChange({ guest_mobile: d.slice(0, 10) });
                              }}
                              placeholder="9876543210"
                              className="min-h-9 w-full rounded-lg border px-2.5 text-xs font-medium tabular-nums"
                              style={{
                                borderColor:
                                  interviewFields.guest_mobile && !mobileOk
                                    ? "var(--jm-status-danger)"
                                    : mobileOk
                                      ? "var(--jm-status-ok)"
                                      : "var(--jm-border-strong)",
                              }}
                            />
                          </label>
                        </div>

                        <button
                          type="button"
                          disabled={!bothOk}
                          onClick={() => {
                            const cleanEmail = interviewFields.guest_email.trim().toLowerCase();
                            const cleanMobile = interviewFields.guest_mobile.trim();
                            if (!isValidEmail(cleanEmail)) {
                              showToast("warning", v.invalidEmail(cleanEmail));
                              return;
                            }
                            if (!isValidIndianMobile(cleanMobile)) {
                              showToast("warning", v.invalidMobile(cleanMobile));
                              return;
                            }
                            const nextF = {
                              ...fieldsRef.current,
                              guest_email: cleanEmail,
                              guest_mobile: cleanMobile,
                            };
                            fieldsRef.current = nextF;
                            setInterviewFields(nextF);
                            setGuestEmail(cleanEmail);
                            setGuestMobile(cleanMobile);
                            setMessages((prev) =>
                              prev.map((item) =>
                                item.id === m.id && "kind" in item && item.kind === "voice_contact"
                                  ? { ...item, saved: true }
                                  : item,
                              ),
                            );
                            callPausedRef.current = false;
                            askStepQuestion("confirm", nextF);
                          }}
                          className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold text-white transition-opacity hover:opacity-95 disabled:opacity-45"
                          style={{ backgroundColor: "var(--jm-primary)" }}
                        >
                          <span>{v.contactSaveBtn}</span>
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}

              {"kind" in m && m.kind === "voice_review" && (() => {
                const v = VOICE_COPY[chatLang];
                const snap = m.submittedSnapshot ?? interviewFields;
                const done = Boolean(m.submittedRef);
                return (
                  <div
                    data-no-translate="true"
                    className="space-y-3 rounded-xl border p-3.5 text-xs"
                    style={{
                      backgroundColor: "var(--jm-surface)",
                      borderColor: done ? "var(--jm-status-ok)" : "var(--jm-primary)",
                    }}
                  >
                    {done && m.submittedRef ? (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 font-extrabold"
                            style={{ color: "var(--jm-status-ok)" }}
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>{v.submittedBanner}</span>
                          </span>
                          <CopyableIdPill value={m.submittedRef} />
                        </div>

                        <div
                          className="grid gap-1.5 rounded-lg border p-2.5 sm:grid-cols-2"
                          style={{
                            backgroundColor: "var(--jm-bg-cream)",
                            borderColor: "var(--jm-border-subtle)",
                          }}
                        >
                          <p className="sm:col-span-2">
                            <strong>{v.fieldLabels.issue}:</strong> {snap.issue || "—"}
                          </p>
                          <p>
                            <strong>{v.fieldLabels.category}:</strong> {snap.category_name || "General"}
                          </p>
                          <p>
                            <strong>{v.fieldLabels.location}:</strong>{" "}
                            {[snap.address, snap.taluka_name].filter(Boolean).join(", ") || "—"}
                          </p>
                          {snap.landmark && (
                            <p>
                              <strong>{v.fieldLabels.landmark}:</strong> {snap.landmark}
                            </p>
                          )}
                          {snap.duration && (
                            <p>
                              <strong>{v.fieldLabels.duration}:</strong> {snap.duration}
                            </p>
                          )}
                          {snap.impact && (
                            <p>
                              <strong>{v.fieldLabels.impact}:</strong> {snap.impact}
                            </p>
                          )}
                          {m.submittedDept && (
                            <p>
                              <strong>{c.deptLabel}</strong> {m.submittedDept}
                            </p>
                          )}
                          {m.submittedSla && (
                            <p className="tabular-nums">
                              <strong>{c.slaLabel}</strong>{" "}
                              {new Date(m.submittedSla).toLocaleDateString()}
                            </p>
                          )}
                        </div>

                        <ReceiptDownloadButtons
                          size="sm"
                          data={{
                            filenameBase: m.submittedRef,
                            heading: "JanMitra AI — Voice Grievance Receipt",
                            subheading: "Submitted via Live Talking AI Assistant",
                            referenceId: m.submittedRef,
                            status: "SUBMITTED",
                            rows: [
                              { label: "Grievance ID", value: m.submittedRef },
                              { label: "Problem", value: snap.issue || snap.title || "Grievance" },
                              { label: "Category", value: snap.category_name || snap.category_id || "General" },
                              {
                                label: "Location",
                                value: [snap.address, snap.taluka_name].filter(Boolean).join(", ") || "—",
                              },
                              ...(snap.landmark ? [{ label: "Landmark", value: snap.landmark }] : []),
                              ...(snap.duration ? [{ label: "Duration", value: snap.duration }] : []),
                              ...(m.submittedDept ? [{ label: "Department", value: m.submittedDept }] : []),
                              {
                                label: "Mode",
                                value: isLoggedIn ? "Registered Citizen (Linked)" : "Guest Filing",
                              },
                              ...(m.submittedSla
                                ? [{ label: "SLA Target", value: new Date(m.submittedSla).toLocaleDateString() }]
                                : []),
                            ],
                            note: "Keep this receipt to track status anytime at /track (zero login needed).",
                          }}
                        />

                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                          <Link
                            href={`/track?id=${encodeURIComponent(m.submittedRef)}`}
                            className="underline"
                            style={{ color: "var(--jm-primary)" }}
                          >
                            {v.viewTimelineBtn}
                          </Link>
                          {isLoggedIn && (
                            <Link
                              href={`/citizen/grievances/${encodeURIComponent(m.submittedRef)}`}
                              className="underline"
                              style={{ color: "var(--jm-status-ok)" }}
                            >
                              Open in My Grievances →
                            </Link>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p
                            className="font-extrabold uppercase tracking-wider"
                            style={{ color: "var(--jm-primary)" }}
                          >
                            {v.reviewCardHeading}
                          </p>
                          <p className="mt-0.5 text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
                            {v.reviewCardSub}
                          </p>
                        </div>

                        {(interviewFields.category_name || interviewFields.urgency) && (
                          <div className="flex flex-wrap gap-1.5">
                            {interviewFields.category_name && (
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                style={{
                                  backgroundColor: "var(--jm-bg-almond)",
                                  color: "var(--jm-primary)",
                                }}
                              >
                                {v.fieldLabels.category}: {interviewFields.category_name}
                              </span>
                            )}
                            {interviewFields.urgency && (
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                style={{
                                  backgroundColor: "var(--jm-status-warn-bg)",
                                  color: "var(--jm-status-warn)",
                                }}
                              >
                                {v.fieldLabels.urgency}: {interviewFields.urgency}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="block space-y-0.5 sm:col-span-2">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.issue}
                            </span>
                            <input
                              type="text"
                              value={interviewFields.issue}
                              onChange={(e) => handleInterviewFieldChange({ issue: e.target.value })}
                              className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                              style={{ borderColor: "var(--jm-border-subtle)" }}
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.location}
                            </span>
                            <input
                              type="text"
                              value={interviewFields.address || interviewFields.taluka_name}
                              onChange={(e) => handleInterviewFieldChange({ address: e.target.value })}
                              className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                              style={{ borderColor: "var(--jm-border-subtle)" }}
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.landmark}
                            </span>
                            <input
                              type="text"
                              value={
                                interviewFields.landmark_skipped && !interviewFields.landmark
                                  ? v.skippedLabel
                                  : interviewFields.landmark
                              }
                              onChange={(e) =>
                                handleInterviewFieldChange({
                                  landmark: e.target.value,
                                  landmark_skipped: false,
                                })
                              }
                              className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                              style={{ borderColor: "var(--jm-border-subtle)" }}
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.duration}
                            </span>
                            <input
                              type="text"
                              value={interviewFields.duration}
                              onChange={(e) => handleInterviewFieldChange({ duration: e.target.value })}
                              className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                              style={{ borderColor: "var(--jm-border-subtle)" }}
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                              {v.fieldLabels.impact}
                            </span>
                            <input
                              type="text"
                              value={
                                interviewFields.impact_skipped && !interviewFields.impact
                                  ? v.skippedLabel
                                  : interviewFields.impact
                              }
                              onChange={(e) =>
                                handleInterviewFieldChange({
                                  impact: e.target.value,
                                  impact_skipped: false,
                                })
                              }
                              className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                              style={{ borderColor: "var(--jm-border-subtle)" }}
                            />
                          </label>
                          {!isLoggedIn && (
                            <>
                              <label className="block space-y-0.5">
                                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                                  {v.fieldLabels.email}
                                </span>
                                <input
                                  type="email"
                                  value={interviewFields.guest_email}
                                  onChange={(e) =>
                                    handleInterviewFieldChange({ guest_email: e.target.value })
                                  }
                                  placeholder="name@gmail.com"
                                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium"
                                  style={{ borderColor: "var(--jm-border-subtle)" }}
                                />
                              </label>
                              <label className="block space-y-0.5">
                                <span className="text-[11px] font-bold" style={{ color: "var(--jm-text-secondary)" }}>
                                  {v.fieldLabels.mobile}
                                </span>
                                <input
                                  type="tel"
                                  value={interviewFields.guest_mobile}
                                  onChange={(e) =>
                                    handleInterviewFieldChange({ guest_mobile: e.target.value })
                                  }
                                  placeholder="9876543210"
                                  className="min-h-8 w-full rounded-lg border px-2.5 text-xs font-medium tabular-nums"
                                  style={{ borderColor: "var(--jm-border-subtle)" }}
                                />
                              </label>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => void submitInterviewGrievance(fieldsRef.current)}
                          disabled={callPhase === "submitting"}
                          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full px-5 text-xs font-extrabold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                          style={{ backgroundColor: "#0f7a53" }}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{v.confirmNowBtn}</span>
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}

              {"kind" in m && m.kind === "draft" && (
                <div
                  className="space-y-3 rounded-xl border p-3.5 text-xs"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-primary)",
                  }}
                >
                  {m.submittedRef ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: "var(--jm-status-ok)" }} data-no-translate="true">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{c.submittedBadge}</span>
                        </span>
                        <CopyableIdPill value={m.submittedRef} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ReceiptDownloadButtons
                          size="sm"
                          data={{
                            filenameBase: m.submittedRef,
                            heading: "JanMitra AI — Grievance Receipt",
                            subheading: "Submitted via AI Chat Assistant",
                            referenceId: m.submittedRef,
                            status: "SUBMITTED",
                            rows: [
                              { label: "Grievance ID", value: m.submittedRef },
                              { label: "Title", value: draftTitle || m.analysis.suggested_title || "Grievance" },
                              { label: "Category", value: m.analysis.suggested_category_name ?? draftCatId },
                              { label: "Mode", value: isLoggedIn ? "Registered Citizen (Linked)" : "Guest Filing" },
                            ],
                            note: "Keep this receipt to track status anytime at /track (zero login needed).",
                          }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                        <Link
                          href={`/track?id=${encodeURIComponent(m.submittedRef)}`}
                          className="underline"
                          style={{ color: "var(--jm-primary)" }}
                        >
                          Track by ID →
                        </Link>
                        {isLoggedIn && (
                          <Link
                            href={`/citizen/grievances/${encodeURIComponent(m.submittedRef)}`}
                            className="underline"
                            style={{ color: "var(--jm-status-ok)" }}
                          >
                            Open in My Grievances →
                          </Link>
                        )}
                      </div>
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
                        href={`${isLoggedIn ? "/submit" : "/submit/guest"}?q=${encodeURIComponent(m.rawText)}`}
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
        {callActive && (callPhase === "listening" || interimTranscript) && (
          <div className="flex justify-end" data-no-translate="true">
            <div
              className="max-w-[85%] rounded-2xl border-2 border-dashed px-4 py-2.5 text-sm"
              style={{
                borderColor: "#dc2626",
                backgroundColor: "#fff",
                color: "var(--jm-text-primary)",
              }}
            >
              <span className="mr-2 text-[10px] font-extrabold uppercase tracking-wider text-red-600">
                {VOICE_COPY[chatLang].hearingLiveLabel}
              </span>
              <span className="font-medium">
                {interimTranscript || VOICE_COPY[chatLang].waitingVoiceHint}
              </span>
            </div>
          </div>
        )}
        {busy && (
          <div className="flex items-center gap-2.5 justify-start">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white p-0.5"
              style={{ borderColor: "var(--jm-primary)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sealSrc}
                alt="JanMitra"
                className="h-full w-full select-none object-contain"
              />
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
          )}
      </div>

      {/* Pinned Floating Bottom Composer Dock (ALWAYS visible on one screen!) */}
      <div
        className="shrink-0 border-t px-3 py-3 sm:px-5"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        {pendingAudios.length > 0 && (
          <div
            data-no-translate="true"
            className="mx-auto mb-2 flex max-w-3xl items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold"
            style={{ backgroundColor: "var(--jm-bg-ginger-cream)", borderColor: "var(--jm-border-subtle)", color: "var(--jm-primary)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
          className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-3xl border bg-[var(--jm-bg-cream)] px-2.5 py-2 transition-colors focus-within:border-[var(--jm-primary)] sm:flex-nowrap sm:rounded-full sm:pl-4"
          style={{ borderColor: "var(--jm-border-strong)" }}
        >
          <input
            id="chat-composer-input"
            name="chatMessage"
            aria-label={c.placeholder}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={c.placeholder}
            className="min-h-10 w-full min-w-0 flex-1 bg-transparent px-2 text-sm font-medium outline-none sm:w-auto"
            style={{ color: "var(--jm-text-primary)" }}
          />

          <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto">
            {!callActive && (
              <button
                type="button"
                data-no-translate="true"
                onClick={handleStartLiveCall}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: "#0f7a53" }}
                title="Start hands-free live voice call"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live Call</span>
              </button>
            )}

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
              size="sm"
              className="min-h-9 shrink-0 rounded-full px-4 text-xs font-bold"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{c.send}</span>
            </ActionButton>
          </div>
        </form>
      </div>
      </div>

      {/* Collapsible Slide-Over Help Drawer (keeps main screen clean & spacious!) */}
      {!embedded && helpOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close help drawer"
            className="flex-1 bg-black/40"
            onClick={() => setHelpOpen(false)}
          />
          <div
            className="jm-shutter-scroll flex h-dvh w-full max-w-sm flex-col overflow-y-auto border-l p-4"
            style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-sm font-extrabold" style={{ color: "var(--jm-primary)" }}>
                Help &amp; Filing Guide
              </p>
              <button
                type="button"
                aria-label="Close help guide"
                onClick={() => setHelpOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--jm-border-subtle)] bg-white hover:bg-[#f4e9dc]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ChatHelpSidebar
              chatLang={chatLang}
              isLoggedIn={isLoggedIn}
              userDisplayName={activeUserName}
            />
          </div>
        </div>
      )}
    </div>
  );
}
