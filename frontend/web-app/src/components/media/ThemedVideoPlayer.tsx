"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Film,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { downloadAuthenticatedMedia } from "@/components/media/ThemedAudioPlayer";

interface ThemedVideoPlayerProps {
  src: string;
  filename: string;
  label?: string;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const whole = Math.floor(secs);
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Custom JanMitra-themed Video Player (zero default browser controls, zero glassmorphism):
 * - Rounded-2xl bordered frame with centered peacock-teal Play overlay
 * - Solid themed bottom control bar: Play/Pause, seek bar, timer, Mute, Fullscreen & Download
 * - Safe inline playback fallback pointing officers directly to Download if codec unsupported
 */
export function ThemedVideoPlayer({ src, filename, label }: ThemedVideoPlayerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadError(false);
  }, [src]);

  useEffect(() => {
    const onFsChange = () => {
      setFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const togglePlay = async () => {
    const el = videoRef.current;
    if (!el || loadError) return;
    if (el.paused) {
      try {
        await el.play();
        setPlaying(true);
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
    const el = videoRef.current;
    if (!el) return;
    const next = !muted;
    el.muted = next;
    setMuted(next);
  };

  const toggleFullscreen = async () => {
    const box = wrapperRef.current;
    if (!box) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (box.requestFullscreen) {
        await box.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted browsers
    }
  };

  const handleSeek = (ratio: number) => {
    const el = videoRef.current;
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

  return (
    <div
      ref={wrapperRef}
      className="overflow-hidden rounded-2xl border"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-border-strong)",
        boxShadow: "var(--jm-shadow-sm)",
      }}
    >
      {/* Top title strip with Download button */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5"
        style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
          >
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span
            className="truncate text-xs font-bold"
            style={{ color: "var(--jm-text-primary)" }}
            title={filename}
          >
            {label ?? filename}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          aria-label={`Download ${filename}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border bg-white px-3 text-[11px] font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-60"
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

      {/* Video canvas — zero native browser controls */}
      <div className="relative flex aspect-video max-h-[420px] w-full items-center justify-center bg-[#152226]">
        {loadError ? (
          <div className="space-y-3 p-6 text-center text-white">
            <AlertTriangle className="mx-auto h-7 w-7 text-amber-300" aria-hidden="true" />
            <p className="text-xs font-semibold">
              This browser cannot play the video inline. Click Download to view it directly.
            </p>
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Video</span>
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={src}
              playsInline
              preload="metadata"
              onClick={() => void togglePlay()}
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                setDuration(Number.isFinite(d) && d > 0 ? d : 0);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onEnded={() => setPlaying(false)}
              onPause={() => setPlaying(false)}
              onPlay={() => setPlaying(true)}
              onError={() => {
                setPlaying(false);
                setLoadError(true);
              }}
              className="h-full w-full cursor-pointer object-contain"
              aria-label={label ?? `Video evidence ${filename}`}
            />
            {!playing && (
              <button
                type="button"
                aria-label="Play video"
                onClick={() => void togglePlay()}
                className="absolute flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                <Play className="ml-1 h-7 w-7 fill-current" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Solid themed bottom control bar */}
      <div
        className="flex items-center gap-2.5 border-t px-3.5 py-2.5"
        style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}
      >
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={loadError}
          aria-label={playing ? "Pause video" : "Play video"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-50"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          {playing ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
          )}
        </button>

        <span
          className="shrink-0 text-[11px] font-bold tabular-nums"
          style={{ color: "var(--jm-text-secondary)" }}
        >
          {formatTime(currentTime)}
        </span>

        <div
          role="slider"
          tabIndex={0}
          aria-label="Video progress"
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
          className="relative flex h-3 min-w-0 flex-1 cursor-pointer items-center"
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

        <span
          className="shrink-0 text-[11px] font-bold tabular-nums"
          style={{ color: "var(--jm-text-muted)" }}
        >
          {hasValidDuration ? formatTime(duration) : "--:--"}
        </span>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute video" : "Mute video"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-white transition-colors hover:bg-[#f4e9dc]"
          style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
        >
          {muted ? (
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-white transition-colors hover:bg-[#f4e9dc]"
          style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
        >
          {fullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
