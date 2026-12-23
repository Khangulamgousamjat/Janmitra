"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useAppUi, type ToastTone } from "@/components/providers/AppUiProvider";

const TONE_STYLE: Record<ToastTone, { bg: string; border: string; fg: string; Icon: typeof Info }> = {
  success: {
    bg: "var(--jm-status-ok-bg)",
    border: "var(--jm-status-ok-border)",
    fg: "var(--jm-status-ok)",
    Icon: CheckCircle2,
  },
  info: {
    bg: "var(--jm-status-info-bg)",
    border: "var(--jm-status-info-border)",
    fg: "var(--jm-status-info)",
    Icon: Info,
  },
  warning: {
    bg: "var(--jm-status-warn-bg)",
    border: "var(--jm-status-warn-border)",
    fg: "var(--jm-status-warn)",
    Icon: AlertTriangle,
  },
  error: {
    bg: "var(--jm-status-danger-bg)",
    border: "var(--jm-status-danger-border)",
    fg: "var(--jm-status-danger)",
    Icon: AlertCircle,
  },
};

export function ToastHost() {
  const { toasts, dismissToast } = useAppUi();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      style={{ zIndex: "var(--jm-z-toast)" }}
    >
      {toasts.map((toast) => {
        const cfg = TONE_STYLE[toast.tone];
        const Icon = cfg.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className="flex items-start gap-2.5 rounded-xl border p-3.5 text-sm font-medium"
            style={{
              backgroundColor: cfg.bg,
              borderColor: cfg.border,
              color: cfg.fg,
              boxShadow: "var(--jm-shadow-md)",
            }}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
