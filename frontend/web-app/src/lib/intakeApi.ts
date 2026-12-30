import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { ApiClientError, apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getCsrfToken, setCsrfToken } from "@/lib/csrfStore";
import { webEnv } from "@/lib/env";

function activeCsrfToken(): string | undefined {
  return getCsrfToken() ?? readCsrfCookie();
}

async function refreshCsrfToken(): Promise<string | undefined> {
  try {
    const meResp = await fetch(`${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.authMe}`, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const meJson = (await meResp.json().catch(() => null)) as {
      data?: { csrf_token?: string };
    } | null;
    const refreshed = meJson?.data?.csrf_token;
    if (meResp.ok && refreshed) {
      setCsrfToken(refreshed);
      return refreshed;
    }
  } catch {
    // Best-effort CSRF refresh.
  }
  return undefined;
}

export interface JurisdictionOption {
  code: string;
  name: string;
  type: string;
  parent_code: string | null;
}

export interface CategoryOption {
  category_id: string;
  category_name: string;
  subcategory_name: string | null;
  department_id: string;
  sla_days: number;
  sensitive: boolean;
  identity_hiding: boolean;
  default_priority: string;
  auto_resolution_allowed: boolean;
}

export interface UploadedEvidenceItem {
  id: string;
  original_filename: string;
  file_kind: "IMAGE" | "VIDEO" | "PDF";
  mime_detected: string;
  size_bytes: number;
  sha256: string;
  scan_status: "PENDING" | "CLEAN" | "REJECTED" | "ERROR";
  quarantine_reason: string | null;
}

export interface DraftPayload {
  id: string;
  submission_mode: "GUEST" | "REGISTERED_CITIZEN";
  locale: "en" | "hi" | "mr";
  payload: Record<string, unknown>;
  guest_draft_token?: string | null;
  expires_at?: string | null;
  uploads?: UploadedEvidenceItem[];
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
  detected_language?: "en" | "hi" | "mr" | "hinglish";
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

export interface ReceiptPayload {
  grievance_id: string;
  public_reference: string;
  submission_mode: string;
  status: string;
  title: string;
  category_id: string;
  category_name: string;
  department_name: string;
  sla_days: number;
  submitted_at: string;
  resolution_due_at: string;
  sensitive: boolean;
  evidence_counts: { IMAGE: number; VIDEO: number; PDF: number };
  guest_receipt_warning: string | null;
}

export interface CitizenDraftListItem {
  id: string;
  submission_mode: string;
  locale: string;
  payload: Record<string, unknown>;
  updated_at: string;
}

async function safeFetch(url: string, init: RequestInit, timeoutMs = 45_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    throw new ApiClientError({
      message: isAbort
        ? "The server is waking up or took too long. Your draft is safe — please retry."
        : "Unable to reach the server. Please check your internet connection and retry.",
      statusCode: 0,
      errorCode: isAbort ? "TIMEOUT" : "UNAVAILABLE_DEPENDENCY",
      correlationId: null,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicJurisdictions(): Promise<JurisdictionOption[]> {
  const res = await apiRequest<{ items: JurisdictionOption[]; total: number }>(
    JANMITRA_API_PATHS.publicJurisdictions,
    { timeoutMs: 35_000 },
  );
  return res.data?.items ?? [];
}

export async function fetchPublicCategories(): Promise<CategoryOption[]> {
  const res = await apiRequest<{ items: CategoryOption[]; total: number }>(
    JANMITRA_API_PATHS.publicCategories,
    { timeoutMs: 35_000 },
  );
  return res.data?.items ?? [];
}

export async function createDraft(params: {
  submission_mode: "GUEST" | "REGISTERED_CITIZEN";
  locale: "en" | "hi" | "mr";
  guest_email?: string;
  guest_mobile?: string;
  payload?: Record<string, unknown>;
}) {
  return apiRequest<DraftPayload>(JANMITRA_API_PATHS.drafts, {
    method: "POST",
    body: params,
    csrfToken: activeCsrfToken(),
  });
}

export async function listCitizenDrafts() {
  return apiRequest<{ items: CitizenDraftListItem[]; total: number }>(JANMITRA_API_PATHS.drafts);
}

export async function getDraftById(draftId: string, guestDraftToken?: string | null) {
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.drafts}/${encodeURIComponent(draftId)}`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(guestDraftToken ? { "X-Guest-Draft-Token": guestDraftToken } : {}),
      },
    },
  );
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message: parsed?.message ?? "Could not load draft.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "NOT_FOUND",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  return parsed.data as DraftPayload;
}

export async function transcribeVoiceNoteDetailed(
  audioBlob: Blob,
  language?: "en" | "hi" | "mr",
): Promise<{ transcript: string; detected_language?: "en" | "hi" | "mr"; provider?: string }> {
  const formData = new FormData();
  formData.append("audio", audioBlob, "voice-note.webm");
  if (language) formData.append("language", language);
  const response = await safeFetch(`${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.intakeTranscribe}`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
    },
    body: formData,
  });
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message:
        parsed?.message ??
        "Voice transcription service is not configured yet. Please type your complaint above.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "UNAVAILABLE_DEPENDENCY",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  const d = (parsed.data ?? {}) as {
    transcript?: string;
    detected_language?: "en" | "hi" | "mr";
    provider?: string;
  };
  return {
    transcript: String(d.transcript ?? ""),
    detected_language: d.detected_language,
    provider: d.provider,
  };
}

export async function transcribeVoiceNote(
  audioBlob: Blob,
  language?: "en" | "hi" | "mr",
): Promise<string> {
  const res = await transcribeVoiceNoteDetailed(audioBlob, language);
  return res.transcript;
}

export async function structureComplaintText(params: {
  raw_text: string;
  language?: "en" | "hi" | "mr" | "hinglish";
  address?: string;
  landmark?: string;
  taluka_code?: string | null;
  has_gps?: boolean;
  has_evidence?: boolean;
}): Promise<AdvisoryAnalysis> {
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.intakeStructure}`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
      },
      body: JSON.stringify(params),
    },
    30_000,
  );
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message: parsed?.message ?? "Could not structure your complaint right now.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "UNAVAILABLE_DEPENDENCY",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  return parsed.data as AdvisoryAnalysis;
}

export interface ChatTurnResult {
  intent:
    | "greeting"
    | "small_talk"
    | "help"
    | "need_details"
    | "ready_to_submit"
    | "security_blocked"
    | "interview_update";
  reply: string;
  language: "en" | "hi" | "mr" | "hinglish";
  collected_text: string;
  turn_count: number;
  ready_to_submit: boolean;
  analysis: AdvisoryAnalysis | null;
  collected_fields?: Record<string, string | null | undefined>;
  injection_blocked?: boolean;
  provider?: string;
}

export async function sendConversationalChatTurn(
  params: {
    message: string;
    language: "en" | "hi" | "mr" | "hinglish";
    history: { role: "user" | "assistant"; text: string }[];
    collected_text: string;
    turn_count: number;
    interview_mode?: boolean;
    current_step?: string | null;
    is_logged_in?: boolean;
    collected_fields?: Record<string, string | null | undefined>;
  },
  timeoutMs = 12_000,
): Promise<ChatTurnResult> {
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.intakeChat}`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
      },
      body: JSON.stringify(params),
    },
    timeoutMs,
  );
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message: parsed?.message ?? "Could not process your message right now.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "UNAVAILABLE_DEPENDENCY",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  return parsed.data as ChatTurnResult;
}

export async function updateDraft(
  draftId: string,
  payload: Record<string, unknown>,
  guestDraftToken?: string | null,
) {
  const headers: Record<string, string> = {};
  if (guestDraftToken) headers["X-Guest-Draft-Token"] = guestDraftToken;
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.drafts}/${encodeURIComponent(draftId)}`,
    {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
        ...headers,
      },
      body: JSON.stringify({ payload }),
    },
  );
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message: parsed?.message ?? "Could not save draft.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "UNEXPECTED_INTERNAL_FAILURE",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  return parsed as { data: DraftPayload };
}

