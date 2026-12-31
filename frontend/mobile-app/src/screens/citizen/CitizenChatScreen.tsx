import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import { Audio } from "expo-av";
import { Feather } from "@expo/vector-icons";
import {
  isValidEmail,
  isValidIndianMobile,
  type AuthUser,
  type LocaleCode,
  type UiThemeId,
} from "@janmitra/shared";
import {
  ActionButton,
  CopyableIdPill,
  useToast,
  VoiceRecorderNative,
} from "@/components";
import { citizenService, type PublicTrackingPayload } from "@/services/citizenService";
import {
  intakeService,
  type AdvisoryAnalysis,
  type UploadableFile,
} from "@/services/intakeService";
import { pdfExportService, type ReceiptPdfData } from "@/services/pdfExportService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";
import {
  buildRichDescription,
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
  getActiveSteps,
  isStepCompleted,
  MOBILE_VOICE_COPY,
  parseSpokenEmail,
  parseSpokenMobile,
  sanitizeForSpeech,
  SHORT_ISSUE_PROMPT,
  type CallPhase,
  type InterviewFields,
  type InterviewStepId,
  type VoiceLang,
} from "@/utils/voiceInterviewMobile";

const SEAL_BY_THEME: Record<UiThemeId, number> = {
  peacock: require("../../../assets/brand/logo/seal-peacock.png"),
  maroon: require("../../../assets/brand/logo/seal-maroon.png"),
  black: require("../../../assets/brand/logo/seal-black.png"),
  navy: require("../../../assets/brand/logo/seal-navy.png"),
};

const CHAT_LANGS: { code: VoiceLang; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
  { code: "hinglish", label: "Hinglish" },
];

const COPY: Record<
  VoiceLang,
  {
    greetWord: string;
    greeting: string;
    placeholder: string;
    sendBtn: string;
    liveCallBtn: string;
    hearGreetingBtn: string;
    listenBtn: string;
    stopBtn: string;
    thinkingLabel: string;
    speakingLabel: string;
    confirmBtn: string;
    confirmHeading: string;
    submittedPrefix: string;
    submittedBadge: string;
    trackNotFound: string;
    draftNote: string;
    guestNote: string;
    guestEmailPlaceholder: string;
    guestMobilePlaceholder: string;
    locationLabel: string;
    deptLabel: string;
    slaLabel: string;
    pdfBtn: string;
    decl1: string;
    decl2: string;
    decl3: string;
    trackSpoken: (ref: string, status: string, dept: string) => string;
    submittedSpoken: (ref: string) => string;
  }
> = {
  en: {
    greetWord: "Hi",
    greeting:
      "Hi! I am JanMitra AI. What is your grievance today? You can type or speak in your own words — or paste a Grievance ID (e.g. GRV-2026-...) to track status.",
    placeholder: "Type complaint or Grievance ID…",
    sendBtn: "Send",
    liveCallBtn: "Live Call",
    hearGreetingBtn: "Hear AI Greeting",
    listenBtn: "Listen",
    stopBtn: "Stop",
    thinkingLabel: "JanMitra is thinking…",
    speakingLabel: "Speaking…",
    confirmHeading: "Review structured complaint before submitting",
    confirmBtn: "Confirm & Submit",
    submittedPrefix: "Complaint registered! Your Grievance ID is:",
    submittedBadge: "Submitted!",
    trackNotFound: "Could not find that Grievance ID. Please double-check.",
    draftNote: "I structured your complaint below. Review and tap Confirm & Submit:",
    guestNote: "Guest mode — enter email & 10-digit mobile for your receipt.",
    guestEmailPlaceholder: "Email for receipt (e.g. you@gmail.com)",
    guestMobilePlaceholder: "10-digit Indian mobile number",
    locationLabel: "Location:",
    deptLabel: "Department:",
    slaLabel: "Target SLA:",
    pdfBtn: "Download / Share PDF Receipt",
    decl1: "Information is accurate to the best of my knowledge.",
    decl2: "Details relate directly to this civic issue.",
    decl3: "I understand consequences of false filing.",
    trackSpoken: (ref, status, dept) => `Grievance ${ref} is currently ${status}, handled by ${dept}.`,
    submittedSpoken: (ref) => `Your complaint has been registered. Your Grievance ID is ${ref}.`,
  },
  hi: {
    greetWord: "नमस्ते",
    greeting:
      "नमस्ते! मैं जनमित्र हूँ। आपकी क्या समस्या है? आप बोलकर या लिखकर बता सकते हैं — या शिकायत आईडी (GRV-2026-...) भेजकर स्थिति जान सकते हैं।",
    placeholder: "शिकायत या आईडी लिखें…",
    sendBtn: "भेजें",
    liveCallBtn: "लाइव कॉल",
    hearGreetingBtn: "AI से बात सुनें",
    listenBtn: "सुनें",
    stopBtn: "रोकें",
    thinkingLabel: "जनमित्र सोच रहा है…",
    speakingLabel: "बोल रहा है…",
    confirmHeading: "दर्ज करने से पहले विवरण जाँचें",
    confirmBtn: "पुष्टि करें और दर्ज करें",
    submittedPrefix: "शिकायत दर्ज हो गई! आपकी आईडी:",
    submittedBadge: "शिकायत दर्ज!",
    trackNotFound: "यह शिकायत आईडी नहीं मिली। कृपया दोबारा जाँचें।",
    draftNote: "मैंने आपकी शिकायत का सारांश तैयार किया है। जाँचकर पुष्टि करें:",
    guestNote: "गेस्ट मोड — रसीद के लिए ईमेल व 10 अंकों का मोबाइल नंबर दर्ज करें।",
    guestEmailPlaceholder: "रसीद के लिए ईमेल (you@gmail.com)",
    guestMobilePlaceholder: "10 अंकों का मोबाइल नंबर",
    locationLabel: "स्थान:",
    deptLabel: "विभाग:",
    slaLabel: "लक्षित SLA:",
    pdfBtn: "PDF रसीद डाउनलोड / शेयर करें",
    decl1: "दी गई जानकारी मेरी जानकारी के अनुसार सही है।",
    decl2: "यह विवरण सीधे इस शिकायत से जुड़ा है।",
    decl3: "मैं गलत शिकायत के परिणाम समझता/समझती हूँ।",
    trackSpoken: (ref, status, dept) => `शिकायत ${ref} की स्थिति ${status} है। यह ${dept} के पास है।`,
    submittedSpoken: (ref) => `आपकी शिकायत दर्ज हो गई है। आपकी शिकायत आईडी है ${ref}।`,
  },
  mr: {
    greetWord: "नमस्कार",
    greeting:
      "नमस्कार! मी जनमित्र आहे. तुमची तक्रार काय आहे? तुम्ही बोलून किंवा लिहून सांगू शकता — किंवा तक्रार आयडी (GRV-2026-...) टाकून स्थिती पाहू शकता.",
    placeholder: "तक्रार किंवा आयडी लिहा…",
    sendBtn: "पाठवा",
    liveCallBtn: "लाइव्ह कॉल",
    hearGreetingBtn: "AI चे स्वागत ऐका",
    listenBtn: "ऐका",
    stopBtn: "थांबवा",
    thinkingLabel: "जनमित्र विचार करत आहे…",
    speakingLabel: "बोलत आहे…",
    confirmHeading: "नोंदण्यापूर्वी तपशील तपासा",
    confirmBtn: "खात्री करा व नोंदवा",
    submittedPrefix: "तक्रार नोंदवली गेली! तुमचा आयडी:",
    submittedBadge: "तक्रार नोंदवली!",
    trackNotFound: "हा तक्रार आयडी सापडला नाही. कृपया पुन्हा तपासा.",
    draftNote: "मी तुमची तक्रार खाली तयार केली आहे. कृपया खात्री करा:",
    guestNote: "गेस्ट मोड — पावतीसाठी ईमेल व 10 अंकी मोबाईल नंबर टाका.",
    guestEmailPlaceholder: "पावतीसाठी ईमेल (you@gmail.com)",
    guestMobilePlaceholder: "10 अंकी मोबाईल नंबर",
    locationLabel: "ठिकाण:",
    deptLabel: "विभाग:",
    slaLabel: "अपेक्षित SLA:",
    pdfBtn: "PDF पावती डाउनलोड / शेअर करा",
    decl1: "माझ्या माहितीनुसार दिलेली माहिती अचूक आहे.",
    decl2: "तपशील थेट या तक्रारीशी संबंधित आहे.",
    decl3: "खोटी तक्रार करण्याचे परिणाम मला माहीत आहेत.",
    trackSpoken: (ref, status, dept) => `तक्रार ${ref} ची स्थिती ${status} आहे. संबंधित विभाग ${dept} आहे.`,
    submittedSpoken: (ref) => `तुमची तक्रार नोंदवली गेली आहे. तुमचा तक्रार आयडी आहे ${ref}.`,
  },
  hinglish: {
    greetWord: "Namaste",
    greeting:
      "Namaste! Main JanMitra hoon. Aapka kya problem hai? Aap bolkar ya likhkar bata sakte ho — ya Grievance ID (GRV-2026-...) bhejkar status dekh sakte ho.",
    placeholder: "Complaint ya Grievance ID likho…",
    sendBtn: "Bhejo",
    liveCallBtn: "Live Call",
    hearGreetingBtn: "AI Greeting Suno",
    listenBtn: "Suno",
    stopBtn: "Roko",
    thinkingLabel: "JanMitra soch raha hai…",
    speakingLabel: "Bol raha hai…",
    confirmHeading: "Submit karne se pehle detail check kar lo",
    confirmBtn: "Confirm & Submit Karo",
    submittedPrefix: "Complaint submit ho gayi! Grievance ID:",
    submittedBadge: "Submitted!",
    trackNotFound: "Yeh Grievance ID nahi mili. Code check karke phir bhejo.",
    draftNote: "Maine aapki complaint structure kar di hai. Check karke confirm karo:",
    guestNote: "Guest mode — receipt ke liye email aur 10-digit mobile daalo.",
    guestEmailPlaceholder: "Receipt ke liye email (you@gmail.com)",
    guestMobilePlaceholder: "10-digit Indian mobile number",
    locationLabel: "Location:",
    deptLabel: "Department:",
    slaLabel: "Target SLA:",
    pdfBtn: "PDF Receipt Download / Share Karo",
    decl1: "Yeh jaankari meri samajh se bilkul sahi hai.",
    decl2: "Sabhi details isi civic problem se judi hain.",
    decl3: "Mujhe pata hai galat complaint file karna galat hai.",
    trackSpoken: (ref, status, dept) => `Grievance ${ref} ka status ${status} hai, aur yeh ${dept} ke paas hai.`,
    submittedSpoken: (ref) => `Aapki complaint register ho gayi hai. Aapka Grievance ID hai ${ref}.`,
  },
};

