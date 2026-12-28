import { JANMITRA_API_PATHS, sanitizeGrievanceId } from "@janmitra/shared";
import { apiRequest } from "@/services/apiClient";
import { NetworkService } from "@/services/networkService";

export interface StaffDashboardPayload {
  role: string;
  permissions: string[];
  scope_mode?: "PERSONAL_ONLY" | "SCOPED_LEAD";
  kpis: Record<string, number>;
  app_version?: string;
  observability_configured?: boolean;
}

export interface StaffQueueItem {
  public_reference: string;
  title: string;
  status: string;
  priority: string;
  sensitive: boolean;
  identity_hiding: boolean;
  auto_close_blocked?: boolean;
  department_name: string;
  resolution_due_at: string | null;
  sla_state?: string | null;
  breach_risk_forecast?: string | null;
  active_escalations_count?: number;
  has_sla_alert?: boolean;
  ai_summary?: string | null;
  sentiment?: string | null;
  ai_confidence?: number | null;
  policy_gate_decision?: string | null;
  policy_gate_reason?: string | null;
  policy_rule_refs?: string[];
  rag_cases_count?: number;
  holistic_priority_score?: number | null;
  holistic_priority_level?: string | null;
  advisory_only?: boolean;
  is_verified_fact?: boolean;
  duplicate_candidates_count?: number;
  incident_reference?: string | null;
  incident_linked_count?: number;
}

export interface StaffGrievanceDetail {
  public_reference: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  sensitive: boolean;
  identity_hiding: boolean;
  department_name: string;
  category_name: string;
  version: number;
  active_assignee: { id: string; display_name: string } | null;
  ai_advisory: {
    rationale_summary?: string;
    policy_rule_ref?: string | null;
    confidence?: number | null;
    duplicate_candidates_count: number;
    verification_disclaimer?: string;
    advisory_only?: boolean;
    is_verified_fact?: boolean;
    holistic_priority?: {
      score: number;
      level: string;
      severity_score: number;
      urgency_score: number;
      affected_population_score: number;
      rationale: string;
    } | null;
    explainability?: {
      confidence?: number | null;
      retrieved_cases_count?: number;
      exact_policy_rules?: string[];
      why_human_review?: string;
    };
  };
  internal_notes: { id: string; body: string; created_at: string }[];
  clarifications: { id: string; question: string; status: string }[];
  permissions: string[];
}

export interface StaffOption {
  id: string;
  display_name: string;
}

function makeIdempotencyKey(): string {
  return `jm-stf-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Staff & Admin Service (all 3 admin roles — MOB-B05, MOB-S03):
 * Server always enforces RBAC, jurisdiction, personal-only KPIs & rejection recommendation rules.
 */
export const staffService = {
  async fetchDashboardForRole(role: string): Promise<StaffDashboardPayload> {
    if (role === "developer_main_admin") {
      const res = await apiRequest<StaffDashboardPayload>(JANMITRA_API_PATHS.mainOverview);
      if (!res.data) throw new Error("Could not load Main Admin overview.");
      return res.data;
    }
    if (role === "state_admin") {
      const res = await apiRequest<StaffDashboardPayload>(JANMITRA_API_PATHS.stateOverview);
      if (!res.data) throw new Error("Could not load State Admin overview.");
      return res.data;
    }
    const res = await apiRequest<StaffDashboardPayload>(JANMITRA_API_PATHS.officerDashboard);
    if (!res.data) throw new Error("Could not load Local Operations dashboard.");
    return res.data;
  },

  async fetchQueue(params: {
    search?: string;
    status?: string;
    sensitiveOnly?: boolean;
    slaAlertOnly?: boolean;
    duplicateOnly?: boolean;
    reopenedOnly?: boolean;
    signal?: AbortSignal;
  }) {
    const qs = new URLSearchParams();
    if (params.search?.trim()) qs.set("search", params.search.trim());
    if (params.status?.trim()) qs.set("status", params.status.trim());
    if (params.sensitiveOnly) qs.set("sensitive_only", "true");
    if (params.slaAlertOnly) qs.set("sla_alert_only", "true");
    if (params.duplicateOnly) qs.set("duplicate_only", "true");
    if (params.reopenedOnly) qs.set("reopened_only", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{ items: StaffQueueItem[]; total: number }>(
      `${JANMITRA_API_PATHS.officerQueue}${suffix}`,
      { signal: params.signal },
    );
  },

  async fetchCaseDetail(rawRef: string) {
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<StaffGrievanceDetail>(JANMITRA_API_PATHS.officerGrievanceDetail(clean));
  },

  async fetchLocalStaffList() {
    return apiRequest<{ items: StaffOption[] }>("/api/v1/admin/local/staff-list");
  },

  async performAction(
    rawRef: string,
    payload: {
      action: "START_REVIEW" | "START_WORK" | "RECOMMEND_REJECTION" | "REJECT" | "RESOLVE" | "CLOSE";
      reason: string;
      expected_version: number;
    },
  ) {
    NetworkService.requireOnline("update grievance status");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest(JANMITRA_API_PATHS.grievanceActions(clean), {
      method: "POST",
      body: payload,
      idempotencyKey: makeIdempotencyKey(),
    });
  },

  async assignPrimaryOwner(
    rawRef: string,
    payload: {
      assignee_user_id: string;
      reason: string;
      expected_version: number;
    },
  ) {
    NetworkService.requireOnline("assign grievance");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest(JANMITRA_API_PATHS.grievanceAssign(clean), {
      method: "POST",
      body: { ...payload, assignment_type: "PRIMARY" },
      idempotencyKey: makeIdempotencyKey(),
    });
  },

  async addInternalNote(rawRef: string, body: string) {
    NetworkService.requireOnline("add internal note");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest(JANMITRA_API_PATHS.grievanceNotes(clean), {
      method: "POST",
      body: { body },
      idempotencyKey: makeIdempotencyKey(),
    });
  },

  async requestClarification(rawRef: string, question: string) {
    NetworkService.requireOnline("request clarification");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest(JANMITRA_API_PATHS.grievanceClarifications(clean), {
      method: "POST",
      body: { question },
      idempotencyKey: makeIdempotencyKey(),
    });
  },

  async runAiPipeline(rawRef: string) {
    NetworkService.requireOnline("run AI pipeline");
    const clean = sanitizeGrievanceId(rawRef);
    return apiRequest<{ provider?: string; model?: string; status?: string }>(
      JANMITRA_API_PATHS.agentRunForGrievance(clean),
      { method: "POST", timeoutMs: 45_000 },
    );
  },
};
