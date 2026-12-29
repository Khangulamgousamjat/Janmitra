import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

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
  language: string;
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
  timeline: { status: string; created_at: string; note: string }[];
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

export async function fetchPublicStatus(publicRef: string) {
  return apiRequest<PublicTrackingPayload>(JANMITRA_API_PATHS.grievancePublicStatus(publicRef));
}

export async function fetchMyGrievances(params?: {
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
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
  }>(`/api/v1/me/grievances${suffix}`, { cacheTtlMs: 20_000 });
}

export async function fetchMyGrievanceDetail(publicRef: string) {
  return apiRequest<CitizenGrievanceDetail>(JANMITRA_API_PATHS.grievanceById(publicRef));
}

export async function editMyGrievance(
  publicRef: string,
  payload: { title?: string; description?: string; expected_version: number },
) {
  return apiRequest<{
    public_reference: string;
    title: string;
    description: string;
    version: number;
  }>(JANMITRA_API_PATHS.grievanceById(publicRef), {
    method: "PATCH",
    body: payload,
    csrfToken: readCsrfCookie(),
  });
}

export async function withdrawMyGrievance(publicRef: string, reason: string) {
  return apiRequest<{ public_reference: string; status: string }>(
    `${JANMITRA_API_PATHS.grievanceById(publicRef)}/withdraw`,
    {
      method: "POST",
      body: { reason },
      csrfToken: readCsrfCookie(),
    },
  );
}

export async function replyClarification(
  requestId: string,
  payload: { response_text: string; language: "en" | "hi" | "mr" },
) {
  return apiRequest<{ id: string; status: string }>(
    `/api/v1/clarifications/${encodeURIComponent(requestId)}/response`,
    {
      method: "POST",
      body: payload,
      csrfToken: readCsrfCookie(),
    },
  );
}

export async function submitFeedback(
  publicRef: string,
  payload: { rating: number; comment: string },
) {
  return apiRequest<{ rating: number; comment: string | null }>(
    `${JANMITRA_API_PATHS.grievanceById(publicRef)}/feedback`,
    {
      method: "POST",
      body: payload,
      csrfToken: readCsrfCookie(),
    },
  );
}

export async function submitDemoDispute(publicRef: string, reasonText: string) {
  return apiRequest<{
    id: string;
    status: string;
    grievance_status?: string;
    reopened?: boolean;
    version?: number;
  }>(JANMITRA_API_PATHS.grievanceDisputes(publicRef), {
    method: "POST",
    body: { reason_text: reasonText },
    csrfToken: readCsrfCookie(),
  });
}

export async function confirmResolution(publicRef: string) {
  return apiRequest<{
    public_reference: string;
    from_status: string;
    status: string;
    version: number;
  }>(`${JANMITRA_API_PATHS.grievanceById(publicRef)}/confirm-resolution`, {
    method: "POST",
    csrfToken: readCsrfCookie(),
  });
}

export async function exportGrievancesReport(publicReferences: string[]) {
  return apiRequest<ExportReportPayload>("/api/v1/grievances/exports", {
    method: "POST",
    body: { public_references: publicReferences },
    csrfToken: readCsrfCookie(),
  });
}

export async function fetchProfileMe() {
  return apiRequest<{
    id: string;
    display_name: string;
    email: string | null;
    mobile_e164: string | null;
    preferred_language: "en" | "hi" | "mr";
    email_verified: boolean;
  }>("/api/v1/me");
}

export async function updateProfileMe(payload: {
  display_name?: string;
  preferred_language?: "en" | "hi" | "mr";
}) {
  return apiRequest<{
    display_name: string;
    preferred_language: "en" | "hi" | "mr";
    email: string | null;
    mobile_e164: string | null;
  }>("/api/v1/me", {
    method: "PATCH",
    body: payload,
    csrfToken: readCsrfCookie(),
  });
}

export async function linkGuestGrievance(publicReference: string) {
  return apiRequest<{ linked: boolean; public_reference: string }>(
    "/api/v1/grievances/link-guest",
    {
      method: "POST",
      body: { public_reference: publicReference },
      csrfToken: readCsrfCookie(),
    },
  );
}
