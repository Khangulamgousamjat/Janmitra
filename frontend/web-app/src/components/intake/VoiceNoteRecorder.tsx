"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Volume2 } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { transcribeVoiceNoteDetailed } from "@/lib/intakeApi";

interface VoiceNoteRecorderProps {
  /** Explicit complaint language (falls back to header UI locale). */
  language?: "en" | "hi" | "mr";
  onTranscript: (text: string) => void;
  onDetectedLanguage?: (lang: "en" | "hi" | "mr") => void;
  /** Called with the actual recorded audio file so it can be attached & sent to officers. */
  onAudioRecorded?: (blob: Blob, filename: string) => void | Promise<void>;
  /** Compact inline mode for chat composers. */
  compact?: boolean;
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

function pickAudioExtension(mimeType: string): string {
  const m = mimeType.toLowerCase();
  if (m.includes("ogg")) return "ogg";
  if (m.includes("mp4") || m.includes("m4a")) return "m4a";
  if (m.includes("wav")) return "wav";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  return "webm";
}

function pickPreferredMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}

const VOICE_COPY = {
  en: {
    idle: "Voice Note (optional)",
    idleShort: "Voice",
    listening: "Stop Recording",
    busy: "Transcribing…",
    added: "Transcript added and voice note ready for the officer.",
    attachedOnly: "Voice note saved for the officer — transcription unavailable, please type a summary.",
    denied: "Microphone permission denied. Please allow mic access or type below.",
    unsupported: "Voice recording is not supported in this browser. Please type your issue above.",
    fallback: "Voice transcription is unavailable right now. Please type your issue above.",
    previewLabel: "Recorded Voice Note",
    remove: "Remove",
  },
  hi: {
    idle: "आवाज़ में लिखें (वैकल्पिक)",
    idleShort: "आवाज़",
    listening: "रिकॉर्डिंग रोकें",
    busy: "टेक्स्ट बना रहे हैं…",
    added: "आवाज़ का टेक्स्ट जोड़ा गया और वॉइस नोट अधिकारी के लिए सुरक्षित है।",
    attachedOnly: "वॉइस नोट सुरक्षित है — ट्रांसक्रिप्शन उपलब्ध नहीं, कृपया संक्षिप्त विवरण लिखें।",
    denied: "माइक्रोफ़ोन अनुमति नहीं मिली। कृपया अनुमति दें या नीचे लिखें।",
    unsupported: "यह ब्राउज़र वॉइस रिकॉर्डिंग का समर्थन नहीं करता। कृपया नीचे लिखें।",
    fallback: "वॉइस ट्रांसक्रिप्शन अभी उपलब्ध नहीं है। कृपया नीचे लिखें।",
    previewLabel: "रिकॉर्ड किया गया वॉइस नोट",
    remove: "हटाएँ",
  },
  mr: {
    idle: "आवाजाने लिहा (ऐच्छिक)",
    idleShort: "आवाज",
    listening: "रेकॉर्डिंग थांबवा",
    busy: "मजकूर तयार होत आहे…",
    added: "आवाजातील मजकूर जोडला व व्हॉइस नोट अधिकाऱ्यांसाठी जोडली आहे.",
    attachedOnly: "व्हॉइस नोट जतन केली — मजकूर रूपांतरण उपलब्ध नाही, कृपया थोडक्यात लिहा.",
    denied: "मायक्रोफोन परवानगी नाकारली आहे. कृपया परवानगी द्या किंवा खाली लिहा.",
    unsupported: "हा ब्राउझर व्हॉइस रेकॉर्डिंगला सपोर्ट करत नाही. कृपया खाली लिहा.",
    fallback: "आवाज रूपांतरण सध्या उपलब्ध नाही. कृपया खाली लिहा.",
    previewLabel: "रेकॉर्ड केलेली व्हॉइस नोट",
    remove: "काढा",
  },
} as const;

const SPEECH_LANG_MAP = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
} as const;

/**
 * Echo-Free Voice Note Recorder (CIT-05):
 * - Requests acoustic echoCancellation + noiseSuppression + autoGainControl + mono channel.
 * - Prefers MediaRecorder -> Whisper for EN/HI/MR (eliminates Android Web Speech progressive
 *   echoing/duplicate phrases and preserves the ACTUAL audio file for officer playback!).
 * - Keeps deduped Web Speech strictly as fallback when MediaRecorder is unsupported.
 * - Shows a muted local <audio controls> preview (never auto-plays to avoid feedback loops).
 */
