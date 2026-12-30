"use client";

import { useState } from "react";
import { FileText, ImageDown, Loader2 } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import {
  downloadReceiptPdf,
  downloadReceiptPng,
  type ReceiptExportData,
} from "@/lib/receiptExport";

interface ReceiptDownloadButtonsProps {
  data: ReceiptExportData;
  size?: "sm" | "md";
}

const LABELS = {
  en: { image: "Download Image", pdf: "Download PDF" },
  hi: { image: "इमेज डाउनलोड करें", pdf: "PDF डाउनलोड करें" },
  mr: { image: "इमेज डाउनलोड करा", pdf: "PDF डाउनलोड करा" },
} as const;

/**
 * Direct mobile-proof Receipt Export buttons (Image PNG + real PDF file).
 * Completely replaces `window.print()` / "Save as PDF" which breaks on mobile browsers.
 */
export function ReceiptDownloadButtons({ data, size = "md" }: ReceiptDownloadButtonsProps) {
  const { locale, showToast } = useAppUi();
  const labels = LABELS[locale];
  const [busy, setBusy] = useState<"png" | "pdf" | null>(null);

  const btnCls =
    size === "sm"
      ? "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors disabled:opacity-60"
      : "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold transition-colors disabled:opacity-60";

  const handlePng = async () => {
    if (busy) return;
    setBusy("png");
    try {
      await downloadReceiptPng(data);
      showToast("success", "Receipt image downloaded.");
    } catch {
      showToast("error", "Could not download receipt image.");
    } finally {
      setBusy(null);
    }
  };

  const handlePdf = async () => {
    if (busy) return;
    setBusy("pdf");
    try {
      await downloadReceiptPdf(data);
      showToast("success", "Receipt PDF downloaded.");
    } catch {
      showToast("error", "Could not download receipt PDF.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handlePng()}
        disabled={busy !== null}
        className={`${btnCls} bg-white hover:bg-[#f4e9dc]`}
        style={{
          borderColor: "var(--jm-primary)",
          color: "var(--jm-primary)",
        }}
      >
        {busy === "png" ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ImageDown className="h-4 w-4" aria-hidden="true" />
        )}
        <span lang={locale}>{labels.image}</span>
      </button>

      <button
        type="button"
        onClick={() => void handlePdf()}
        disabled={busy !== null}
        className={`${btnCls} text-white hover:opacity-95`}
        style={{
          backgroundColor: "var(--jm-primary)",
          borderColor: "var(--jm-primary)",
        }}
      >
        {busy === "pdf" ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <FileText className="h-4 w-4" aria-hidden="true" />
        )}
        <span lang={locale}>{labels.pdf}</span>
      </button>
    </>
  );
}
