"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { transcribeVoiceNoteDetailed } from "@/lib/intakeApi";

interface VoiceNoteRecorderProps {
  /** Explicit complaint language (falls back to header UI locale). */
  language?: "en" | "hi" | "mr";
  onTranscript: (text: string) => void;
  onDetectedLanguage?: (lang: "en" | "hi" | "mr") => void;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function normalizeSpaces(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/**
 * Merge speech chunks while eliminating Android Chromium's progressive cumulative duplicates
 * (e.g. "there" + "there is" + "there is no water" -> "there is no water").
 */
export function dedupeAndMergeSpeech(existing: string, incoming: string): string {
  const prev = normalizeSpaces(existing);
  const next = normalizeSpaces(incoming);
  if (!next) return prev;
  if (!prev) return next;

  const prevLower = prev.toLowerCase();
  const nextLower = next.toLowerCase();

  if (prevLower === nextLower || prevLower.endsWith(nextLower)) {
    return prev;
  }
  if (nextLower.startsWith(prevLower)) {
    return next;
  }

  const prevWords = prev.split(" ");
  const nextWords = next.split(" ");
  const maxOverlap = Math.min(prevWords.length, nextWords.length, 16);
  for (let overlap = maxOverlap; overlap >= 1; overlap -= 1) {
    const tail = prevWords.slice(prevWords.length - overlap).join(" ").toLowerCase();
    const head = nextWords.slice(0, overlap).join(" ").toLowerCase();
    if (tail === head) {
      return [...prevWords, ...nextWords.slice(overlap)].join(" ");
    }
  }
  return `${prev} ${next}`;
}

const VOICE_COPY = {
  en: {
    idle: "Voice Note (optional)",
    listening: "Stop Recording",
    busy: "Transcribing…",
    added: "Transcript added above — please review and edit if needed.",
    denied: "Microphone permission denied. Please allow mic access or type below.",
    unsupported: "Voice recording is not supported in this browser. Please type your issue above.",
    fallback: "Voice transcription is unavailable right now. Please type your issue above.",
  },
  hi: {
    idle: "आवाज़ में लिखें (वैकल्पिक)",
    listening: "रिकॉर्डिंग रोकें",
    busy: "टेक्स्ट बना रहे हैं…",
    added: "आवाज़ का टेक्स्ट ऊपर जोड़ा गया — कृपया जांचें।",
    denied: "माइक्रोफ़ोन अनुमति नहीं मिली। कृपया अनुमति दें या नीचे लिखें।",
    unsupported: "यह ब्राउज़र वॉइस रिकॉर्डिंग का समर्थन नहीं करता। कृपया नीचे लिखें।",
    fallback: "वॉइस ट्रांसक्रिप्शन अभी उपलब्ध नहीं है। कृपया नीचे लिखें।",
  },
  mr: {
    idle: "आवाजाने लिहा (ऐच्छिक)",
    listening: "रेकॉर्डिंग थांबवा",
    busy: "मजकूर तयार होत आहे…",
    added: "आवाजातील मजकूर वर जोडला आहे — कृपया तपासा.",
    denied: "मायक्रोफोन परवानगी नाकारली आहे. कृपया परवानगी द्या किंवा खाली लिहा.",
    unsupported: "हा ब्राउझर व्हॉइस रेकॉर्डिंगला सपोर्ट करत नाही. कृपया खाली लिहा.",
    fallback: "आवाज रूपांतरण सध्या उपलब्ध नाही. कृपया खाली लिहा.",
  },
} as const;

const SPEECH_LANG_MAP = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
} as const;

/**
 * Accessible Voice Note Recorder (CIT-05):
 * - Always follows explicit complaint language (`en` / `hi` / `mr`), not just header UI locale!
 * - For Hindi & Marathi: prefers MediaRecorder -> Groq Whisper (returns crisp Devanagari with zero
 *   Android Web Speech duplicate sentences or Latin transliteration).
 * - For English (or fallback): Web Speech API with overlap deduplication.
 */
export function VoiceNoteRecorder({
  language,
  onTranscript,
  onDetectedLanguage,
}: VoiceNoteRecorderProps) {
  const { locale } = useAppUi();
  const activeLang = language ?? locale;
  const copy = VOICE_COPY[activeLang];

  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedRef = useRef<string>("");
  const lastResultIdxRef = useRef<number>(-1);
  const emittedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setRecording(false);
  };

