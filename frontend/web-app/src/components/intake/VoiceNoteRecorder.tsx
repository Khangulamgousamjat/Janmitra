"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { transcribeVoiceNote } from "@/lib/intakeApi";

interface VoiceNoteRecorderProps {
  onTranscript: (text: string) => void;
}

/**
 * Accessible Voice Note Recorder (CIT-05):
 * - Pulsing mic ring + tabular-nums elapsed timer during capture
 * - Posts audio to /api/v1/intake/transcribe (Whisper adapter)
 * - Graceful honest fallback when mic denied or server Whisper returns 503
 */
export function VoiceNoteRecorder({ onTranscript }: VoiceNoteRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setRecording(false);
  };

  const startRecording = async () => {
    setNotice(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setNotice("Voice recording is not supported in this browser. Please type your issue above.");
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
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const text = await transcribeVoiceNote(blob);
          if (text) {
            onTranscript(text);
            setNotice("Transcript added above — please review and edit if needed.");
          }
        } catch (err) {
          setNotice(
            err instanceof Error
              ? err.message
              : "Voice transcription is not configured yet. Please type your issue above.",
          );
        } finally {
          setBusy(false);
        }
      };

      setSeconds(0);
      recorder.start();
      setRecording(true);
    } catch {
      setNotice("Microphone permission denied. Please type your complaint manually above.");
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
          className="relative inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-60"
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
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span className="tabular-nums">Stop Recording ({mm}:{ss})</span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{busy ? "Transcribing…" : "Voice Note (optional)"}</span>
            </>
          )}
        </button>
      </div>

      {notice && (
        <p role="status" className="text-xs font-medium" style={{ color: "var(--jm-text-muted)" }}>
          {notice}
        </p>
      )}
    </div>
  );
}
