import * as FileSystem from "expo-file-system";
import {
  JANMITRA_API_PATHS,
  normalizeApiError,
  type ApiEnvelope,
  type EvidenceItem,
  type LocaleCode,
} from "@janmitra/shared";
import { mobileEnv } from "@/config/env";
import { apiRequest, MobileApiError } from "@/services/apiClient";
import { NetworkService } from "@/services/networkService";
import type { ReceiptPdfData } from "@/services/pdfExportService";
import { secureTokenService } from "@/services/secureTokenService";

export interface CategoryOption {
  category_id: string;
  category_name: string;
  sla_days: number;
  sensitive: boolean;
}

export interface JurisdictionOption {
  code: string;
  name: string;
  type: string;
  parent_code: string | null;
}

export interface ExtractedLocation {
  taluka_code: string | null;
  taluka_name: string | null;
  address: string | null;
  landmark: string | null;
}

export interface AdvisoryUrgency {
  level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  rationale: string;
  advisory_only: boolean;
}

export interface MissingDetailItem {
  field: string;
  label: string;
  prompt: string;
}

export interface AdvisoryAnalysis {
  ai_status: string;
  detected_language?: LocaleCode;
  disclaimer: string;
  confirmation_required?: boolean;
  suggested_category_id: string | null;
  suggested_category_name: string | null;
  suggested_title?: string | null;
  ai_summary: string;
  extracted_location?: ExtractedLocation;
  advisory_urgency?: AdvisoryUrgency;
  missing_details?: MissingDetailItem[];
  follow_up_questions: string[];
}

export interface UploadableFile {
  uri: string;
  name: string;
  mimeType: string;
}

function buildAuthHeaders(guestDraftToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Client-Type": "MOBILE_BEARER",
  };
  const tok = secureTokenService.getCachedToken();
  if (tok) headers.Authorization = `Bearer ${tok}`;
  if (guestDraftToken) headers["X-Guest-Draft-Token"] = guestDraftToken;
  return headers;
}

export interface ConversationalChatResponse {
  intent: string;
  reply: string;
  language: string;
  collected_text: string;
  turn_count: number;
  ready_to_submit: boolean;
  analysis?: AdvisoryAnalysis | null;
  collected_fields?: Record<string, string | null | undefined>;
  injection_blocked?: boolean;
  provider?: string;
}

const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function bytesToBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = i + 1 < bytes.length ? (bytes[i + 1] ?? 0) : 0;
    const b2 = i + 2 < bytes.length ? (bytes[i + 2] ?? 0) : 0;
    out += BASE64_CHARS[b0 >> 2];
    out += BASE64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? BASE64_CHARS[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < bytes.length ? BASE64_CHARS[b2 & 63] : "=";
  }
  return out;
}

