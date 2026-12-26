"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileUp, ShieldAlert, Trash2 } from "lucide-react";
import { EVIDENCE_LIMITS } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { UPLOADER_COPY } from "@/lib/i18nCopy";
import type { UploadedEvidenceItem } from "@/lib/intakeApi";

interface EvidenceUploaderProps {
  items: UploadedEvidenceItem[];
  onUploadFile: (file: File) => Promise<void>;
  onRemoveFile: (fileId: string) => Promise<void>;
  disabled?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Shared Evidence Uploader (CIT-10 / APR-047):
 * - IDENTICAL limits for Guests & Registered Citizens (ZERO login blockage!):
 *   10 images (JPG/PNG), 3 videos (MP4), 3 PDFs.
 * - Shows clear server-side scan badges (CLEAN / PENDING / REJECTED quarantined).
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
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const imageCount = items.filter((i) => i.file_kind === "IMAGE").length;
  const videoCount = items.filter((i) => i.file_kind === "VIDEO").length;
  const pdfCount = items.filter((i) => i.file_kind === "PDF").length;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    setUploadError(null);
    setUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        await onUploadFile(file);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not upload selected file.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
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
