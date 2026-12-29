import { apiRequest } from "@/services/apiClient";

// Citizen-only API client for HackFusion 4.0 Extensions 01, 03, 04, 05, 07.
// Strictly excludes all staff/admin endpoints (no policy promoter, no invalid_V3,
// no prompt-defense admin log, no Ext 04 forensics review, no Ext 06 hotspots,
// no Ext 07 simulated clock controls).

export interface PolicyFieldSpec {
  field_id: string;
  prompt: string;
  type: "text" | "integer" | "boolean" | "enum" | string;
  constraint: string | null;
  current_value?: unknown;
  error?: string | null;
}

export interface EscalationHours {
  first_hours: number;
  second_hours: number;
  raw: string;
}

export interface ResolvedLocalRule {
  bundle_version: string;
  category_id: string;
  category_name: string;
  taluka: string | null;
  rule_source: "LOCAL_RULE" | "CATEGORY_DEFAULT" | string;
  department_id: string;
  department_name: string;
  sla_days: number;
  require_review: boolean;
  sensitive: boolean;
  identity_hiding: boolean;
  required_fields: string[];
  required_field_specs: PolicyFieldSpec[];
  evidence_mode: string | null;
  escalation_hours: EscalationHours | null;
}

export interface ActivePolicyPayload {
  active_version: string;
  bundle_active: boolean;
  resolved_rule: ResolvedLocalRule | null;
}

export interface CaseRequirementsPayload {
  grievance_id: string;
  public_reference: string;
  status: string;
  active_policy_version: string;
  department_id: string | null;
  department_name: string | null;
  submitted_at: string | null;
  resolution_due_at: string | null;
  sla_days: number | null;
  evidence_mode: string | null;
  missing_fields: PolicyFieldSpec[];
  invalid_fields: PolicyFieldSpec[];
  migrations: Array<{
    version_tag: string;
    old_department_code: string | null;
    new_department_code: string | null;
    department_changed: boolean;
    old_sla_days: number | null;
    new_sla_days: number | null;
    new_due_at: string | null;
    migrated_at: string | null;
  }>;
}

export interface CitizenLinkedTaskItem {
  id: string;
  task_code: string;
  title: string;
  required: boolean;
  owner_department_code: string;
  owner_department_name: string;
  senior_owner_name: string | null;
  status: string;
  due_at: string | null;
  depends_on: string[];
  waiting_on: string[];
  can_start_now: boolean;
  loop_detected: boolean;
  transfer_count: number;
}

export interface CitizenTasksPayload {
  public_reference: string;
  parent_status: string;
  total_tasks: number;
  can_close_parent: boolean;
  incomplete_required_count: number;
  tasks: CitizenLinkedTaskItem[];
}

export interface CitizenVerificationCheckItem {
  code: string;
  detail: string;
}

export interface CitizenFieldVerificationItem {
  id: string;
  public_reference: string;
  recommended_outcome: string;
  explanation_summary: string;
  human_review_status: string;
  review_reason: string | null;
  ai_proves_repair: boolean;
  requires_human_reviewer: boolean;
  matched: CitizenVerificationCheckItem[];
  uncertain: CitizenVerificationCheckItem[];
  reviewed_at: string | null;
  created_at: string | null;
}

export interface CitizenFieldVerificationPayload {
  public_reference: string;
  latest: CitizenFieldVerificationItem | null;
  total: number;
}

export interface SubmissionStatusPayload {
  found: boolean;
  idempotency_key: string;
  public_reference?: string | null;
  response_status?: number;
  receipt?: Record<string, unknown> | null;
}

export interface EscalationStepItem {
  step_no: number;
  trigger_type: string;
  from_level: string;
  to_level: string;
  from_owner_name: string | null;
  to_owner_name: string;
  reason: string;
  previous_due_at: string | null;
  next_due_at: string | null;
  evidence_count_snapshot: number;
  flagged_human_intervention: boolean;
  triggered_at: string | null;
}

export interface EscalationTimelinePayload {
  public_reference: string;
  case_status: string;
  original_submitted_at: string | null;
  original_age_days: number;
  evidence_count_preserved: number;
  current_level: string;
  current_owner_name: string;
  current_due_at: string | null;
  flagged_human_intervention: boolean;
  previous_deadlines: Array<{ tier: string; due_at: string }>;
  total_escalations: number;
  steps: EscalationStepItem[];
}

