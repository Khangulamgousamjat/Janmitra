"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import { ActionButton } from "@/components/ui/ActionButton";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { apiRequest } from "@/lib/apiClient";
import { submitGrievanceAtomic, type ReceiptPayload } from "@/lib/intakeApi";
import {
  clearPendingSubmission,
  loadPendingSubmission,
  savePendingSubmission,
  type PendingOfflineSubmission,
} from "@/lib/offlineQueue";

/**
 * Extension 05 (HackFusion 4.0): Offline Pending Retry Banner.
 * Invisible when online with no pending submission — zero change to normal intake flow.
 * Automatically checks status & retries with the SAME Idempotency-Key when reconnected.
 */
export function OfflinePendingBanner({
  onRecovered,
}: {
  onRecovered: (receipt: ReceiptPayload) => void;
}) {
  const { showToast } = useAppUi();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState<PendingOfflineSubmission | null>(null);

  const retryPending = useCallback(async () => {
    const item = loadPendingSubmission();
    if (!item) {
      setPending(null);
      return;
    }
    try {
      // First check if the server already committed this exact Idempotency-Key before network dropped
      const statusRes = await apiRequest<{
        found: boolean;
        receipt: ReceiptPayload | null;
      }>(`/api/v1/grievances/submissions/status/${encodeURIComponent(item.idempotencyKey)}`);
      if (statusRes.data?.found && statusRes.data.receipt) {
        clearPendingSubmission();
        setPending(null);
        showToast(
          "success",
          `Recovered existing case ${statusRes.data.receipt.public_reference} (zero duplicates).`,
        );
        onRecovered(statusRes.data.receipt);
        return;
      }

      const rec = await submitGrievanceAtomic({
        idempotencyKey: item.idempotencyKey,
        guestDraftToken: item.guestDraftToken,
        payload: item.payload as Parameters<typeof submitGrievanceAtomic>[0]["payload"],
      });
      clearPendingSubmission();
      setPending(null);
      showToast("success", `Retried cleanly! Case ID: ${rec.public_reference}`);
      onRecovered(rec);
    } catch (err) {
      const updated: PendingOfflineSubmission = {
        ...item,
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : "Network still unavailable.",
      };
      savePendingSubmission(updated);
      setPending(updated);
      showToast("warning", "Still offline — report remains saved safely on this device.");
    }
  }, [onRecovered, showToast]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(window.navigator.onLine);
    setPending(loadPendingSubmission());

    const handleOnline = () => {
      setOnline(true);
      if (loadPendingSubmission()) {
        void retryPending();
      }
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [retryPending]);

  if (online && !pending) return null;

  return (
    <div
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
      role="status"
    >
      <div className="flex items-start gap-2">
        {online ? (
          <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden />
        ) : (
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
        )}
        <div>
          <p className="font-bold">
            {online
              ? "Pending submission ready to sync"
              : "Connection lost — your report is saved on this device"}
          </p>
          <p className="mt-0.5">
            {pending
              ? `Saved with Idempotency Key ${pending.idempotencyKey.slice(0, 12)}… (attempts: ${pending.attempts}). Retrying will create strictly ONE grievance and ONE Case ID.`
              : "Keep filling out your report. If you submit offline, it will wait safely and retry when you reconnect."}
          </p>
        </div>
      </div>
      {pending && (
        <div className="flex items-center gap-2">
          <ActionButton size="sm" onAction={retryPending}>
            <RefreshCw className="mr-1 h-3 w-3" aria-hidden />
            Retry Now
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onAction={() => {
              clearPendingSubmission();
              setPending(null);
            }}
          >
            Dismiss
          </ActionButton>
        </div>
      )}
    </div>
  );
}