const AUTO_GREET_WORDS = new Set(Object.values(COPY).map((entry) => entry.greetWord));
const GRV_REF_RE = /\b(GRV-\d{4}-[A-Z0-9]{4,12})\b/i;

const VOICE_RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  android: {
    extension: ".m4a",
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 32000,
  },
  ios: {
    extension: ".m4a",
    outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
    audioQuality: Audio.IOSAudioQuality.MEDIUM,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 32000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: "audio/webm", bitsPerSecond: 32000 },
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
      receipt?: ReceiptPdfData;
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
      receipt?: ReceiptPdfData;
      submittedSnapshot?: InterviewFields;
    };

export function CitizenChatScreen({
  visible,
  user,
  onClose,
  onSubmitted,
}: {
  visible: boolean;
  user: AuthUser | null;
  onClose: () => void;
  onSubmitted?: (publicRef: string) => void;
}) {
  const { colors, themeId, fontsLoaded, locale } = useAppTheme();
  const { showToast } = useToast();
  const sealSource = SEAL_BY_THEME[themeId] ?? SEAL_BY_THEME.peacock;
  const isLoggedIn = Boolean(user);
  const isGuest = !isLoggedIn;

  const [chatLang, setChatLang] = useState<VoiceLang>(locale);
  const c = COPY[chatLang];
  const v = MOBILE_VOICE_COPY[chatLang];

  const [entries, setEntries] = useState<ChatEntry[]>([
    { id: "init", role: "assistant", text: COPY[locale].greeting },
  ]);
  const [input, setInput] = useState(() => COPY[locale].greetWord);
  const [busy, setBusy] = useState(false);
  const [collectedText, setCollectedText] = useState("");
  const [turnCount, setTurnCount] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  // Live Call state (slim chat-native strip + optional slide-up/over Details modal)
  const [callActive, setCallActive] = useState(false);
  const [callPhase, setCallPhase] = useState<CallPhase>("idle");
  const [currentStep, setCurrentStep] = useState<InterviewStepId>("issue");
  const [fields, setFields] = useState<InterviewFields>(createEmptyInterviewFields);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [submittedVoiceRef, setSubmittedVoiceRef] = useState<string | null>(null);

  // Draft form state
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");
  const [decl1, setDecl1] = useState(false);
  const [decl2, setDecl2] = useState(false);
  const [decl3, setDecl3] = useState(false);

  const lastAudioRef = useRef<UploadableFile | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const recRef = useRef<Audio.Recording | null>(null);
  const speechGenRef = useRef(0);
  const afterSpeakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasIntroducedRef = useRef(false);
  const callActiveRef = useRef(false);
  const callPausedRef = useRef(false);
  const callPhaseRef = useRef<CallPhase>("idle");
  const currentStepRef = useRef<InterviewStepId>("issue");
  const fieldsRef = useRef<InterviewFields>(fields);
  const chatLangRef = useRef<VoiceLang>(chatLang);
  const collectedTextRef = useRef("");
  const turnCountRef = useRef(0);
  const isLoggedInRef = useRef(isLoggedIn);
  const handlingTurnRef = useRef(false);
  const entriesCountRef = useRef(1);
  const prevLangRef = useRef<VoiceLang>(locale);
  const interviewIdemKeyRef = useRef(`mvoice-${Date.now()}-${Math.random().toString(16).slice(2)}`);

  useEffect(() => { fieldsRef.current = fields; }, [fields]);
  useEffect(() => { chatLangRef.current = chatLang; }, [chatLang]);
  useEffect(() => { collectedTextRef.current = collectedText; }, [collectedText]);
  useEffect(() => { turnCountRef.current = turnCount; }, [turnCount]);
  useEffect(() => { isLoggedInRef.current = isLoggedIn; }, [isLoggedIn]);
  useEffect(() => { entriesCountRef.current = entries.length; }, [entries.length]);

  const stopSpeaking = useCallback(async () => {
    speechGenRef.current += 1;
    if (afterSpeakTimerRef.current) {
      clearTimeout(afterSpeakTimerRef.current);
      afterSpeakTimerRef.current = null;
    }
    const s = soundRef.current;
    soundRef.current = null;
    if (s) {
      try { await s.stopAsync(); } catch { /* ignore */ }
      try { await s.unloadAsync(); } catch { /* ignore */ }
    }
    setSpeakingMsgId(null);
  }, []);

  const stopRecordingRaw = useCallback(async (): Promise<string | null> => {
    const rec = recRef.current;
    recRef.current = null;
    if (!rec) return null;
    try {
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
      }).catch(() => {});
      return uri;
    } catch {
      return null;
    }
  }, []);

  const setPhaseSafe = useCallback((p: CallPhase) => {
    callPhaseRef.current = p;
    setCallPhase(p);
  }, []);

  const setStepSafe = useCallback((s: InterviewStepId) => {
    currentStepRef.current = s;
    setCurrentStep(s);
  }, []);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  useEffect(() => {
    if (visible) {
      setChatLang(locale);
    } else {
      callActiveRef.current = false;
      callPausedRef.current = false;
      setCallActive(false);
      setDetailsOpen(false);
      void stopSpeaking();
      void stopRecordingRaw();
    }
  }, [visible, locale, stopRecordingRaw, stopSpeaking]);

  useEffect(() => {
    if (prevLangRef.current !== chatLang) {
      prevLangRef.current = chatLang;
      if (!callActiveRef.current) void stopSpeaking();
    }
    const nextCopy = COPY[chatLang];
    setEntries((prev) =>
      prev.map((e) => (e.id === "init" ? { ...e, text: nextCopy.greeting } : e)),
    );
    setInput((prev) => {
      const trimmed = prev.trim();
      if (AUTO_GREET_WORDS.has(trimmed)) return nextCopy.greetWord;
      if (!trimmed && entriesCountRef.current <= 1 && !callActiveRef.current) {
        return nextCopy.greetWord;
      }
      return prev;
    });
  }, [chatLang, stopSpeaking]);

  useEffect(() => {
    return () => {
      callActiveRef.current = false;
      void stopSpeaking();
      void stopRecordingRaw();
    };
  }, [stopRecordingRaw, stopSpeaking]);

  /** Language-native Indian female neural TTS playback (Neerja EN, Aarohi MR, Swara HI & Hinglish). */
  const playNeuralVoice = useCallback(
    async (text: string, msgId: string, onDone?: () => void, inCall = false, force = false) => {
      if (!force && !inCall && !voiceEnabled) {
        onDone?.();
        return;
      }
      const cleaned = sanitizeForSpeech(text);
      if (!cleaned) {
        onDone?.();
        return;
      }
      await stopSpeaking();
      const myGen = speechGenRef.current;
      setSpeakingMsgId(msgId);
      if (inCall && callActiveRef.current) setPhaseSafe("speaking");

      const mp3Uri = await intakeService.synthesizeSpeechToFile(cleaned, chatLangRef.current, 6_000);
      if (speechGenRef.current !== myGen) return;
      if (!mp3Uri) {
        setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
        onDone?.();
        return;
      }

      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
          staysActiveInBackground: false,
        });
        const { sound } = await Audio.Sound.createAsync(
          { uri: mp3Uri },
          { shouldPlay: true, volume: 0.9 },
        );
        if (speechGenRef.current !== myGen) {
          await sound.unloadAsync().catch(() => {});
          return;
        }
        soundRef.current = sound;
        sound.setOnPlaybackStatusUpdate((st) => {
          if (!st.isLoaded) return;
          if (st.didJustFinish) {
            if (speechGenRef.current !== myGen) return;
            soundRef.current = null;
            void sound.unloadAsync().catch(() => {});
            setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
            onDone?.();
          }
        });
      } catch {
        if (speechGenRef.current !== myGen) return;
        setSpeakingMsgId((cur) => (cur === msgId ? null : cur));
        onDone?.();
      }
    },
    [setPhaseSafe, stopSpeaking, voiceEnabled],
  );

  const startListeningRef = useRef<() => Promise<void>>(async () => {});

  const speakAndThenListen = useCallback(
    (text: string, msgId: string, shouldListenAfter = true) => {
      void (async () => {
        await stopRecordingRaw();
        await playNeuralVoice(
          text,
          msgId,
          () => {
            if (shouldListenAfter && callActiveRef.current && !callPausedRef.current) {
              afterSpeakTimerRef.current = setTimeout(() => {
                afterSpeakTimerRef.current = null;
                if (callActiveRef.current && !callPausedRef.current) {
                  void startListeningRef.current();
                }
              }, 500);
            }
          },
          true,
          true,
        );
      })();
    },
    [playNeuralVoice, stopRecordingRaw],
  );

  const startListeningTurn = useCallback(async () => {
    if (!callActiveRef.current || callPausedRef.current || handlingTurnRef.current) return;
    await stopSpeaking();
    await stopRecordingRaw();

    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      showToast("warning", "Allow microphone permission to use Live Voice Call.");
      callPausedRef.current = true;
      setPhaseSafe("paused");
      return;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
      });
      const created = await Audio.Recording.createAsync(VOICE_RECORDING_OPTIONS);
      if (!callActiveRef.current || callPausedRef.current) {
        await created.recording.stopAndUnloadAsync().catch(() => {});
        return;
      }
      recRef.current = created.recording;
      setPhaseSafe("listening");
    } catch {
      showToast("warning", "Could not open microphone — please type your answer below.");
      callPausedRef.current = true;
      setPhaseSafe("paused");
    }
  }, [setPhaseSafe, showToast, stopRecordingRaw, stopSpeaking]);

  useEffect(() => {
    startListeningRef.current = startListeningTurn;
  }, [startListeningTurn]);

  const appendAssistant = useCallback(
    (text: string): string => {
      const id = `a-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
      setEntries((prev) => [...prev, { id, role: "assistant", text }]);
      scrollToEnd();
      return id;
    },
    [scrollToEnd],
  );

  const askStepQuestion = useCallback(
    (step: InterviewStepId, updatedFields: InterviewFields, prefix = "") => {
      const lang = chatLangRef.current;
      const mv = MOBILE_VOICE_COPY[lang];
      setStepSafe(step);
      let body: string;
      if (step === "confirm") {
        body = mv.confirmReadout(updatedFields, isLoggedInRef.current);
      } else if (step === "issue") {
        body = hasIntroducedRef.current ? SHORT_ISSUE_PROMPT[lang] : mv.questions.issue;
        hasIntroducedRef.current = true;
      } else {
        body = mv.questions[step];
      }
      const fullText = prefix ? `${prefix} ${body}` : body;
      if (step === "guest_email" || step === "guest_mobile") {
        // NEVER open the mic for email/mobile — render clean in-chat typing card!
        void stopRecordingRaw();
        callPausedRef.current = true;
        setPhaseSafe("paused");
        const msgId = `vc-${Date.now()}`;
        setEntries((prev) => [
          ...prev.filter((e) => !("kind" in e && e.kind === "voice_contact" && !e.saved)),
          { id: msgId, role: "assistant", kind: "voice_contact", text: fullText },
        ]);
        scrollToEnd();
        speakAndThenListen(fullText, msgId, false);
        return;
      }
      if (step === "confirm") {
        const msgId = `vr-${Date.now()}`;
        setEntries((prev) => [
          ...prev.filter((e) => !("kind" in e && e.kind === "voice_review" && !e.submittedRef)),
          { id: msgId, role: "assistant", kind: "voice_review", text: fullText },
        ]);
        scrollToEnd();
        speakAndThenListen(fullText, msgId, true);
        return;
      }
      const id = appendAssistant(fullText);
      speakAndThenListen(fullText, id, true);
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
        void intakeService.synthesizeSpeechToFile(sanitizeForSpeech(mv.questions[upcoming]), lang);
      }
    },
    [appendAssistant, scrollToEnd, setStepSafe, speakAndThenListen],
  );

  const submitVoiceGrievance = useCallback(
    async (f: InterviewFields) => {
      const lang = chatLangRef.current;
      const mv = MOBILE_VOICE_COPY[lang];
      const loggedIn = isLoggedInRef.current;

      if (!loggedIn) {
        if (!isValidEmail(f.guest_email) || !isValidIndianMobile(f.guest_mobile)) {
          const targetStep = !isValidEmail(f.guest_email) ? "guest_email" : "guest_mobile";
          setStepSafe(targetStep);
          callPausedRef.current = true;
          setPhaseSafe("paused");
          const msg = mv.questions[targetStep];
          const msgId = `vc-${Date.now()}`;
          setEntries((prev) => [
            ...prev.filter((e) => !("kind" in e && e.kind === "voice_contact" && !e.saved)),
            { id: msgId, role: "assistant", kind: "voice_contact", text: msg },
          ]);
          scrollToEnd();
          speakAndThenListen(msg, msgId, false);
          return;
        }
      }

      setPhaseSafe("submitting");
      const ackMsg = mv.submittingSpoken;
      speakAndThenListen(ackMsg, appendAssistant(ackMsg), false);

      try {
        const submitLocale: LocaleCode = lang === "hinglish" ? "hi" : lang;
        const cleanTitle = (f.title || f.issue || "Citizen voice grievance").slice(0, 200);
        const richDesc = buildRichDescription(f, lang);
        const draftRes = await intakeService.createDraft({
          submission_mode: loggedIn ? "REGISTERED_CITIZEN" : "GUEST",
          locale: submitLocale,
          guest_email: loggedIn ? undefined : f.guest_email.trim().toLowerCase(),
          guest_mobile: loggedIn ? undefined : f.guest_mobile.trim(),
          payload: {
            title: cleanTitle,
            description: richDesc,
            category_id: f.category_id || "C001",
            citizen_verbal_confirmation: true,
          },
        });
        const draftId = draftRes.data?.id;
        if (!draftId) throw new Error("Could not initialize complaint draft.");
        const guestToken = loggedIn ? null : draftRes.data?.guest_draft_token;

        if (lastAudioRef.current) {
          await intakeService.uploadEvidence(draftId, lastAudioRef.current, guestToken).catch(() => {});
          lastAudioRef.current = null;
        }

        const receipt = await intakeService.submitGrievanceAtomic({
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
            taluka_code: f.taluka_code || undefined,
            address: f.address || f.taluka_name || "",
            landmark: f.landmark || "",
            guest_email: loggedIn ? undefined : f.guest_email.trim().toLowerCase(),
            guest_mobile: loggedIn ? undefined : f.guest_mobile.trim(),
            accuracy_accepted: true,
            evidence_relevance_accepted: true,
            consequences_accepted: true,
          },
        });

        const pubRef = receipt.public_reference;
        const snap: InterviewFields = { ...f };
        setSubmittedVoiceRef(pubRef);
        setDetailsOpen(false);
        setCollectedText("");
        setTurnCount(0);
        callActiveRef.current = false;
        setCallActive(false);
        setPhaseSafe("done");
        await stopRecordingRaw();

        const doneMsg = mv.submittedSpoken(pubRef);
        const doneId = `vdone-${Date.now()}`;
        setEntries((prev) => {
          const hasOpen = prev.some((e) => "kind" in e && e.kind === "voice_review" && !e.submittedRef);
          const updated = hasOpen
            ? prev.map((e) =>
                "kind" in e && e.kind === "voice_review" && !e.submittedRef
                  ? { ...e, submittedRef: pubRef, receipt, submittedSnapshot: snap }
                  : e,
              )
            : [
                ...prev,
                {
                  id: `vr-${Date.now()}`,
                  role: "assistant" as const,
                  kind: "voice_review" as const,
                  text: mv.submittedBanner,
                  submittedRef: pubRef,
                  receipt,
                  submittedSnapshot: snap,
                },
              ];
          return [...updated, { id: doneId, role: "assistant", text: doneMsg }];
        });
        scrollToEnd();
        speakAndThenListen(doneMsg, doneId, false);
        showToast("success", `Submitted by voice: ${pubRef}`);
        onSubmitted?.(pubRef);
      } catch (err) {
        showToast("error", err instanceof Error ? err.message : mv.submitFailedSpoken);
        callPausedRef.current = true;
        setPhaseSafe("paused");
        speakAndThenListen(mv.submitFailedSpoken, appendAssistant(mv.submitFailedSpoken), false);
      }
    },
    [appendAssistant, onSubmitted, scrollToEnd, setPhaseSafe, setStepSafe, showToast, speakAndThenListen, stopRecordingRaw],
  );

  const processInterviewAnswer = useCallback(
    async (rawAnswer: string) => {
      const text = rawAnswer.trim();
      if (!text || handlingTurnRef.current) return;
      handlingTurnRef.current = true;
      await stopRecordingRaw();
      await stopSpeaking();

      const lang = chatLangRef.current;
      const mv = MOBILE_VOICE_COPY[lang];
      const step = currentStepRef.current;
      const f: InterviewFields = { ...fieldsRef.current };

      setEntries((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
      scrollToEnd();
      setPhaseSafe("processing");

      try {
        // Track Grievance ID live mid-call
        const refMatch = text.match(GRV_REF_RE);
        if (refMatch?.[1]) {
          try {
            const res = await citizenService.fetchPublicStatus(refMatch[1].toUpperCase());
            if (res.data) {
              const statusPretty = res.data.status.replace(/_/g, " ");
              const tid = `t-${Date.now()}`;
              setEntries((prev) => [
                ...prev,
                { id: tid, role: "assistant", kind: "track", text: `${res.data!.public_reference} · ${statusPretty}`, tracking: res.data! },
              ]);
              scrollToEnd();
              speakAndThenListen(COPY[lang].trackSpoken(res.data.public_reference, statusPretty, res.data.department_name), tid, true);
              return;
            }
          } catch {
            speakAndThenListen(COPY[lang].trackNotFound, appendAssistant(COPY[lang].trackNotFound), true);
            return;
          }
        }

        if (detectReset(text)) {
          const fresh = createEmptyInterviewFields();
          interviewIdemKeyRef.current = `mvoice-${Date.now()}-${Math.random().toString(16).slice(2)}`;
          setFields(fresh);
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
          speakAndThenListen(mv.cancelledSpoken, appendAssistant(mv.cancelledSpoken), false);
          return;
        }
        if (detectRepeat(text)) {
          askStepQuestion(step, f);
          return;
        }
        if (detectCheckInGreeting(text)) {
          askStepQuestion(step, f, mv.listeningAck);
          return;
        }
        if (detectSkip(text) && (step === "landmark" || step === "impact")) {
          if (step === "landmark") f.landmark_skipped = true;
          if (step === "impact") f.impact_skipped = true;
          setFields(f);
          fieldsRef.current = f;
          askStepQuestion(findNextMissingStep(f, isLoggedInRef.current), f);
          return;
        }
        if (step === "guest_email") {
          const candidate = text.replace(/\s+/g, "").toLowerCase();
          f.guest_email = candidate.includes("@") ? candidate : parseSpokenEmail(text);
          setFields(f);
          fieldsRef.current = f;
          if (!isValidEmail(f.guest_email)) {
            callPausedRef.current = true;
            setPhaseSafe("paused");
            const msg = mv.invalidEmail(f.guest_email);
            speakAndThenListen(msg, appendAssistant(msg), false);
            return;
          }
          setGuestEmail(f.guest_email);
          const next = findNextMissingStep(f, isLoggedInRef.current);
          if (next !== "guest_mobile") {
            callPausedRef.current = false;
            setEntries((prev) =>
              prev.map((e) => ("kind" in e && e.kind === "voice_contact" ? { ...e, saved: true } : e)),
            );
          }
          askStepQuestion(next, f);
          return;
        }
        if (step === "guest_mobile") {
          const candidate = parseSpokenMobile(text);
          f.guest_mobile = candidate;
          setFields(f);
          fieldsRef.current = f;
          if (!isValidIndianMobile(candidate)) {
            callPausedRef.current = true;
            setPhaseSafe("paused");
            const msg = mv.invalidMobile(candidate);
            speakAndThenListen(msg, appendAssistant(msg), false);
            return;
          }
          setGuestMobile(candidate);
          callPausedRef.current = false;
          setEntries((prev) =>
            prev.map((e) => ("kind" in e && e.kind === "voice_contact" ? { ...e, saved: true } : e)),
          );
          askStepQuestion(findNextMissingStep(f, isLoggedInRef.current), f);
          return;
        }
        if (step === "confirm") {
          if (detectConfirmYes(text)) {
            await submitVoiceGrievance(f);
            return;
          }
          const editTarget = detectEditField(text);
          if (editTarget) {
            if (editTarget === "guest_email") f.guest_email = "";
            if (editTarget === "guest_mobile") f.guest_mobile = "";
            if (editTarget === "landmark") { f.landmark = ""; f.landmark_skipped = false; }
            if (editTarget === "impact") { f.impact = ""; f.impact_skipped = false; }
            if (editTarget === "duration") f.duration = "";
            if (editTarget === "location") { f.address = ""; f.taluka_code = ""; f.taluka_name = ""; }
            if (editTarget === "issue") { f.issue = ""; f.title = ""; }
            setFields(f);
            fieldsRef.current = f;
            askStepQuestion(editTarget, f, mv.editJumpSpoken(mv.stepLabels[editTarget]));
            return;
          }
          if (detectConfirmNo(text)) {
            speakAndThenListen(mv.editPrompt, appendAssistant(mv.editPrompt), true);
            return;
          }
          askStepQuestion("confirm", f);
          return;
        }

        const beforeHadLoc = Boolean(f.address || f.taluka_code);
        const beforeHadLandmark = Boolean(f.landmark);
        const beforeHadDuration = Boolean(f.duration);

        if (step === "issue") f.issue = f.issue ? `${f.issue}. ${text}` : text;
        if (step === "location") f.address = text;
        if (step === "landmark") { f.landmark = text; f.landmark_skipped = false; }
        if (step === "duration") f.duration = text;
        if (step === "impact") { f.impact = text; f.impact_skipped = false; }

        let injectionNote = "";
        try {
          const turn = await intakeService.sendConversationalChatTurn(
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
            10_000,
          );
          if (turn.injection_blocked && turn.reply) injectionNote = turn.reply;
          if (turn.intent === "security_blocked" && step === "issue") {
            speakAndThenListen(turn.reply, appendAssistant(turn.reply), true);
            return;
          }
          setCollectedText(turn.collected_text || collectedTextRef.current);
          setTurnCount(turn.turn_count || turnCountRef.current + 1);
          const ex = turn.collected_fields || {};
          if (ex.issue && !f.issue) f.issue = String(ex.issue);
          if (ex.title) f.title = String(ex.title);
          if (ex.summary) f.summary = String(ex.summary);
          if (ex.category_id) f.category_id = String(ex.category_id);
          if (ex.category_name) f.category_name = String(ex.category_name);
          if (ex.urgency) f.urgency = String(ex.urgency);
          if (ex.taluka_code) f.taluka_code = String(ex.taluka_code);
          if (ex.taluka_name) f.taluka_name = String(ex.taluka_name);
          if (ex.address && !f.address) f.address = String(ex.address);
          if (ex.landmark && !f.landmark) f.landmark = String(ex.landmark);
          if (ex.duration && !f.duration) f.duration = String(ex.duration);
        } catch {
          setCollectedText((prev) => (prev ? `${prev}. ${text}` : text));
        }

        setFields(f);
        fieldsRef.current = f;

        const bonus: string[] = [];
        if (step === "issue") {
          if (!beforeHadLoc && (f.address || f.taluka_name)) bonus.push(mv.stepLabels.location);
          if (!beforeHadLandmark && f.landmark) bonus.push(mv.stepLabels.landmark);
          if (!beforeHadDuration && f.duration) bonus.push(mv.stepLabels.duration);
        }
        const prefix = [injectionNote, bonus.length > 0 ? mv.autoCapturedPrefix(bonus) : ""]
          .filter(Boolean)
          .join(" ");
        askStepQuestion(findNextMissingStep(f, isLoggedInRef.current), f, prefix);
      } finally {
        handlingTurnRef.current = false;
      }
    },
    [appendAssistant, askStepQuestion, scrollToEnd, setPhaseSafe, speakAndThenListen, stopRecordingRaw, stopSpeaking, submitVoiceGrievance],
  );

  const handleDoneSpeaking = async () => {
    const uri = await stopRecordingRaw();
    if (!uri) {
      await startListeningTurn();
      return;
    }
    setPhaseSafe("processing");
    const lang: LocaleCode = chatLangRef.current === "hinglish" ? "hi" : chatLangRef.current;
    try {
      const res = await intakeService.transcribeAudioDetailed(
        { uri, name: `call-${Date.now()}.m4a`, mimeType: "audio/mp4" },
        lang,
      );
      const txt = (res.transcript || "").trim();
      if (!txt || res.script_warning) {
        const msg = MOBILE_VOICE_COPY[chatLangRef.current].heardNothing;
        speakAndThenListen(msg, appendAssistant(msg), true);
        return;
      }
      await processInterviewAnswer(txt);
    } catch {
      const msg = MOBILE_VOICE_COPY[chatLangRef.current].heardNothing;
      speakAndThenListen(msg, appendAssistant(msg), true);
    }
  };

  const handleStartCall = () => {
    void stopSpeaking();
    void stopRecordingRaw();
    hasIntroducedRef.current = false;
    callPausedRef.current = false;
    callActiveRef.current = true;
    setCallActive(true);
    setVoiceEnabled(true);
    setSubmittedVoiceRef(null);
    askStepQuestion(findNextMissingStep(fieldsRef.current, isLoggedInRef.current), fieldsRef.current);
  };

  const handleEndCall = () => {
    callActiveRef.current = false;
    callPausedRef.current = false;
    setCallActive(false);
    setDetailsOpen(false);
    setPhaseSafe("idle");
    void stopSpeaking();
    void stopRecordingRaw();
  };

  const handleRestartCall = () => {
    void stopSpeaking();
    void stopRecordingRaw();
    interviewIdemKeyRef.current = `mvoice-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const fresh = createEmptyInterviewFields();
    setFields(fresh);
    fieldsRef.current = fresh;
    setCollectedText("");
    setTurnCount(0);
    setSubmittedVoiceRef(null);
    setEntries((prev) =>
      prev.filter(
        (e) =>
          !(
            ("kind" in e && e.kind === "voice_review" && !e.submittedRef) ||
            ("kind" in e && e.kind === "voice_contact" && !e.saved)
          ),
      ),
    );
    hasIntroducedRef.current = false;
    callPausedRef.current = false;
    callActiveRef.current = true;
    setCallActive(true);
    setVoiceEnabled(true);
    askStepQuestion("issue", fresh);
  };

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;
    setInput("");

    if (callActiveRef.current && callPhaseRef.current !== "done") {
      await processInterviewAnswer(text);
      return;
    }

    await stopSpeaking();
    setEntries((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
    scrollToEnd();
    setBusy(true);

    try {
      const refMatch = text.match(GRV_REF_RE);
      if (refMatch?.[1]) {
        try {
          const res = await citizenService.fetchPublicStatus(refMatch[1].toUpperCase());
          if (res.data) {
            const stPretty = res.data.status.replace(/_/g, " ");
            const msgId = `t-${Date.now()}`;
            setEntries((prev) => [
              ...prev,
              {
                id: msgId,
                role: "assistant",
                kind: "track",
                text: `${res.data!.public_reference} · ${stPretty}`,
                tracking: res.data!,
              },
            ]);
            scrollToEnd();
            void playNeuralVoice(c.trackSpoken(res.data.public_reference, stPretty, res.data.department_name), msgId);
            return;
          }
        } catch {
          const msgId = appendAssistant(c.trackNotFound);
          void playNeuralVoice(c.trackNotFound, msgId);
          return;
        }
      }

      const historyPayload = entries
        .filter((e) => e.id !== "init")
        .slice(-10)
        .map((e) => ({ role: e.role, text: e.text.slice(0, 800) }));

      const turn = await intakeService.sendConversationalChatTurn({
        message: text,
        language: chatLang,
        history: historyPayload,
        collected_text: collectedText,
        turn_count: turnCount,
      });
      setCollectedText(turn.collected_text || "");
      setTurnCount(turn.turn_count || 0);

      if (turn.ready_to_submit && turn.analysis) {
        setDecl1(false);
        setDecl2(false);
        setDecl3(false);
        const msgId = `d-${Date.now()}`;
        setEntries((prev) => [
          ...prev,
          {
            id: msgId,
            role: "assistant",
            kind: "draft",
            text: turn.reply || c.draftNote,
            rawText: turn.collected_text || text,
            analysis: turn.analysis!,
          },
        ]);
        scrollToEnd();
        void playNeuralVoice(turn.reply || c.draftNote, msgId);
      } else {
        const msgId = appendAssistant(turn.reply);
        void playNeuralVoice(turn.reply, msgId);
      }
    } catch (err) {
      appendAssistant(err instanceof Error ? err.message : "Could not process message right now.");
    } finally {
      setBusy(false);
      scrollToEnd();
    }
  };

  const handleConfirmDraft = async (entryId: string, rawText: string, analysis: AdvisoryAnalysis) => {
    const cleanEmail = guestEmail.trim().toLowerCase();
    const cleanMobile = guestMobile.trim();
    if (isGuest) {
      if (!isValidEmail(cleanEmail)) {
        showToast("warning", "Enter a valid email address for your receipt.");
        return;
      }
      if (!isValidIndianMobile(cleanMobile)) {
        showToast("warning", "Enter a valid 10-digit Indian mobile number.");
        return;
      }
    }
    if (!decl1 || !decl2 || !decl3) {
      showToast("warning", "Please confirm all 3 declarations before submitting.");
      return;
    }

    const submitLocale: LocaleCode = chatLang === "hinglish" ? "hi" : chatLang;
    try {
      const draft = await intakeService.createDraft({
        submission_mode: isGuest ? "GUEST" : "REGISTERED_CITIZEN",
        locale: submitLocale,
        guest_email: isGuest ? cleanEmail : undefined,
        guest_mobile: isGuest ? cleanMobile : undefined,
        payload: {
          title: analysis.suggested_title || rawText.slice(0, 90),
          description: analysis.ai_summary || rawText,
          category_id: analysis.suggested_category_id || "C001",
          taluka_code: analysis.extracted_location?.taluka_code ?? undefined,
          address: analysis.extracted_location?.address ?? "",
          landmark: analysis.extracted_location?.landmark ?? "",
        },
      });
      if (!draft.data?.id) throw new Error("Could not initialize complaint draft.");
      const guestToken = isGuest ? draft.data.guest_draft_token : null;

      if (lastAudioRef.current) {
        await intakeService.uploadEvidence(draft.data.id, lastAudioRef.current, guestToken).catch(() => {});
        lastAudioRef.current = null;
      }

      const receipt = await intakeService.submitGrievanceAtomic({
        idempotencyKey: `mchat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        guestDraftToken: guestToken,
        captchaToken: null,
        payload: {
          draft_id: draft.data.id,
          title: (analysis.suggested_title || rawText.slice(0, 90)).slice(0, 200),
          description: (analysis.ai_summary || rawText).slice(0, 4000),
          language: submitLocale,
          category_id: analysis.suggested_category_id || "C001",
          taluka_code: analysis.extracted_location?.taluka_code ?? undefined,
          address: analysis.extracted_location?.address ?? "",
          landmark: analysis.extracted_location?.landmark ?? "",
          guest_email: isGuest ? cleanEmail : undefined,
          guest_mobile: isGuest ? cleanMobile : undefined,
          accuracy_accepted: true,
          evidence_relevance_accepted: true,
          consequences_accepted: true,
        },
      });
      const ref = receipt.public_reference;
      const doneId = `done-${Date.now()}`;
      setCollectedText("");
      setTurnCount(0);
      setEntries((prev) => [
        ...prev.map((e) =>
          e.id === entryId && "kind" in e && e.kind === "draft" ? { ...e, submittedRef: ref, receipt } : e,
        ),
        { id: doneId, role: "assistant", text: `${c.submittedPrefix} ${ref}` },
      ]);
      scrollToEnd();
      void playNeuralVoice(c.submittedSpoken(ref), doneId);
      showToast("success", `Submitted: ${ref}`);
      onSubmitted?.(ref);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not submit grievance.");
      throw err;
    }
  };

  const patchField = (patch: Partial<InterviewFields>) => {
    setFields((prev) => {
      const next = { ...prev, ...patch };
      fieldsRef.current = next;
      return next;
    });
    if (patch.guest_email !== undefined) setGuestEmail(patch.guest_email);
    if (patch.guest_mobile !== undefined) setGuestMobile(patch.guest_mobile);
  };

  const steps = getActiveSteps(isLoggedIn);
  const dataSteps = steps.filter((s) => s !== "confirm");
  const completedCount = dataSteps.filter((s) => isStepCompleted(s, fields)).length;
  const activeStepIdx = Math.max(0, steps.indexOf(currentStep));
  const isFreshWelcome = entries.length === 1 && !callActive && !busy;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={["top", "bottom"]} style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {/* Slim Single-Row Header w/ Official Civic Seal */}
          <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
            <View style={styles.brandRow}>
              <View style={[styles.sealWrap, { borderColor: colors.primary }]}>
                <Image source={sealSource} style={styles.sealImg} resizeMode="contain" />
              </View>
              <Text style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
                JanMitra AI
              </Text>
              <View
                style={[
                  styles.modePill,
                  { backgroundColor: isLoggedIn ? "#E8F5EE" : colors.bgAlmond },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: isLoggedIn ? "#0F7A53" : colors.primary }]} />
                <Text style={{ fontSize: 10, color: isLoggedIn ? "#0F7A53" : colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                  {isLoggedIn ? "Linked" : "Guest"}
                </Text>
              </View>
            </View>

            <View style={styles.hdrActions}>
              <Pressable
                onPress={() => {
                  if (voiceEnabled) {
                    void stopSpeaking();
                    setVoiceEnabled(false);
                  } else {
                    setVoiceEnabled(true);
                    void playNeuralVoice(c.greeting, "init", undefined, false, true);
                  }
                }}
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: voiceEnabled ? colors.primary : colors.surface,
                    borderColor: voiceEnabled ? colors.primary : colors.borderStrong,
                  },
                ]}
                accessibilityLabel={voiceEnabled ? "Mute AI voice" : "Unmute AI voice"}
              >
                <Feather name={voiceEnabled ? "volume-2" : "volume-x"} size={15} color={voiceEnabled ? "#FFF" : colors.textSecondary} />
              </Pressable>
              <Pressable
                onPress={onClose}
                style={[styles.iconCircle, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}
                accessibilityLabel="Close chat assistant"
              >
                <Feather name="x" size={16} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          {/* Compact Inline Language Bar: EN | हिंदी | मराठी | Hinglish */}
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
                  <Text style={{ fontSize: 11, color: active ? "#FFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Slim Chat-Native Live Call Strip (NEVER covers the chat or clips the composer!) */}
          {(callActive || (callPhase === "done" && submittedVoiceRef)) && (
            <View
              style={[
                styles.callStrip,
                {
                  backgroundColor: callPhase === "done" ? colors.statusSuccessBg : colors.bgGingerCream,
                  borderBottomColor: colors.borderSubtle,
                },
              ]}
            >
              {callPhase === "done" && submittedVoiceRef ? (
                <View style={styles.callRow}>
                  <View style={styles.callLeft}>
                    <View style={[styles.orb, { backgroundColor: colors.statusSuccess }]}>
                      <Feather name="check-circle" size={15} color="#FFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 12, color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                        {v.submittedBanner}
                      </Text>
                      <Text style={[tabularNums, { fontSize: 10, color: colors.textSecondary }]}>
                        {submittedVoiceRef}
                      </Text>
                    </View>
                  </View>
                  <Pressable onPress={handleRestartCall} style={[styles.callPill, { backgroundColor: colors.primary }]}>
                    <Feather name="mic" size={12} color="#FFF" />
                    <Text style={styles.callPillTxt}>{v.newCallBtn}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.callRow}>
                  <View style={styles.callLeft}>
                    <View
                      style={[
                        styles.orb,
                        {
                          backgroundColor:
                            callPhase === "listening"
                              ? "#DC2626"
                              : callPhase === "speaking"
                                ? colors.primary
                                : callPhase === "paused"
                                  ? "#6B7280"
                                  : "#0F7A53",
                        },
                      ]}
                    >
                      {callPhase === "processing" || callPhase === "submitting" ? (
                        <ActivityIndicator size="small" color="#FFF" />
                      ) : callPhase === "speaking" ? (
                        <Feather name="volume-2" size={14} color="#FFF" />
                      ) : (
                        <Feather name="mic" size={14} color="#FFF" />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                        {callPhase === "speaking"
                          ? v.speakingState
                          : callPhase === "listening"
                            ? v.listeningState
                            : callPhase === "processing"
                              ? v.processingState
                              : callPhase === "submitting"
                                ? v.submittingState
                                : (currentStep === "guest_email" || currentStep === "guest_mobile") && callPhase === "paused"
                                  ? v.typeContactState
                                  : v.pausedState}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                        {v.stepProgressLabel(activeStepIdx + 1, steps.length, v.stepLabels[currentStep])}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.callControls}>
                    {callPhase === "listening" ? (
                      <Pressable onPress={() => void handleDoneSpeaking()} style={[styles.callPill, { backgroundColor: "#DC2626" }]}>
                        <Feather name="square" size={10} color="#FFF" />
                        <Text style={styles.callPillTxt}>{v.doneSpeakingBtn}</Text>
                      </Pressable>
                    ) : callPhase === "speaking" ? (
                      <Pressable onPress={() => void startListeningTurn()} style={[styles.callPill, { backgroundColor: "#0F7A53" }]}>
                        <Feather name="mic" size={11} color="#FFF" />
                        <Text style={styles.callPillTxt}>{v.speakAnswerBtn}</Text>
                      </Pressable>
                    ) : callPhase === "paused" ? (
                      <Pressable
                        onPress={() => {
                          callPausedRef.current = false;
                          askStepQuestion(currentStepRef.current, fieldsRef.current);
                        }}
                        style={[styles.callPill, { backgroundColor: "#0F7A53" }]}
                      >
                        <Feather name="play" size={11} color="#FFF" />
                        <Text style={styles.callPillTxt}>{v.resumeBtn}</Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => setDetailsOpen(true)}
                      style={[styles.callPillOutline, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}
                    >
                      <Text style={{ fontSize: 10, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                        {`${v.detailsBtn} ${completedCount}/${dataSteps.length}`}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleEndCall}
                      style={[styles.callPillOutline, { borderColor: colors.statusDanger, backgroundColor: colors.statusDangerBg }]}
                      accessibilityLabel="End live call"
                    >
                      <Feather name="phone-off" size={12} color={colors.statusDanger} />
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Main Scrollable Chat Feed */}
          <ScrollView ref={scrollRef} contentContainerStyle={isFreshWelcome ? styles.welcomeFeed : styles.feed}>
            {isFreshWelcome ? (
              <View style={styles.welcomeWrap}>
                <View style={[styles.heroSealWrap, { borderColor: colors.primary, backgroundColor: colors.surface }]}>
                  <Image source={sealSource} style={styles.heroSealImg} resizeMode="contain" />
                </View>
                <Text style={{ fontSize: 10, letterSpacing: 1.5, color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                  PUBLIC GRIEVANCE ASSISTANT
                </Text>
                <Text style={[styles.welcomeHeading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
                  {user ? `${c.greetWord}, ${user.display_name}` : `${c.greetWord} — JanMitra AI`}
                </Text>
                <Text style={{ textAlign: "center", fontSize: 13.5, lineHeight: 20, color: colors.textSecondary }}>
                  {entries[0]?.text}
                </Text>
                <Pressable
                  onPress={() => {
                    if (speakingMsgId === "init") {
                      void stopSpeaking();
                    } else {
                      void playNeuralVoice(c.greeting, "init", undefined, false, true);
                    }
                  }}
                  style={[styles.greetAudioBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}
                >
                  <Feather name={speakingMsgId === "init" ? "square" : "volume-2"} size={14} color={colors.primary} />
                  <Text style={{ fontSize: 12, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                    {speakingMsgId === "init" ? c.stopBtn : c.hearGreetingBtn}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                {entries.map((entry) => {
                  const isUser = entry.role === "user";
                  return (
                    <View
                      key={entry.id}
                      style={[styles.msgRow, { justifyContent: isUser ? "flex-end" : "flex-start" }]}
                    >
                      {!isUser && (
                        <View style={[styles.msgSeal, { borderColor: colors.primary }]}>
                          <Image source={sealSource} style={styles.sealImg} resizeMode="contain" />
                        </View>
                      )}
                      <View
                        style={[
                          styles.bubble,
                          {
                            backgroundColor: isUser ? colors.primary : colors.surface,
                            borderColor: isUser ? colors.primary : colors.borderSubtle,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 14, lineHeight: 20, color: isUser ? "#FFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }}>
                          {entry.text}
                        </Text>

                        {!isUser && (
                          <View style={styles.audioRow}>
                            <Pressable
                              onPress={() => {
                                if (speakingMsgId === entry.id) {
                                  void stopSpeaking();
                                } else {
                                  void playNeuralVoice(entry.text, entry.id, undefined, false, true);
                                }
                              }}
                              style={[
                                styles.listenChip,
                                {
                                  backgroundColor: speakingMsgId === entry.id ? colors.primary : colors.bgCream,
                                  borderColor: speakingMsgId === entry.id ? colors.primary : colors.borderSubtle,
                                },
                              ]}
                            >
                              <Feather
                                name={speakingMsgId === entry.id ? "square" : "volume-2"}
                                size={11}
                                color={speakingMsgId === entry.id ? "#FFF" : colors.primary}
                              />
                              <Text style={{ fontSize: 10.5, color: speakingMsgId === entry.id ? "#FFF" : colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                {speakingMsgId === entry.id ? c.stopBtn : c.listenBtn}
                              </Text>
                            </Pressable>
                            {speakingMsgId === entry.id && (
                              <Text style={{ fontSize: 10, color: colors.primary }}>{c.speakingLabel}</Text>
                            )}
                          </View>
                        )}

                        {"kind" in entry && entry.kind === "track" && (
                          <View style={[styles.cardInner, { backgroundColor: colors.bgCream, borderColor: colors.borderSubtle }]}>
                            <CopyableIdPill value={entry.tracking.public_reference} />
                            <Text style={[tabularNums, { fontSize: 12, color: colors.textSecondary }]}>
                              {`${c.deptLabel} ${entry.tracking.department_name}`}
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                              {entry.tracking.status.replace(/_/g, " ")}
                            </Text>
                          </View>
                        )}

                        {"kind" in entry && entry.kind === "voice_contact" && (() => {
                          const emailOk = isValidEmail(fields.guest_email);
                          const mobileOk = isValidIndianMobile(fields.guest_mobile);
                          const bothOk = emailOk && mobileOk;
                          return (
                            <View
                              style={[
                                styles.cardInner,
                                {
                                  backgroundColor: colors.bgCream,
                                  borderColor: entry.saved ? colors.statusSuccess : colors.primary,
                                },
                              ]}
                            >
                              {entry.saved ? (
                                <Text style={{ fontSize: 12, color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                  {`${v.contactSavedLabel}: ${fields.guest_email} · ${fields.guest_mobile}`}
                                </Text>
                              ) : (
                                <View style={{ gap: 8 }}>
                                  <Text style={{ fontSize: 11.5, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                    {v.contactCardHeading}
                                  </Text>
                                  <Text style={{ fontSize: 10.5, color: colors.textMuted }}>
                                    {v.contactCardSub}
                                  </Text>
                                  <TextInput
                                    value={fields.guest_email}
                                    onChangeText={(txt) => patchField({ guest_email: txt.trimStart() })}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    keyboardType="email-address"
                                    placeholder={v.fieldLabels.email}
                                    placeholderTextColor={colors.textMuted}
                                    style={[
                                      styles.fieldInput,
                                      {
                                        borderColor:
                                          fields.guest_email && !emailOk
                                            ? colors.statusDanger
                                            : emailOk
                                              ? colors.statusSuccess
                                              : colors.borderStrong,
                                        backgroundColor: colors.surface,
                                        color: colors.textPrimary,
                                      },
                                    ]}
                                  />
                                  <TextInput
                                    value={fields.guest_mobile}
                                    onChangeText={(txt) => {
                                      let d = txt.replace(/\D/g, "");
                                      if (d.startsWith("91") && d.length === 12) d = d.slice(2);
                                      patchField({ guest_mobile: d.slice(0, 10) });
                                    }}
                                    keyboardType="phone-pad"
                                    placeholder={v.fieldLabels.mobile}
                                    placeholderTextColor={colors.textMuted}
                                    style={[
                                      styles.fieldInput,
                                      tabularNums,
                                      {
                                        borderColor:
                                          fields.guest_mobile && !mobileOk
                                            ? colors.statusDanger
                                            : mobileOk
                                              ? colors.statusSuccess
                                              : colors.borderStrong,
                                        backgroundColor: colors.surface,
                                        color: colors.textPrimary,
                                      },
                                    ]}
                                  />
                                  <ActionButton
                                    size="sm"
                                    disabled={!bothOk}
                                    onAction={() => {
                                      const cleanEmail = fieldsRef.current.guest_email.trim().toLowerCase();
                                      const cleanMobile = fieldsRef.current.guest_mobile.trim();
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
                                      setFields(nextF);
                                      setGuestEmail(cleanEmail);
                                      setGuestMobile(cleanMobile);
                                      setEntries((prev) =>
                                        prev.map((item) =>
                                          item.id === entry.id && "kind" in item && item.kind === "voice_contact"
                                            ? { ...item, saved: true }
                                            : item,
                                        ),
                                      );
                                      callPausedRef.current = false;
                                      askStepQuestion("confirm", nextF);
                                    }}
                                  >
                                    {v.contactSaveBtn}
                                  </ActionButton>
                                </View>
                              )}
                            </View>
                          );
                        })()}

                        {"kind" in entry && entry.kind === "voice_review" && (() => {
                          const snap = entry.submittedSnapshot ?? fields;
                          const done = Boolean(entry.submittedRef);
                          return (
                            <View
                              style={[
                                styles.cardInner,
                                {
                                  backgroundColor: colors.bgCream,
                                  borderColor: done ? colors.statusSuccess : colors.primary,
                                },
                              ]}
                            >
                              {done && entry.submittedRef ? (
                                <View style={{ gap: 8 }}>
                                  <Text style={{ fontSize: 12, color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                    {v.submittedBanner}
                                  </Text>
                                  <CopyableIdPill value={entry.submittedRef} />
                                  <Text style={{ fontSize: 11.5, color: colors.textPrimary }}>
                                    {`${v.fieldLabels.issue}: ${snap.issue || "—"}`}
                                  </Text>
                                  <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                                    {`${v.fieldLabels.category}: ${snap.category_name || "General"}`}
                                  </Text>
                                  <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                                    {`${v.fieldLabels.location}: ${[snap.address, snap.taluka_name].filter(Boolean).join(", ") || "—"}`}
                                  </Text>
                                  {entry.receipt && (
                                    <ActionButton
                                      size="sm"
                                      variant="outline"
                                      onAction={async () => {
                                        await pdfExportService.printAndShareReceipt(entry.receipt!);
                                      }}
                                    >
                                      {v.downloadPdfBtn}
                                    </ActionButton>
                                  )}
                                </View>
                              ) : (
                                <View style={{ gap: 8 }}>
                                  <Text style={{ fontSize: 11.5, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                    {v.reviewHeading}
                                  </Text>
                                  <Text style={{ fontSize: 10.5, color: colors.textMuted }}>{v.reviewSub}</Text>
                                  {(fields.category_name || fields.urgency) ? (
                                    <View style={styles.badgeRow}>
                                      {fields.category_name ? (
                                        <Text style={[styles.metaBadge, { backgroundColor: colors.bgAlmond, color: colors.primary }]}>
                                          {`${v.fieldLabels.category}: ${fields.category_name}`}
                                        </Text>
                                      ) : null}
                                      {fields.urgency ? (
                                        <Text style={[styles.metaBadge, { backgroundColor: colors.statusWarningBg, color: colors.statusWarning }]}>
                                          {`${v.fieldLabels.urgency}: ${fields.urgency}`}
                                        </Text>
                                      ) : null}
                                    </View>
                                  ) : null}
                                  <TextInput
                                    value={fields.issue}
                                    onChangeText={(txt) => patchField({ issue: txt })}
                                    placeholder={v.fieldLabels.issue}
                                    style={[styles.fieldInput, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                  />
                                  <TextInput
                                    value={fields.address || fields.taluka_name}
                                    onChangeText={(txt) => patchField({ address: txt })}
                                    placeholder={v.fieldLabels.location}
                                    style={[styles.fieldInput, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                  />
                                  <TextInput
                                    value={fields.landmark_skipped && !fields.landmark ? v.skippedLabel : fields.landmark}
                                    onChangeText={(txt) => patchField({ landmark: txt, landmark_skipped: false })}
                                    placeholder={v.fieldLabels.landmark}
                                    style={[styles.fieldInput, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                  />
                                  <TextInput
                                    value={fields.duration}
                                    onChangeText={(txt) => patchField({ duration: txt })}
                                    placeholder={v.fieldLabels.duration}
                                    style={[styles.fieldInput, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                  />
                                  <TextInput
                                    value={fields.impact_skipped && !fields.impact ? v.skippedLabel : fields.impact}
                                    onChangeText={(txt) => patchField({ impact: txt, impact_skipped: false })}
                                    placeholder={v.fieldLabels.impact}
                                    style={[styles.fieldInput, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                  />
                                  {isGuest && (
                                    <>
                                      <TextInput
                                        value={fields.guest_email}
                                        onChangeText={(txt) => patchField({ guest_email: txt })}
                                        autoCapitalize="none"
                                        keyboardType="email-address"
                                        placeholder={v.fieldLabels.email}
                                        style={[styles.fieldInput, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                      />
                                      <TextInput
                                        value={fields.guest_mobile}
                                        onChangeText={(txt) => patchField({ guest_mobile: txt })}
                                        keyboardType="phone-pad"
                                        placeholder={v.fieldLabels.mobile}
                                        style={[styles.fieldInput, tabularNums, { borderColor: colors.borderSubtle, backgroundColor: colors.surface, color: colors.textPrimary }]}
                                      />
                                    </>
                                  )}
                                  <ActionButton
                                    size="sm"
                                    isLoading={callPhase === "submitting"}
                                    onAction={() => submitVoiceGrievance(fieldsRef.current)}
                                  >
                                    {v.confirmNowBtn}
                                  </ActionButton>
                                </View>
                              )}
                            </View>
                          );
                        })()}

                        {"kind" in entry && entry.kind === "draft" && (
                          <View style={[styles.cardInner, { backgroundColor: colors.bgCream, borderColor: entry.submittedRef ? colors.statusSuccess : colors.primary }]}>
                            {entry.submittedRef ? (
                              <View style={{ gap: 8 }}>
                                <Text style={{ fontSize: 12, color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                  {c.submittedBadge}
                                </Text>
                                <CopyableIdPill value={entry.submittedRef} />
                                {entry.receipt && (
                                  <ActionButton
                                    size="sm"
                                    variant="outline"
                                    onAction={async () => {
                                      await pdfExportService.printAndShareReceipt(entry.receipt!);
                                    }}
                                  >
                                    {c.pdfBtn}
                                  </ActionButton>
                                )}
                              </View>
                            ) : (
                              <>
                                <Text style={{ fontSize: 11, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                  {c.confirmHeading}
                                </Text>
                                <Text style={{ fontSize: 12, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                  {entry.analysis.suggested_category_name ?? "General Issue"}
                                  {entry.analysis.advisory_urgency ? ` · ${entry.analysis.advisory_urgency.level}` : ""}
                                </Text>
                                <Text style={{ fontSize: 12, color: colors.textPrimary }}>
                                  {entry.analysis.ai_summary}
                                </Text>
                                {entry.analysis.extracted_location?.taluka_name ? (
                                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                                    {`${c.locationLabel} ${entry.analysis.extracted_location.taluka_name}`}
                                  </Text>
                                ) : null}
                                {isGuest && (
                                  <View style={{ gap: 6 }}>
                                    <Text style={{ fontSize: 11, color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                                      {c.guestNote}
                                    </Text>
                                    <TextInput
                                      value={guestEmail}
                                      onChangeText={setGuestEmail}
                                      autoCapitalize="none"
                                      keyboardType="email-address"
                                      placeholder={c.guestEmailPlaceholder}
                                      placeholderTextColor={colors.textMuted}
                                      style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                                    />
                                    <TextInput
                                      value={guestMobile}
                                      onChangeText={setGuestMobile}
                                      keyboardType="phone-pad"
                                      placeholder={c.guestMobilePlaceholder}
                                      placeholderTextColor={colors.textMuted}
                                      style={[styles.fieldInput, tabularNums, { backgroundColor: colors.surface, borderColor: colors.borderStrong, color: colors.textPrimary }]}
                                    />
                                  </View>
                                )}
                                {[
                                  { checked: decl1, toggle: () => setDecl1((v0) => !v0), label: c.decl1 },
                                  { checked: decl2, toggle: () => setDecl2((v0) => !v0), label: c.decl2 },
                                  { checked: decl3, toggle: () => setDecl3((v0) => !v0), label: c.decl3 },
                                ].map((item, idx) => (
                                  <Pressable key={idx} onPress={item.toggle} style={styles.checkRow}>
                                    <Feather name={item.checked ? "check-square" : "square"} size={16} color={colors.primary} />
                                    <Text style={{ flex: 1, fontSize: 11, color: colors.textMuted }}>{item.label}</Text>
                                  </Pressable>
                                ))}
                                <ActionButton size="sm" onAction={() => handleConfirmDraft(entry.id, entry.rawText, entry.analysis)}>
                                  {c.confirmBtn}
                                </ActionButton>
                              </>
                            )}
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
                {busy && (
                  <View style={styles.msgRow}>
                    <View style={[styles.msgSeal, { borderColor: colors.primary }]}>
                      <Image source={sealSource} style={styles.sealImg} resizeMode="contain" />
                    </View>
                    <View style={[styles.thinkingPill, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>{c.thinkingLabel}</Text>
                    </View>
                  </View>
                )}
              </>
            )}
          </ScrollView>

          {/* Pinned Floating Bottom Composer Dock */}
          <View style={[styles.composerWrap, { backgroundColor: colors.surface, borderTopColor: colors.borderSubtle }]}>
            <VoiceRecorderNative
              compact
              language={chatLang === "hinglish" ? "hi" : chatLang}
              onAudioRecorded={async (file) => { lastAudioRef.current = file; }}
              onAudioRemoved={() => { lastAudioRef.current = null; }}
              onTranscript={(txt: string) => setInput((prev) => (prev ? `${prev} ${txt}` : txt))}
            />
            <View style={styles.composerRow}>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={c.placeholder}
                placeholderTextColor={colors.textMuted}
                returnKeyType="send"
                onSubmitEditing={() => void handleSend()}
                style={[styles.input, { backgroundColor: colors.bgCream, borderColor: colors.borderStrong, color: colors.textPrimary }]}
              />
              {!callActive && (
                <Pressable
                  onPress={handleStartCall}
                  style={[styles.liveCallBtn, { backgroundColor: "#0F7A53" }]}
                  accessibilityLabel="Start live voice call"
                >
                  <Feather name="phone" size={14} color="#FFF" />
                  <Text style={styles.liveCallBtnTxt}>{c.liveCallBtn}</Text>
                </Pressable>
              )}
              <ActionButton size="sm" isLoading={busy} onAction={() => handleSend()}>
                {c.sendBtn}
              </ActionButton>
            </View>
          </View>
        </KeyboardAvoidingView>

        {/* Optional Slide-Over Call Details Sheet (zero clutter during chat!) */}
        <Modal visible={detailsOpen} transparent animationType="slide" onRequestClose={() => setDetailsOpen(false)}>
          <View style={styles.sheetBackdrop}>
            <Pressable style={{ flex: 1 }} onPress={() => setDetailsOpen(false)} />
            <View style={[styles.sheetCard, { backgroundColor: colors.bgCream, borderTopColor: colors.borderSubtle }]}>
              <View style={styles.sheetHdr}>
                <Text style={{ fontSize: 15, color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }}>
                  {`${v.detailsBtn} (${completedCount}/${dataSteps.length})`}
                </Text>
                <Pressable onPress={() => setDetailsOpen(false)} hitSlop={8}>
                  <Feather name="x" size={20} color={colors.textPrimary} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 18 }}>
                <TextInput value={fields.issue} onChangeText={(t) => patchField({ issue: t })} placeholder={v.fieldLabels.issue} style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                <TextInput value={fields.address || fields.taluka_name} onChangeText={(t) => patchField({ address: t })} placeholder={v.fieldLabels.location} style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                <TextInput value={fields.landmark} onChangeText={(t) => patchField({ landmark: t, landmark_skipped: false })} placeholder={v.fieldLabels.landmark} style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                <TextInput value={fields.duration} onChangeText={(t) => patchField({ duration: t })} placeholder={v.fieldLabels.duration} style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                <TextInput value={fields.impact} onChangeText={(t) => patchField({ impact: t, impact_skipped: false })} placeholder={v.fieldLabels.impact} style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                {isGuest && (
                  <>
                    <TextInput value={fields.guest_email} onChangeText={(t) => patchField({ guest_email: t })} placeholder={v.fieldLabels.email} autoCapitalize="none" keyboardType="email-address" style={[styles.fieldInput, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                    <TextInput value={fields.guest_mobile} onChangeText={(t) => patchField({ guest_mobile: t })} placeholder={v.fieldLabels.mobile} keyboardType="phone-pad" style={[styles.fieldInput, tabularNums, { backgroundColor: colors.surface, borderColor: colors.borderSubtle, color: colors.textPrimary }]} />
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sealWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    backgroundColor: "#FFF",
    padding: 2,
    overflow: "hidden",
  },
  msgSeal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: "#FFF",
    padding: 2,
    overflow: "hidden",
  },
  sealImg: { width: "100%", height: "100%" },
  title: { fontSize: 16 },
  modePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  hdrActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  langBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  langChip: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  callStrip: {
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  callRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  callLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  orb: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  callControls: { flexDirection: "row", alignItems: "center", gap: 5 },
  callPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  callPillTxt: { fontSize: 10.5, color: "#FFF", fontWeight: "700" },
  callPillOutline: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  welcomeFeed: { flexGrow: 1, justifyContent: "center", padding: 20 },
  welcomeWrap: { alignItems: "center", gap: 10 },
  heroSealWrap: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2,
    padding: 6,
    overflow: "hidden",
    marginBottom: 4,
  },
  heroSealImg: { width: "100%", height: "100%" },
  welcomeHeading: { fontSize: 22, textAlign: "center" },
  greetAudioBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  feed: { padding: 12, gap: 10, paddingBottom: 16 },
  msgRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  bubble: {
    maxWidth: "82%",
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 11,
    gap: 7,
  },
  audioRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  listenChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  thinkingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cardInner: {
    marginTop: 2,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  metaBadge: {
    fontSize: 10.5,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    overflow: "hidden",
  },
  fieldInput: {
    minHeight: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12.5,
  },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  composerWrap: { borderTopWidth: 1, padding: 10, gap: 7 },
  composerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  input: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontSize: 13.5,
  },
  liveCallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 40,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
  },
  liveCallBtnTxt: { color: "#FFF", fontSize: 11.5, fontWeight: "800" },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheetCard: {
    maxHeight: "70%",
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 1,
    padding: 16,
    gap: 12,
  },
  sheetHdr: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