export async function deleteDraftById(draftId: string, guestDraftToken?: string | null) {
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.drafts}/${encodeURIComponent(draftId)}`,
    {
      method: "DELETE",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
        ...(guestDraftToken ? { "X-Guest-Draft-Token": guestDraftToken } : {}),
      },
    },
  );
  if (!response.ok) {
    throw new Error("Could not delete draft.");
  }
}

export async function analyseDraft(draftId: string, guestDraftToken?: string | null) {
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.drafts}/${encodeURIComponent(draftId)}/analyse`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
        ...(guestDraftToken ? { "X-Guest-Draft-Token": guestDraftToken } : {}),
      },
    },
    10_000,
  );
  const parsed = await response.json().catch(() => null);
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message: parsed?.message ?? "Could not analyse draft.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "UNEXPECTED_INTERNAL_FAILURE",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  return parsed.data as AdvisoryAnalysis;
}

export async function uploadEvidenceFile(
  draftId: string,
  file: File,
  guestDraftToken?: string | null,
  onProgress?: (percent: number) => void,
): Promise<UploadedEvidenceItem> {
  const buildFormData = () => {
    const fd = new FormData();
    fd.append("file", file);
    return fd;
  };
  const url = `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.drafts}/${encodeURIComponent(draftId)}/uploads`;

  const sendViaXhr = (csrf?: string): Promise<{ status: number; body: Record<string, unknown> | null }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.withCredentials = true;
      xhr.timeout = 90_000;
      xhr.setRequestHeader("Accept", "application/json");
      if (csrf) xhr.setRequestHeader("X-CSRF-Token", csrf);
      if (guestDraftToken) xhr.setRequestHeader("X-Guest-Draft-Token", guestDraftToken);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
      xhr.onload = () => {
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(xhr.responseText) as Record<string, unknown>;
        } catch {
          parsed = null;
        }
        resolve({ status: xhr.status, body: parsed });
      };
      xhr.onerror = () =>
        reject(
          new ApiClientError({
            message: "Unable to reach the server. Please check your internet connection and retry.",
            statusCode: 0,
            errorCode: "UNAVAILABLE_DEPENDENCY",
            correlationId: null,
          }),
        );
      xhr.ontimeout = () =>
        reject(
          new ApiClientError({
            message: "Upload took too long. Your draft is safe — please retry.",
            statusCode: 0,
            errorCode: "TIMEOUT",
            correlationId: null,
          }),
        );
      xhr.send(buildFormData());
    });

  const sendOnce = async (csrf?: string): Promise<{ status: number; body: Record<string, unknown> | null }> => {
    if (typeof XMLHttpRequest !== "undefined" && onProgress) {
      return sendViaXhr(csrf);
    }
    const resp = await safeFetch(
      url,
      {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
          ...(guestDraftToken ? { "X-Guest-Draft-Token": guestDraftToken } : {}),
        },
        body: buildFormData(),
      },
      90_000,
    );
    const json = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: resp.status, body: json };
  };

  let result = await sendOnce(activeCsrfToken());
  const rawMsg =
    typeof result.body?.message === "string" ? result.body.message.toLowerCase() : "";
  if (result.status === 403 && !guestDraftToken && rawMsg.includes("security token")) {
    const refreshed = await refreshCsrfToken();
    if (refreshed) {
      result = await sendOnce(refreshed);
    }
  }

  const parsed = result.body as {
    status?: string;
    message?: string;
    error_code?: string;
    metadata?: { correlation_id?: string };
    data?: UploadedEvidenceItem;
  } | null;

  if (result.status < 200 || result.status >= 300 || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message:
        parsed?.message ??
        "Upload failed. Allowed: JPG/PNG photos (max 10 MB), PDF (max 10 MB), MP4 video (max 50 MB).",
      statusCode: result.status,
      errorCode: parsed?.error_code ?? "UNSUPPORTED_MEDIA",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  onProgress?.(100);
  return parsed.data as UploadedEvidenceItem;
}