export function VoiceNoteRecorder({
  language,
  onTranscript,
  onDetectedLanguage,
  onAudioRecorded,
  compact = false,
}: VoiceNoteRecorderProps) {
  const { locale } = useAppUi();
  const activeLang = language ?? locale;
  const copy = VOICE_COPY[activeLang];

  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedRef = useRef<string>("");
  const lastResultIdxRef = useRef<number>(-1);
  const emittedRef = useRef<boolean>(false);
  const isStartingRef = useRef<boolean>(false);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore unmount race
        }
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount race
        }
      }
      stopStream();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewName(null);
    setNotice(null);
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop race
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop race
      }
    }
    stopStream();
    setRecording(false);
  };

  const startWebSpeechFallback = (): boolean => {
    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) return false;
    try {
      const rec = new SpeechCtor();
      rec.lang = SPEECH_LANG_MAP[activeLang];
      rec.continuous = false;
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
        recognitionRef.current = null;
        setRecording(false);
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setNotice(copy.denied);
        } else {
          setNotice(copy.fallback);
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

  const startMediaRecorder = async (): Promise<boolean> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      return false;
    }
    try {
      // Enable full browser echo cancellation, noise suppression & mono capture
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferredMime = pickPreferredMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stopStream();
        const mime = recorder.mimeType || preferredMime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        if (blob.size === 0) {
          setNotice(copy.fallback);
          return;
        }

        const ext = pickAudioExtension(mime);
        const filename = `voice-note-${Date.now()}.${ext}`;
        const url = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setPreviewName(filename);

        setBusy(true);
        try {
          // Send raw audio file upward to attach to grievance for officer playback
          if (onAudioRecorded) {
            await Promise.resolve(onAudioRecorded(blob, filename)).catch(() => {});
          }
          const res = await transcribeVoiceNoteDetailed(blob, activeLang);
          const cleaned = normalizeSpaces(res.transcript || "");
          if (cleaned) {
            if (res.detected_language && onDetectedLanguage) {
              onDetectedLanguage(res.detected_language);
            }
            onTranscript(cleaned);
            setNotice(copy.added);
          } else {
            setNotice(onAudioRecorded ? copy.attachedOnly : copy.fallback);
          }
        } catch (err) {
          if (onAudioRecorded) {
            setNotice(copy.attachedOnly);
          } else {
            setNotice(err instanceof Error ? err.message : copy.fallback);
          }
        } finally {
          setBusy(false);
        }
      };

      setSeconds(0);
      recorder.start();
      setRecording(true);
      return true;
    } catch (err) {
      stopStream();
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setNotice(copy.denied);
        return true; // Do not trigger fallback after explicit permission denial
      }
      return false;
    }
  };

  const startRecording = async () => {
    if (isStartingRef.current || busy || recording) return;
    isStartingRef.current = true;
    setNotice(null);
    capturedRef.current = "";
    lastResultIdxRef.current = -1;
    emittedRef.current = false;

    try {
      // Always prefer echo-free MediaRecorder -> Whisper + real audio attachment
      const started = await startMediaRecorder();
      if (!started) {
        const fellBack = startWebSpeechFallback();
        if (!fellBack) {
          setNotice(copy.unsupported);
        }
      }
    } finally {
      isStartingRef.current = false;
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
          aria-label={recording ? copy.listening : copy.idle}
          className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-60 ${
            compact ? "min-h-11 px-3 text-xs" : "min-h-9 px-3.5 text-xs"
          }`}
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
                {compact ? `${mm}:${ss}` : `${copy.listening} (${mm}:${ss})`}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span lang={activeLang} className={compact ? "hidden sm:inline" : ""}>
                {busy ? copy.busy : compact ? copy.idleShort : copy.idle}
              </span>
            </>
          )}
        </button>
      </div>

      {!compact && previewUrl && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <span className="inline-flex items-center gap-1 font-bold" style={{ color: "var(--jm-primary)" }}>
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span lang={activeLang}>{copy.previewLabel}</span>
          </span>
          <audio
            controls
            preload="metadata"
            src={previewUrl}
            className="h-8 max-w-full flex-1"
            aria-label={previewName ?? copy.previewLabel}
          />
          <button
            type="button"
            onClick={clearPreview}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-muted)" }}
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>{copy.remove}</span>
          </button>
        </div>
      )}

      {!compact && notice && (
        <p role="status" lang={activeLang} className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          {notice}
        </p>
      )}
    </div>
  );
}
