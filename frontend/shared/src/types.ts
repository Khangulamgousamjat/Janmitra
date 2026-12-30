import type {
  DEMO_ONLY_STATUSES,
  OFFICIAL_GRIEVANCE_STATUSES,
  OPERATIONAL_ROLES,
  PRIORITY_LEVELS,
  SUPPORTED_LOCALES,
  UI_THEMES,
} from "./constants";

export type OperationalRole = (typeof OPERATIONAL_ROLES)[number];
export type OfficialGrievanceStatus = (typeof OFFICIAL_GRIEVANCE_STATUSES)[number];
export type DemoOnlyStatus = (typeof DEMO_ONLY_STATUSES)[number];
export type GrievanceStatus = OfficialGrievanceStatus | DemoOnlyStatus;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];
export type LocaleCode = (typeof SUPPORTED_LOCALES)[number]["code"];
export type UiThemeId = (typeof UI_THEMES)[number]["id"];

export interface ResponseMetadata {
  timestamp: string;
  correlation_id: string;
  schema_version?: string;
  confidence?: number | null;
  references?: string[];
}

export interface ApiEnvelope<T> {
  status: "success" | "error" | "warning" | "no_results";
  message: string;
  data: T | null;
  error_code: string | null;
  metadata: ResponseMetadata;
}

export interface HealthPayload {
  service: string;
  version: string;
  env: string;
  profile: "hackfusion_demo" | "production";
  status: string;
  dependencies: {
    required: {
      api: string;
      database: string;
    };
    optional: {
      llm: string;
      whisper: string;
      email: string;
      observability: string;
    };
  };
}

export interface PaginationContract<T> {
  page: number;
  pageSize: number;
  total: number;
  items: T[];
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export interface AuthUser {
  id: string;
  display_name: string;
  email_masked: string;
  email: string | null;
  mobile_e164: string | null;
  role: OperationalRole;
  permissions: string[];
  workspace_path: string;
  preferred_language: LocaleCode;
  account_status: string;
  email_verified: boolean;
  must_complete_profile: boolean;
}

export interface ActiveSession {
  id: string;
  device_label: string;
  client_type: string;
  issued_at: string;
  last_active_at: string;
  is_current: boolean;
}

export interface GrievanceSummary {
  public_reference: string;
  title: string;
  category_id?: string;
  category_name?: string;
  department_name: string;
  status: string;
  priority: PriorityLevel | string;
  submitted_at: string;
  resolution_due_at?: string | null;
  sensitive?: boolean;
  identity_hiding?: boolean;
}

export interface EvidenceItem {
  id: string;
  original_filename: string;
  file_kind: "IMAGE" | "VIDEO" | "PDF" | "AUDIO";
  mime_detected: string;
  size_bytes: number;
  sha256?: string;
  scan_status: "PENDING" | "CLEAN" | "REJECTED" | "ERROR";
  quarantine_reason?: string | null;
}

export interface GrievanceTimelineEvent {
  status: string;
  occurred_at: string;
  note?: string | null;
}

export interface GrievanceDetail extends GrievanceSummary {
  description: string;
  language: LocaleCode;
  version?: number;
  can_edit_or_withdraw?: boolean;
  edit_window_expires_at?: string | null;
  evidence?: EvidenceItem[];
  timeline?: GrievanceTimelineEvent[];
}

export interface AgentNodeState {
  sequence_no: number;
  step_name: string;
  agent_name: string;
  status: string;
  confidence: number | null;
  output: {
    summary: string;
    uncertainty_flags: string[];
    references: string[];
  };
}

export interface RagSourceRef {
  source_record_id: string;
  rank: number;
  similarity_score: number;
  evidence_summary: string;
}

export interface AgentRunTrace {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  model: string;
  status: string;
  observability_configured: boolean;
  trace_id: string | null;
  trace_url: string | null;
  steps: AgentNodeState[];
  rag_retrievals: RagSourceRef[];
  duplicate_candidates_count: number;
}

/** Non-sensitive offline draft metadata ONLY (zero passwords/OTPs/tokens/staff notes!). */
export interface OfflineDraft {
  localId: string;
  citizenId: string;
  locale: LocaleCode;
  title: string;
  description: string;
  categoryId?: string;
  talukaCode?: string;
  address?: string;
  landmark?: string;
  updatedAt: string;
  idempotencyKey: string;
}
