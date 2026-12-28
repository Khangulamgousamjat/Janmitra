import {
  JANMITRA_API_PATHS,
  sanitizeGrievanceId,
  type LocaleCode,
} from "@janmitra/shared";
import { apiRequest } from "@/services/apiClient";
import { NetworkService } from "@/services/networkService";

export interface PublicTrackingTimelineItem {
  status: string;
  created_at: string;
  note: string;
}

export interface PublicTrackingPayload {
  public_reference: string;
  status: string;
  department_name: string;
  category_name: string;
  submitted_at: string | null;
  resolution_due_at: string | null;
  timeline: PublicTrackingTimelineItem[];
}

export interface CitizenGrievanceSummary {
  total: number;
  pending: number;
  in_progress: number;
  resolved: number;
  rejected: number;
}

export interface CitizenGrievanceRow {
  public_reference: string;
  title: string;
  status: string;
  priority: string;
  department_name: string;
  submitted_at: string | null;
  resolution_due_at: string | null;
}

export interface CitizenGrievanceDetail {
  public_reference: string;
  title: string;
  description: string;
  language: LocaleCode;
  status: string;
  priority: string;
  department_name: string;
  category_name: string;
  submitted_at: string | null;
  resolution_due_at: string | null;
  version: number;
  can_edit_or_withdraw: boolean;
  can_confirm_or_dispute?: boolean;
  edit_window_expires_at: string | null;
  evidence: {
    id: string;
    original_filename: string;
    file_kind: string;
    evidence_stage?: string;
    size_bytes: number;
    scan_status: string;
    download_url?: string;
  }[];
  before_after_evidence?: {
    before: { id: string; original_filename: string; download_url?: string }[];
    after: { id: string; original_filename: string; download_url?: string }[];
  };
  disputes?: { id: string; reason_text: string; status: string; created_at: string }[];
  notifications?: { event_type: string; channel: string; status: string; created_at: string }[];
  work_orders?: { external_reference: string; mock_mode: boolean; status: string }[];
  timeline: PublicTrackingTimelineItem[];
  clarifications: {
    id: string;
    question: string;
    status: string;
    created_at: string;
    responses: { id: string; response_text: string; submitted_at: string }[];
  }[];
  feedback: { rating: number; comment: string | null } | null;
  app_profile: string;
}

export interface ExportReportPayload {
  generated_at: string;
  count: number;
  privacy_note: string;
  items: {
    public_reference: string;
    title: string;
    status: string;
    department_name: string;
    category_name: string;
    submitted_at: string | null;
    resolution_due_at: string | null;
  }[];
}

function makeIdempotencyKey(): string {
  return `jm-cit-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

export const citizenService = {
  async fetchPublicStatus(rawRef: string) {
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<PublicTrackingPayload>(JANMITRA_API_PATHS.grievancePublicStatus(clean), {
      skipAuth: true,
    });
  },

  async fetchMyGrievances(params?: { status?: string; search?: string; page?: number; pageSize?: number }) {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.search) qs.set("search", params.search);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.pageSize) qs.set("page_size", String(params.pageSize));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{
      summary: CitizenGrievanceSummary;
      items: CitizenGrievanceRow[];
      total: number;
      page: number;
      page_size: number;
    }>(`${JANMITRA_API_PATHS.citizenGrievances}${suffix}`);
  },

  async fetchMyGrievanceDetail(rawRef: string) {
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<CitizenGrievanceDetail>(JANMITRA_API_PATHS.grievanceById(clean));
  },

  async editMyGrievance(
    rawRef: string,
    payload: { title?: string; description?: string; expected_version: number },
  ) {
    NetworkService.requireOnline("edit this grievance");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<{ public_reference: string; title: string; description: string; version: number }>(
      JANMITRA_API_PATHS.grievanceById(clean),
      {
        method: "PATCH",
        body: payload,
        idempotencyKey: makeIdempotencyKey(),
      },
    );
  },

  async withdrawMyGrievance(rawRef: string, reason: string) {
    NetworkService.requireOnline("withdraw this grievance");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<{ public_reference: string; status: string }>(
      JANMITRA_API_PATHS.grievanceWithdraw(clean),
      {
        method: "POST",
        body: { reason },
        idempotencyKey: makeIdempotencyKey(),
      },
    );
  },

  async replyClarification(requestId: string, payload: { response_text: string; language: LocaleCode }) {
    NetworkService.requireOnline("send clarification reply");
    return apiRequest<{ id: string; status: string }>(
      JANMITRA_API_PATHS.clarificationResponse(requestId),
      {
        method: "POST",
        body: payload,
        idempotencyKey: makeIdempotencyKey(),
      },
    );
  },

  async submitFeedback(rawRef: string, payload: { rating: number; comment: string }) {
    NetworkService.requireOnline("submit feedback");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<{ rating: number; comment: string | null }>(
      JANMITRA_API_PATHS.grievanceFeedback(clean),
      {
        method: "POST",
        body: payload,
      },
    );
  },

  async submitDemoDispute(rawRef: string, reasonText: string) {
    NetworkService.requireOnline("submit dispute");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<{
      id: string;
      status: string;
      grievance_status?: string;
      reopened?: boolean;
      version?: number;
    }>(JANMITRA_API_PATHS.grievanceDisputes(clean), {
      method: "POST",
      body: { reason_text: reasonText },
      idempotencyKey: makeIdempotencyKey(),
    });
  },

  async confirmResolution(rawRef: string) {
    NetworkService.requireOnline("confirm resolution");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<{
      public_reference: string;
      from_status: string;
      status: string;
      version: number;
    }>(`${JANMITRA_API_PATHS.grievanceById(clean)}/confirm-resolution`, {
      method: "POST",
      idempotencyKey: makeIdempotencyKey(),
    });
  },

  async exportGrievancesReport(publicReferences: string[]) {
    NetworkService.requireOnline("export report");
    return apiRequest<ExportReportPayload>(JANMITRA_API_PATHS.grievanceExports, {
      method: "POST",
      body: { public_references: publicReferences },
    });
  },

  async updateProfileMe(payload: { display_name?: string; preferred_language?: LocaleCode }) {
    NetworkService.requireOnline("update profile");
    return apiRequest<{
      display_name: string;
      preferred_language: LocaleCode;
      email: string | null;
      mobile_e164: string | null;
    }>(JANMITRA_API_PATHS.citizenMe, {
      method: "PATCH",
      body: payload,
    });
  },

  async linkGuestGrievance(rawRef: string) {
    NetworkService.requireOnline("link guest grievance");
    return apiRequest<{ linked: boolean; public_reference: string }>(
      JANMITRA_API_PATHS.grievanceLinkGuest,
      {
        method: "POST",
        body: { public_reference: sanitizeGrievanceId(rawRef) },
      },
    );
  },
};
