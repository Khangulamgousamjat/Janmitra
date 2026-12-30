import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";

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
  subcategory_name: string | null;
  taluka: string | null;
  rule_source: "LOCAL_RULE" | "CATEGORY_DEFAULT" | string;
  department_id: string;
  department_name: string;
  sla_days: number;
  require_review: boolean;
  sensitive: boolean;
  identity_hiding: boolean;
  default_priority: string;
  auto_resolution_allowed: boolean;
  required_fields: string[];
  required_field_specs: PolicyFieldSpec[];
  evidence_mode: string | null;
  escalation_hours: EscalationHours | null;
}

export interface ActivePolicyPayload {
  active_version: string;
  version_order?: number;
  bundle_active: boolean;
  bundle_checksum?: string;
  applied_at?: string | null;
  fields: PolicyFieldSpec[];
  categories: Array<{
    category_id: string;
    category_name: string;
    department_id: string;
    department_name: string;
    sla_days: number;
    sensitive: boolean;
    required_fields: string[];
    evidence_mode: string | null;
    escalation_hours: EscalationHours | null;
  }>;
  resolved_rule: ResolvedLocalRule | null;
}

export interface PolicyValidationError {
  file: string;
  row: number | null;
  record_id: string | null;
  column: string | null;
  error_code: string;
  message: string;
}

export interface PolicyValidationResult {
  valid: boolean;
  version_tag: string;
  override_label: string | null;
  bundle_checksum: string;
  kept_active_version: string;
  rejection_id: string | null;
  error_count: number;
  errors: PolicyValidationError[];
  diff_summary: {
    from_version: string;
    to_version: string;
    departments_total: number;
    categories_total: number;
    new_categories_count: number;
    fields_total: number;
    local_rules_total: number;
    department_changes_count: number;
    department_changes: Array<{
      category_id: string;
      from_department: string;
      to_department: string;
      to_department_name: string;
    }>;
    sla_changes_count: number;
    sla_changes: Array<{
      category_id: string;
      from_sla_days: number;
      to_sla_days: number;
    }>;
    newly_sensitive_categories: string[];
    open_cases_to_reevaluate: number;
    has_evidence_mode: boolean;
    has_escalation_hours: boolean;
  };
}

export interface PolicyVersionsPayload {
  active_version: string;
  mock_packs: {
    root_exists: boolean;
    versions: Array<{
      version_tag: string;
      exists: boolean;
      has_policy_cases: boolean;
      files: string[];
    }>;
    invalid_v3_files: string[];
  };
  versions: Array<{
    id: string;
    version_tag: string;
    version_order: number;
    status: string;
    is_active: boolean;
    source_kind: string;
    bundle_checksum: string;
    summary: Record<string, unknown>;
    notes: string | null;
    applied_at: string | null;
    superseded_at: string | null;
  }>;
  rejections: Array<{
    id: string;
    attempt_tag: string;
    source_filename: string | null;
    kept_active_version: string | null;
    error_count: number;
    errors: PolicyValidationError[];
    attempted_at: string | null;
  }>;
}

export interface CaseRequirementsPayload {
  grievance_id: string;
  public_reference: string;
  status: string;
  active_policy_version: string;
  category_id: string | null;
  category_name: string | null;
  taluka: string | null;
  department_id: string | null;
  department_name: string | null;
  sensitive: boolean;
  identity_hiding: boolean;
  submitted_at: string | null;
  resolution_due_at: string | null;
  sla_state: string | null;
  sla_days: number | null;
  rule_source: string;
  require_review: boolean;
  evidence_mode: string | null;
  escalation_hours: EscalationHours | null;
  work_order_count: number;
  existing_answers: Record<string, unknown>;
  missing_fields: PolicyFieldSpec[];
  invalid_fields: PolicyFieldSpec[];
  migrations: Array<{
    version_tag: string;
    old_department_code: string | null;
    new_department_code: string | null;
    department_changed: boolean;
    old_sla_days: number | null;
    new_sla_days: number | null;
    old_due_at: string | null;
    new_due_at: string | null;
    overdue_after_recalc: boolean;
    rule_source: string;
    missing_fields: string[];
    invalid_fields: string[];
    work_order_id: string | null;
    migrated_at: string | null;
  }>;
}

export interface VerifyCasesPayload {
  version_tag: string;
  summary: {
    total_cases: number;
    new_cases: number;
    open_cases: number;
    ready_cases: number;
    missing_required_cases: number;
    invalid_answer_cases: number;
    local_rule_overrides_applied: number;
    require_review_cases: number;
    sensitive_cases: number;
  };
  total_matched: number;
  page: number;
  page_size: number;
  items: Array<{
    test_id: string;
    state: string;
    submitted_on: string;
    due_on: string;
    category_id: string;
    taluka: string;
    rule_source: string;
    department_id: string;
    sla_days: number;
    require_review: boolean;
    evidence_mode: string | null;
    escalation_hours: string | null;
    missing_fields: string[];
    invalid_fields: Array<{ field_id: string; error: string }>;
    outcome: string;
  }>;
}

export function fetchActivePolicy(categoryId?: string, taluka?: string) {
  const params = new URLSearchParams();
  if (categoryId) params.set("category_id", categoryId);
  if (taluka) params.set("taluka", taluka);
  const qs = params.toString();
  return apiRequest<ActivePolicyPayload>(`/api/v1/policy/active${qs ? `?${qs}` : ""}`);
}

export function fetchPolicyVersions() {
  return apiRequest<PolicyVersionsPayload>("/api/v1/policy/versions", { cacheTtlMs: 25_000 });
}

export function validatePolicyBundle(body: {
  version_tag: string;
  invalid_override_file?: string | null;
  custom_csvs?: Record<string, string | null> | null;
  record_rejection?: boolean;
}) {
  return apiRequest<PolicyValidationResult>("/api/v1/policy/bundles/validate", {
    method: "POST",
    csrfToken: readCsrfCookie(),
    body,
  });
}

export function applyPolicyBundle(body: {
  version_tag: string;
  invalid_override_file?: string | null;
  custom_csvs?: Record<string, string | null> | null;
  notes?: string;
}) {
  return apiRequest<Record<string, unknown>>("/api/v1/policy/bundles/apply", {
    method: "POST",
    csrfToken: readCsrfCookie(),
    body,
  });
}

export function verifyPolicyCasesBatch(body: {
  version_tag: string;
  state_filter?: "NEW" | "OPEN";
  only_issues?: boolean;
  category_id?: string;
  page?: number;
  page_size?: number;
}) {
  return apiRequest<VerifyCasesPayload>("/api/v1/policy/bundles/verify-cases", {
    method: "POST",
    csrfToken: readCsrfCookie(),
    body,
  });
}

export function fetchCasePolicyRequirements(publicRef: string) {
  return apiRequest<CaseRequirementsPayload>(
    `/api/v1/policy/grievances/${encodeURIComponent(publicRef)}/requirements`,
  );
}

export function submitCaseDynamicAnswers(publicRef: string, answers: Record<string, unknown>) {
  return apiRequest<CaseRequirementsPayload>(
    `/api/v1/policy/grievances/${encodeURIComponent(publicRef)}/answers`,
    {
      method: "POST",
      csrfToken: readCsrfCookie(),
      body: { answers },
    },
  );
}
