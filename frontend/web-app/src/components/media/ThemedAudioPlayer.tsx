"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";

interface ThemedAudioPlayerProps {
  src: string;
  filename: string;
  label?: string;
}

const SPEED_STEPS = [1, 1.25, 1.5, 2] as const;

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const whole = Math.floor(secs);
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export async function downloadAuthenticatedMedia(url: string, filename: string): Promise<void> {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status}).`);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename || "evidence-file";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
  }
}

/**
 * Custom JanMitra-themed Audio Player (zero default browser controls, zero glassmorphism):
 * - Warm white/cream/peacock-teal card
 * - Play/Pause, click-to-seek progress bar, speed cycle (1x–2x), mute, and authenticated Download
 * - Safely handles Chrome WebM `Infinity` duration quirks
 */
export function ThemedAudioPlayer({ src, filename, label }: ThemedAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadError(false);
  }, [src]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
        setPlaying(true);
        setLoadError(false);
      } catch {
        setLoadError(true);
        setPlaying(false);
      }
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    if (!el) return;
    const next = !muted;
    el.muted = next;
    setMuted(next);
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEED_STEPS.length;
    const nextRate = SPEED_STEPS[nextIdx] ?? 1;
    setSpeedIdx(nextIdx);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const handleSeek = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(duration) || duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const nextTime = clamped * duration;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadAuthenticatedMedia(src, filename);
    } catch {
      window.open(src, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  const hasValidDuration = Number.isFinite(duration) && duration > 0;
  const pct = hasValidDuration ? Math.min(100, (currentTime / duration) * 100) : 0;
  const speed = SPEED_STEPS[speedIdx] ?? 1;

  return (
    <div
      className="space-y-2.5 rounded-2xl border p-3.5 sm:p-4"
      style={{
        backgroundColor: "var(--jm-bg-cream)",
        borderColor: "var(--jm-border-strong)",
      }}
    >
      {/* Hidden native audio element — controlled strictly via JanMitra UI */}
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          setDuration(Number.isFinite(d) && d > 0 ? d : 0);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onError={() => {
          setPlaying(false);
          setLoadError(true);
        }}
        aria-label={label ?? `Voice note ${filename}`}
      />

      {/* Top row: Icon + Filename + Speed + Download */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span
            className="truncate text-xs font-bold"
            style={{ color: "var(--jm-text-primary)" }}
            title={filename}
          >
            {label ?? filename}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`Playback speed ${speed}x`}
            className="inline-flex h-8 items-center rounded-full border bg-white px-2.5 text-[11px] font-bold tabular-nums transition-colors hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
          >
            {speed}×
          </button>

          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            aria-label={`Download ${filename}`}
            className="inline-flex h-8 items-center gap-1 rounded-full border bg-white px-3 text-[11px] font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-60"
            style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Main controls row: Play/Pause + Seek bar + Timer + Mute */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={playing ? "Pause voice note" : "Play voice note"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-transform hover:scale-105 active:scale-95"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          {playing ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Audio progress"
            aria-valuemin={0}
            aria-valuemax={hasValidDuration ? Math.round(duration) : 100}
            aria-valuenow={Math.round(currentTime)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width > 0) handleSeek((e.clientX - rect.left) / rect.width);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") handleSeek((currentTime + 5) / (duration || 1));
              if (e.key === "ArrowLeft") handleSeek((currentTime - 5) / (duration || 1));
            }}
            className="relative flex h-3 cursor-pointer items-center rounded-full"
          >
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--jm-bg-almond)" }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-100"
                style={{ width: `${pct}%`, backgroundColor: "var(--jm-primary)" }}
              />
            </div>
            {hasValidDuration && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white shadow-sm"
                style={{ left: `${pct}%`, backgroundColor: "var(--jm-primary)" }}
              />
            )}
          </div>

          <div
            className="flex items-center justify-between text-[11px] font-semibold tabular-nums"
            style={{ color: "var(--jm-text-muted)" }}
          >
            <span>{formatTime(currentTime)}</span>
            <span>{hasValidDuration ? formatTime(duration) : "Audio"}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute audio" : "Mute audio"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-white transition-colors hover:bg-[#f4e9dc]"
          style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
        >
          {muted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {loadError && (
        <p
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
          style={{ color: "var(--jm-status-danger)" }}
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Inline playback unavailable in this browser — use Download to listen.</span>
        </p>
      )}
    </div>
  );
}
