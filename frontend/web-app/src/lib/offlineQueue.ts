/**
 * Extension 05 (HackFusion 4.0): Offline Pending Submission Queue & Persistent Idempotency Key.
 * Guarantees that disconnecting mid-submission and retrying later (even multiple times)
 * ALWAYS produces strictly ONE grievance and ONE public reference number.
 */

export interface PendingOfflineSubmission {
  idempotencyKey: string;
  guestDraftToken: string | null;
  payload: Record<string, unknown>;
  savedAt: string;
  attempts: number;
  lastError: string | null;
}

const PENDING_KEY = "jm_pending_submission_v1";

export function loadPendingSubmission(): PendingOfflineSubmission | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingOfflineSubmission;
    if (!parsed?.idempotencyKey || !parsed?.payload) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePendingSubmission(item: PendingOfflineSubmission): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(item));
  } catch {
    // Best-effort local persistence
  }
}

export function clearPendingSubmission(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}
