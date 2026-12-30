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

/**
 * Intake, Draft, Voice STT, Evidence (10/3/3 Guest=Citizen!) & Atomic Submit Service.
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
