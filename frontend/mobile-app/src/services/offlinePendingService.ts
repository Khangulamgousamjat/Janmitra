import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LocaleCode } from "@janmitra/shared";

const PENDING_SUBMISSION_KEY = "jm_pending_submission_mobile_v1";

export interface PendingSubmissionPayload {
  draft_id: string;
  title: string;
  description: string;
  language: LocaleCode;
  category_id: string;
  state_code?: string;
  district_code?: string;
  taluka_code?: string;
  address?: string;
  landmark?: string;
  guest_email?: string;
  guest_mobile?: string;
  accuracy_accepted: boolean;
  evidence_relevance_accepted: boolean;
  consequences_accepted: boolean;
  dynamic_answers?: Record<string, unknown>;
}

export interface PendingSubmissionRecord {
  idempotencyKey: string;
  guestDraftToken: string | null;
  payload: PendingSubmissionPayload;
  savedAt: string;
  attempts: number;
  lastError?: string | null;
}

/**
 * Extension 05 (HackFusion 4.0): Persistent offline pending submission queue.
 * Keeps the exact Idempotency-Key and draft payload across disconnects/restarts
 * so retrying on reconnect produces ONLY ONE grievance and ONE reference number.
 * Strictly stores NO auth tokens, NO OTPs, and NO passwords.
 */
export const offlinePendingService = {
  async load(): Promise<PendingSubmissionRecord | null> {
    try {
      const raw = await AsyncStorage.getItem(PENDING_SUBMISSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PendingSubmissionRecord;
      if (!parsed || typeof parsed.idempotencyKey !== "string" || !parsed.payload) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  async save(record: {
    idempotencyKey: string;
    guestDraftToken: string | null;
    payload: PendingSubmissionPayload;
    lastError?: string | null;
  }): Promise<PendingSubmissionRecord> {
    const existing = await this.load();
    const attempts =
      existing && existing.idempotencyKey === record.idempotencyKey
        ? existing.attempts + 1
        : 1;
    const safeRecord: PendingSubmissionRecord = {
      idempotencyKey: record.idempotencyKey,
      guestDraftToken: record.guestDraftToken ?? null,
      payload: {
        draft_id: record.payload.draft_id,
        title: String(record.payload.title || "").slice(0, 200),
        description: String(record.payload.description || "").slice(0, 2000),
        language: record.payload.language,
        category_id: record.payload.category_id,
        state_code: record.payload.state_code,
        district_code: record.payload.district_code,
        taluka_code: record.payload.taluka_code,
        address: record.payload.address ? String(record.payload.address).slice(0, 250) : undefined,
        landmark: record.payload.landmark ? String(record.payload.landmark).slice(0, 200) : undefined,
        guest_email: record.payload.guest_email,
        guest_mobile: record.payload.guest_mobile,
        accuracy_accepted: Boolean(record.payload.accuracy_accepted),
        evidence_relevance_accepted: Boolean(record.payload.evidence_relevance_accepted),
        consequences_accepted: Boolean(record.payload.consequences_accepted),
        dynamic_answers: record.payload.dynamic_answers,
      },
      savedAt: existing?.idempotencyKey === record.idempotencyKey
        ? existing.savedAt
        : new Date().toISOString(),
      attempts,
      lastError: record.lastError ?? null,
    };
    await AsyncStorage.setItem(PENDING_SUBMISSION_KEY, JSON.stringify(safeRecord));
    return safeRecord;
  },

  async clear(): Promise<void> {
    try {
      await AsyncStorage.removeItem(PENDING_SUBMISSION_KEY);
    } catch {
      // Ignore storage cleanup failures silently
    }
  },
};
