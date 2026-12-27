"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileUp, ShieldAlert, Trash2 } from "lucide-react";
import { EVIDENCE_LIMITS } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { UPLOADER_COPY } from "@/lib/i18nCopy";
import type { UploadedEvidenceItem } from "@/lib/intakeApi";

interface EvidenceUploaderProps {
  items: UploadedEvidenceItem[];
  onUploadFile: (file: File, onProgress?: (percent: number) => void) => Promise<void>;
  onRemoveFile: (fileId: string) => Promise<void>;
  disabled?: boolean;
}

interface ActiveUploadProgress {
  key: string;
  name: string;
  percent: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Client-side fast photo optimization: shrinks large phone JPEGs/PNGs (>700 KB) to max 1600px
 * JPEG q=0.82 so 5.5 MB photos upload ~10x faster on mobile 4G. PDFs & videos are untouched.
 */
async function compressImageIfNeeded(file: File): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") return file;
  const isImage = file.type === "image/jpeg" || file.type === "image/png";
  if (!isImage || file.size < 700 * 1024) return file;

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode failed"));
        el.src = objectUrl;
      });
      const maxEdge = 1600;
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82),
      );
      if (!blob || blob.size >= file.size) return file;
      const baseName = file.name.replace(/\.[^.]+$/, "");
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

/**
 * Shared Evidence Uploader (CIT-10 / APR-047):
 * - IDENTICAL limits for Guests & Registered Citizens (ZERO login blockage!):
 *   10 images (JPG/PNG), 3 videos (MP4), 3 PDFs.
 * - Client-side image compression + parallel upload + live % progress bars for fast mobile UX.
 * - Clear server-side scan badges (VERIFIED CLEAN / UPLOADED · PENDING SCAN / QUARANTINED).
 */
export function EvidenceUploader({
  items,
  onUploadFile,
  onRemoveFile,
  disabled = false,
}: EvidenceUploaderProps) {
  const { locale } = useAppUi();
  const u = UPLOADER_COPY[locale];
  const inputRef = useRef<HTMLInputElement>(null);
  const [activeUploads, setActiveUploads] = useState<ActiveUploadProgress[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploading = activeUploads.length > 0;
  const imageCount = items.filter((i) => i.file_kind === "IMAGE").length;
  const videoCount = items.filter((i) => i.file_kind === "VIDEO").length;
  const pdfCount = items.filter((i) => i.file_kind === "PDF").length;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    setUploadError(null);

    const files = Array.from(fileList);
    if (inputRef.current) inputRef.current.value = "";

    const batch = files.map((file, idx) => ({
      key: `${Date.now()}-${idx}-${file.name}`,
      file,
    }));

    setActiveUploads((prev) => [
      ...prev,
      ...batch.map((b) => ({ key: b.key, name: b.file.name, percent: 5 })),
    ]);

    const errors: string[] = [];
    await Promise.all(
      batch.map(async ({ key, file }) => {
        try {
          const optimized = await compressImageIfNeeded(file);
          await onUploadFile(optimized, (pct) => {
            setActiveUploads((prev) =>
              prev.map((row) => (row.key === key ? { ...row, percent: pct } : row)),
            );
          });
        } catch (err) {
          errors.push(
            err instanceof Error ? err.message : `Could not upload ${file.name}.`,
          );
        } finally {
          setActiveUploads((prev) => prev.filter((row) => row.key !== key));
        }
      }),
    );

    if (errors.length > 0) {
      setUploadError(errors[0]!);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p lang={locale} className="text-sm font-bold">{u.heading}</p>
        <p lang={locale} className="tabular-nums text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
          {u.images}: {imageCount}/{EVIDENCE_LIMITS.maxImages} · {u.videos}: {videoCount}/
          {EVIDENCE_LIMITS.maxVideos} · {u.pdfs}: {pdfCount}/{EVIDENCE_LIMITS.maxPdfs}
        </p>
      </div>

      <div
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center"
        style={{
          backgroundColor: "var(--jm-bg-cream)",
          borderColor: "var(--jm-border-strong)",
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }}
      >
        <FileUp className="h-7 w-7" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
        <p lang={locale} className="mt-2 text-sm font-semibold">
          {u.dropTitle}
        </p>
        <p lang={locale} className="mt-1 text-xs" style={{ color: "var(--jm-text-muted)" }}>
          {u.dropDesc}
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          aria-label="Upload evidence files"
          accept=".jpg,.jpeg,.png,.jfif,.mp4,.m4v,.mov,.pdf,image/jpeg,image/png,video/mp4,application/pdf"
          disabled={disabled || uploading}
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
        />
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="mt-3 inline-flex min-h-10 items-center rounded-full border px-4 text-xs font-bold transition-colors hover:bg-[#f4e9dc] disabled:opacity-60"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            color: "var(--jm-primary)",
          }}
        >
          {uploading ? u.uploading : u.chooseFiles}
        </button>
      </div>

      {activeUploads.length > 0 && (
        <ul className="space-y-2" aria-label="Active uploads">
          {activeUploads.map((row) => (
            <li
              key={row.key}
              className="space-y-1.5 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{row.name}</span>
                <span className="tabular-nums font-bold" style={{ color: "var(--jm-primary)" }}>
                  {row.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--jm-bg-ginger-cream)" }}>
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{ width: `${row.percent}%`, backgroundColor: "var(--jm-primary)" }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {uploadError && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{
            backgroundColor: "var(--jm-status-danger-bg)",
            borderColor: "var(--jm-status-danger-border)",
            color: "var(--jm-status-danger)",
          }}
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </p>
      )}

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => {
            const isClean = item.scan_status === "CLEAN";
            const isRejected = item.scan_status === "REJECTED";
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
                style={{
                  backgroundColor: isRejected ? "var(--jm-status-danger-bg)" : "var(--jm-surface)",
                  borderColor: isRejected
                    ? "var(--jm-status-danger-border)"
                    : "var(--jm-border-subtle)",
                }}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.original_filename}</p>
                  <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    {item.file_kind} · {formatBytes(item.size_bytes)}
                  </p>
                  {item.quarantine_reason && (
                    <p
                      className="mt-0.5 text-xs font-semibold"
                      style={{ color: isRejected ? "var(--jm-status-danger)" : "var(--jm-status-warn)" }}
                    >
                      {item.quarantine_reason}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: isClean
                        ? "var(--jm-status-ok-bg)"
                        : isRejected
                          ? "var(--jm-status-danger-bg)"
                          : "var(--jm-status-warn-bg)",
                      color: isClean
                        ? "var(--jm-status-ok)"
                        : isRejected
                          ? "var(--jm-status-danger)"
                          : "var(--jm-status-warn)",
                    }}
                  >
                    {isClean ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : isRejected ? (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span lang={locale}>
                      {isClean
                        ? u.badgeClean
                        : isRejected
                          ? u.badgeRejected
                          : u.badgePending}
                    </span>
                  </span>

                  <button
                    type="button"
                    aria-label={`Remove ${item.original_filename}`}
                    onClick={() => void onRemoveFile(item.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border hover:bg-[#f4e9dc]"
                    style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-status-danger)" }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