export const citizenExtensionsService = {
  /** Ext 01: Live active policy rules and extra required intake fields (public read). */
  async fetchActivePolicy(
    categoryId?: string,
    taluka?: string,
  ): Promise<ActivePolicyPayload | null> {
    const params = new URLSearchParams();
    if (categoryId) params.set("category_id", categoryId);
    if (taluka) params.set("taluka", taluka);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiRequest<ActivePolicyPayload>(`/api/v1/policy/active${qs}`, {
      skipAuth: true,
      requireNetwork: false,
      timeoutMs: 10_000,
    });
    return res.data ?? null;
  },

  /** Ext 01: Fetch ONLY missing or invalid follow-up fields for an open citizen grievance. */
  async fetchCasePolicyRequirements(
    publicRef: string,
  ): Promise<CaseRequirementsPayload | null> {
    const res = await apiRequest<CaseRequirementsPayload>(
      `/api/v1/policy/grievances/${encodeURIComponent(publicRef)}/requirements`,
      { requireNetwork: false, timeoutMs: 12_000 },
    );
    return res.data ?? null;
  },

  /** Ext 01: Submit ONLY missing/invalid follow-up answers without restarting the case. */
  async submitCaseDynamicAnswers(
    publicRef: string,
    answers: Record<string, unknown>,
  ): Promise<CaseRequirementsPayload | null> {
    const res = await apiRequest<CaseRequirementsPayload>(
      `/api/v1/policy/grievances/${encodeURIComponent(publicRef)}/answers`,
      {
        method: "POST",
        body: { answers },
        timeoutMs: 15_000,
      },
    );
    return res.data ?? null;
  },

  /** Ext 03: Read-only multi-department task progress for citizen (zero internal notes). */
  async fetchLinkedTasks(publicRef: string): Promise<CitizenTasksPayload | null> {
    const res = await apiRequest<CitizenTasksPayload>(
      `/api/v1/grievances/${encodeURIComponent(publicRef)}/tasks`,
      { requireNetwork: false, timeoutMs: 12_000 },
    );
    return res.data ?? null;
  },

  /** Ext 04: Citizen-safe repair verification status (backend strips internal fraud flags). */
  async fetchFieldVerification(
    publicRef: string,
  ): Promise<CitizenFieldVerificationPayload | null> {
    const res = await apiRequest<CitizenFieldVerificationPayload>(
      `/api/v1/grievances/${encodeURIComponent(publicRef)}/field-verification`,
      { requireNetwork: false, timeoutMs: 12_000 },
    );
    return res.data ?? null;
  },

  /** Ext 05: Check if an interrupted offline submission already saved on the server. */
  async checkSubmissionStatus(
    idempotencyKey: string,
  ): Promise<SubmissionStatusPayload | null> {
    const res = await apiRequest<SubmissionStatusPayload>(
      `/api/v1/grievances/submissions/status/${encodeURIComponent(idempotencyKey)}`,
      { skipAuth: true, requireNetwork: false, timeoutMs: 10_000 },
    );
    return res.data ?? null;
  },

  /** Ext 07: Citizen escalation ladder timeline (read-only). */
  async fetchEscalationTimeline(
    publicRef: string,
  ): Promise<EscalationTimelinePayload | null> {
    const res = await apiRequest<EscalationTimelinePayload>(
      `/api/v1/grievances/${encodeURIComponent(publicRef)}/ladder/timeline`,
      { requireNetwork: false, timeoutMs: 12_000 },
    );
    return res.data ?? null;
  },

  /** Ext 07: Citizen dispute reopen (escalates same grievance ID up one tier). */
  async submitLadderDispute(
    publicRef: string,
    reason: string,
  ): Promise<EscalationTimelinePayload | null> {
    const res = await apiRequest<EscalationTimelinePayload>(
      `/api/v1/grievances/${encodeURIComponent(publicRef)}/ladder/dispute`,
      {
        method: "POST",
        body: { reason: reason.trim() },
        timeoutMs: 15_000,
      },
    );
    return res.data ?? null;
  },
};