function hashSimple(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

/**
 * Intake, Draft, Voice STT, Neural TTS, Conversational Chat, Evidence (10/3/3) & Atomic Submit Service.
 */
export const intakeService = {
  async fetchCategories(): Promise<CategoryOption[]> {
    const res = await apiRequest<{ items: CategoryOption[] }>(JANMITRA_API_PATHS.publicCategories, {
      skipAuth: true,
      requireNetwork: false,
      timeoutMs: 25_000,
    });
    return res.data?.items ?? [];
  },

  async fetchJurisdictions(): Promise<JurisdictionOption[]> {
    const res = await apiRequest<{ items: JurisdictionOption[] }>(
      JANMITRA_API_PATHS.publicJurisdictions,
      { skipAuth: true, requireNetwork: false, timeoutMs: 25_000 },
    );
    return res.data?.items ?? [];
  },

  async createDraft(payload: {
    submission_mode: "GUEST" | "REGISTERED_CITIZEN";
    locale: LocaleCode;
    guest_email?: string;
    guest_mobile?: string;
    payload: Record<string, unknown>;
  }) {
    NetworkService.requireOnline("start your complaint");
    return apiRequest<{
      id: string;
      guest_draft_token: string | null;
      expires_at: string | null;
    }>(JANMITRA_API_PATHS.drafts, {
      method: "POST",
      body: payload,
    });
  },

  async updateDraft(
    draftId: string,
    payload: Record<string, unknown>,
    guestDraftToken?: string | null,
    locale?: LocaleCode,
  ) {
    NetworkService.requireOnline("save your draft");
    return apiRequest<{ id: string }>(JANMITRA_API_PATHS.draftById(draftId), {
      method: "PATCH",
      body: { locale, payload },
      guestDraftToken,
    });
  },

  async analyseDraft(draftId: string, guestDraftToken?: string | null): Promise<AdvisoryAnalysis> {
    NetworkService.requireOnline("analyse your draft");
    const res = await apiRequest<AdvisoryAnalysis>(JANMITRA_API_PATHS.draftAnalyse(draftId), {
      method: "POST",
      guestDraftToken,
    });
    if (!res.data) {
      throw new Error("Could not generate draft advisory.");
    }
    return res.data;
  },

  async uploadEvidence(
    draftId: string,
    file: UploadableFile,
    guestDraftToken?: string | null,
  ): Promise<EvidenceItem> {
    NetworkService.requireOnline("upload evidence");
    const form = new FormData();
    form.append("file", {
      uri: file.uri,
      name: file.name,
      type: file.mimeType,
    } as unknown as Blob);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);
    try {
      const resp = await fetch(`${mobileEnv.apiBaseUrl}${JANMITRA_API_PATHS.draftUploads(draftId)}`, {
        method: "POST",
        headers: buildAuthHeaders(guestDraftToken),
        body: form,
        signal: controller.signal,
      });
      const parsed = (await resp.json().catch(() => null)) as ApiEnvelope<EvidenceItem> | null;
      if (!resp.ok || !parsed || parsed.status === "error" || !parsed.data) {
        const norm = normalizeApiError(parsed);
        throw new MobileApiError({
          message: norm.message,
          statusCode: resp.status,
          errorCode: norm.code,
          correlationId: norm.correlationId,
          data: parsed?.data ?? null,
        });
      }
      return parsed.data;
    } finally {
      clearTimeout(timer);
    }
  },

  async deleteEvidence(
    draftId: string,
    fileId: string,
    guestDraftToken?: string | null,
  ): Promise<void> {
    NetworkService.requireOnline("remove evidence");
    await apiRequest(`${JANMITRA_API_PATHS.draftUploads(draftId)}/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
      guestDraftToken,
    });
  },

  async transcribeAudioDetailed(
    file: UploadableFile,
    language: LocaleCode,
  ): Promise<{
    transcript: string;
    detected_language?: LocaleCode;
    provider?: string;
    script_warning?: boolean;
  }> {
    NetworkService.requireOnline("transcribe voice note");
    const form = new FormData();
    form.append("audio", {
      uri: file.uri,
      name: file.name,
      type: file.mimeType,
    } as unknown as Blob);
    form.append("language", language);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);
    try {
      const resp = await fetch(`${mobileEnv.apiBaseUrl}${JANMITRA_API_PATHS.intakeTranscribe}`, {
        method: "POST",
        headers: buildAuthHeaders(null),
        body: form,
        signal: controller.signal,
      });
      const parsed = (await resp.json().catch(() => null)) as ApiEnvelope<{
        transcript: string;
        detected_language?: LocaleCode;
        provider?: string;
        script_warning?: boolean;
      }> | null;
      if (!resp.ok || !parsed || parsed.status === "error" || !parsed.data) {
        const norm = normalizeApiError(parsed);
        throw new MobileApiError({
          message: norm.message,
          statusCode: resp.status,
          errorCode: norm.code,
          correlationId: norm.correlationId,
        });
      }
      return parsed.data;
    } finally {
      clearTimeout(timer);
    }
  },

  async transcribeAudio(file: UploadableFile, language: LocaleCode): Promise<string> {
    const res = await this.transcribeAudioDetailed(file, language);
    return res.transcript;
  },

  async structureComplaint(payload: {
    raw_text: string;
    language?: LocaleCode | "hinglish";
    address?: string;
    landmark?: string;
    taluka_code?: string | null;
    has_evidence?: boolean;
  }): Promise<AdvisoryAnalysis> {
    NetworkService.requireOnline("structure your complaint");
    const res = await apiRequest<AdvisoryAnalysis>(JANMITRA_API_PATHS.intakeStructure, {
      method: "POST",
      body: { ...payload, prefer_fast: true },
      timeoutMs: 35_000,
    });
    if (!res.data) {
      throw new Error("Could not structure your complaint right now.");
    }
    return res.data;
  },

  async sendConversationalChatTurn(
    payload: {
      message: string;
      language: LocaleCode | "hinglish";
      history: { role: "assistant" | "user"; text: string }[];
      collected_text: string;
      turn_count: number;
      interview_mode?: boolean;
      current_step?: string;
      is_logged_in?: boolean;
      collected_fields?: Record<string, string | undefined>;
    },
    timeoutMs = 15_000,
  ): Promise<ConversationalChatResponse> {
    NetworkService.requireOnline("talk with JanMitra AI");
    const res = await apiRequest<ConversationalChatResponse>(JANMITRA_API_PATHS.intakeChat, {
      method: "POST",
      body: payload,
      skipAuth: true,
      timeoutMs,
    });
    if (!res.data) {
      throw new Error("Could not get reply from JanMitra AI.");
    }
    return res.data;
  },

  /**
   * Fetch language-native neural MP3 from backend (Prabhat for EN only, Manohar for MR, Madhur for HI/Hinglish)
   * and cache locally so expo-av plays crisp soft audio smoothly offline on replay.
   */
  async synthesizeSpeechToFile(
    text: string,
    language: LocaleCode | "hinglish",
    timeoutMs = 12_000,
  ): Promise<string | null> {
    const clean = text.replace(/\s+/g, " ").trim().slice(0, 1150);
    if (!clean) return null;
    const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!baseDir) return null;
    const fileUri = `${baseDir}jm-tts-${language}-${hashSimple(clean)}-${clean.length}.mp3`;
    try {
      const existing = await FileSystem.getInfoAsync(fileUri);
      if (existing.exists && (existing.size ?? 0) > 200) {
        return fileUri;
      }
    } catch {
      // Ignore cache probe failure
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(`${mobileEnv.apiBaseUrl}${JANMITRA_API_PATHS.intakeTts}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
          "X-Client-Type": "MOBILE_BEARER",
        },
        body: JSON.stringify({ text: clean, language }),
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const buf = await resp.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (bytes.length < 200) return null;
      await FileSystem.writeAsStringAsync(fileUri, bytesToBase64(bytes), {
        encoding: FileSystem.EncodingType.Base64,
      });
      return fileUri;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  },

  async submitGrievanceAtomic(params: {
    idempotencyKey: string;
    guestDraftToken?: string | null;
    captchaToken?: string | null;
    payload: {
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
    };
  }): Promise<ReceiptPdfData & { grievance_id: string; guest_receipt_warning: string | null }> {
    NetworkService.requireOnline("submit your grievance");
    const res = await apiRequest<
      ReceiptPdfData & { grievance_id: string; guest_receipt_warning: string | null }
    >(JANMITRA_API_PATHS.grievances, {
      method: "POST",
      idempotencyKey: params.idempotencyKey,
      guestDraftToken: params.guestDraftToken,
      captchaToken: params.captchaToken,
      body: params.payload,
      timeoutMs: 60_000,
    });
    if (!res.data) {
      throw new Error("Could not read official receipt from server.");
    }
    return res.data;
  },
};