export async function deleteEvidenceFile(
  draftId: string,
  fileId: string,
  guestDraftToken?: string | null,
): Promise<void> {
  const response = await safeFetch(
    `${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.drafts}/${encodeURIComponent(draftId)}/uploads/${encodeURIComponent(fileId)}`,
    {
      method: "DELETE",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(activeCsrfToken() ? { "X-CSRF-Token": activeCsrfToken()! } : {}),
        ...(guestDraftToken ? { "X-Guest-Draft-Token": guestDraftToken } : {}),
      },
    },
  );
  if (!response.ok) {
    throw new Error("Could not remove attachment.");
  }
}

export async function submitGrievanceAtomic(params: {
  idempotencyKey: string;
  guestDraftToken?: string | null;
  captchaToken?: string | null;
  payload: {
    draft_id: string;
    title: string;
    description: string;
    language: "en" | "hi" | "mr";
    category_id: string;
    state_code: string;
    district_code: string;
    taluka_code: string | null;
    address: string;
    landmark: string;
    latitude: number | null;
    longitude: number | null;
    guest_email?: string;
    guest_mobile?: string;
    dynamic_answers?: Record<string, unknown>;
    accuracy_accepted: boolean;
    evidence_relevance_accepted: boolean;
    consequences_accepted: boolean;
  };
}): Promise<ReceiptPayload> {
  const sendSubmit = async (csrf?: string) => {
    const resp = await safeFetch(`${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.grievances}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Idempotency-Key": params.idempotencyKey,
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        ...(params.guestDraftToken ? { "X-Guest-Draft-Token": params.guestDraftToken } : {}),
        ...(params.captchaToken ? { "X-Captcha-Token": params.captchaToken } : {}),
      },
      body: JSON.stringify(params.payload),
    });
    const json = await resp.json().catch(() => null);
    return { resp, parsed: json };
  };

  let { resp: response, parsed } = await sendSubmit(activeCsrfToken());
  const rawMsg = typeof parsed?.message === "string" ? parsed.message.toLowerCase() : "";
  if (response.status === 403 && !params.guestDraftToken && rawMsg.includes("security token")) {
    const refreshed = await refreshCsrfToken();
    if (refreshed) {
      ({ resp: response, parsed } = await sendSubmit(refreshed));
    }
  }
  if (!response.ok || !parsed || parsed.status === "error") {
    throw new ApiClientError({
      message: parsed?.message ?? "Could not submit grievance.",
      statusCode: response.status,
      errorCode: parsed?.error_code ?? "UNEXPECTED_INTERNAL_FAILURE",
      correlationId: parsed?.metadata?.correlation_id ?? null,
    });
  }
  return parsed.data as ReceiptPayload;
}
