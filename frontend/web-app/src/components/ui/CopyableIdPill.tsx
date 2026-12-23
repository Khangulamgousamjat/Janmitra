"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * Copyable Grievance ID Pill (1500ms "Copied!" feedback):
 * Keeps the ID selectable and tabular-nums formatted.
 */
export function CopyableIdPill({ value }: { value: string }) {
  const { t } = useAppUi();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold"
      style={{
        backgroundColor: "var(--jm-bg-almond)",
        borderColor: "var(--jm-border-strong)",
        color: "var(--jm-text-primary)",
      }}
    >
      <span className="tabular-nums select-all">{value}</span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`${t.copyId}: ${value}`}
        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold transition-colors"
        style={{ color: copied ? "var(--jm-status-ok)" : "var(--jm-primary)" }}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.copied}</span>
          </>
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </span>
  );
}