  const startWebSpeech = (): boolean => {
    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) return false;
    try {
      const rec = new SpeechCtor();
      rec.lang = SPEECH_LANG_MAP[activeLang];
      rec.continuous = true;
      rec.interimResults = false;
      capturedRef.current = "";
      lastResultIdxRef.current = -1;
      emittedRef.current = false;

      rec.onresult = (event) => {
        const startIdx = Math.max(event.resultIndex ?? 0, lastResultIdxRef.current + 1);
        for (let i = startIdx; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (res?.isFinal && res[0]?.transcript) {
            capturedRef.current = dedupeAndMergeSpeech(capturedRef.current, res[0].transcript);
            lastResultIdxRef.current = i;
          }
        }
      };
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setNotice(copy.denied);
          setRecording(false);
          recognitionRef.current = null;
        } else {
          recognitionRef.current = null;
          setRecording(false);
          void startMediaRecorder(false);
        }
      };
      rec.onend = () => {
        setRecording(false);
        recognitionRef.current = null;
        const cleaned = normalizeSpaces(capturedRef.current);
        if (cleaned && !emittedRef.current) {
          emittedRef.current = true;
          onTranscript(cleaned);
          setNotice(copy.added);
        }
      };
      recognitionRef.current = rec;
      setSeconds(0);
      setRecording(true);
      rec.start();
      return true;
    } catch {
      return false;
    }
  };

  const startMediaRecorder = async (allowSpeechFallback: boolean) => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      if (allowSpeechFallback && startWebSpeech()) return;
      setNotice(copy.unsupported);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        setBusy(true);
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          const res = await transcribeVoiceNoteDetailed(blob, activeLang);
          if (res.transcript) {
            if (res.detected_language && onDetectedLanguage) {
              onDetectedLanguage(res.detected_language);
            }
            onTranscript(normalizeSpaces(res.transcript));
            setNotice(copy.added);
          } else {
            setNotice(copy.fallback);
          }
        } catch (err) {
          setNotice(err instanceof Error ? err.message : copy.fallback);
        } finally {
          setBusy(false);
        }
      };

      setSeconds(0);
      recorder.start();
      setRecording(true);
    } catch {
      if (allowSpeechFallback && startWebSpeech()) return;
      setNotice(copy.denied);
    }
  };

  const startRecording = async () => {
    setNotice(null);
    capturedRef.current = "";
    lastResultIdxRef.current = -1;
    emittedRef.current = false;

    // For Hindi & Marathi, prefer Groq Whisper (Devanagari output + zero Android repeat bugs).
    if (activeLang === "hi" || activeLang === "mr") {
      await startMediaRecorder(true);
      return;
    }

    if (!startWebSpeech()) {
      await startMediaRecorder(false);
    }
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => (recording ? stopRecording() : void startRecording())}
          className="relative inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-60"
          style={{
            backgroundColor: recording ? "var(--jm-status-danger-bg)" : "var(--jm-surface)",
            borderColor: recording ? "var(--jm-status-danger)" : "var(--jm-border-strong)",
            color: recording ? "var(--jm-status-danger)" : "var(--jm-primary)",
          }}
        >
          {recording && (
            <span
              aria-hidden="true"
              className="jm-animate-ripple pointer-events-none absolute inset-0 rounded-full border-2"
              style={{ borderColor: "var(--jm-status-danger)" }}
            />
          )}
          {recording ? (
            <>
              <Square className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
              <span className="tabular-nums">
                {copy.listening} ({mm}:{ss})
              </span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span lang={activeLang}>{busy ? copy.busy : copy.idle}</span>
            </>
          )}
        </button>
      </div>
      {notice && (
        <p role="status" lang={activeLang} className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          {notice}
        </p>
      )}
    </div>
  );
}
