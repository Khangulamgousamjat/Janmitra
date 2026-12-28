import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { apiRequest } from "@/services/apiClient";
import { NetworkService } from "@/services/networkService";
import { staffService, type StaffQueueItem } from "@/services/staffService";

export interface DuplicateCandidateItem {
  id: string;
  source_public_reference: string | null;
  source_title?: string | null;
  candidate_public_reference: string | null;
  candidate_title?: string | null;
  combined_score: number;
  semantic_score: number;
  geo_score?: number;
  temporal_score?: number;
  recommendation: string;
  review_state: string;
  incident_reference?: string | null;
}

export interface IncidentGroupItem {
  id: string;
  incident_reference: string;
  title: string;
  status: string;
  linked_count: number;
  members: {
    public_reference: string;
    title: string;
    status: string;
    priority: string;
    department_name: string;
  }[];
  created_at: string;
}

export interface EscalationItem {
  id: string;
  grievance_public_reference: string | null;
  escalation_type: string;
  trigger_rule: string;
  status: string;
  detected_at: string;
}

export interface ScopedClarificationThread {
  public_reference: string;
  title: string;
  status: string;
  department_name: string;
  clarifications: {
    id: string;
    question: string;
    status: string;
    responses?: { id: string; response_text: string; submitted_at: string }[];
  }[];
}

export interface AdminAnnouncementItem {
  id: string;
  message_en: string;
  message_hi: string | null;
  message_mr: string | null;
  link_url: string | null;
  is_pinned: boolean;
  is_active: boolean;
  display_order: number;
  version: number;
}

export interface AgentRuntimeStatus {
  workflow_version: string;
  llm_provider: string;
  llm_model: string;
  gemini_configured: boolean;
  openai_configured: boolean;
  observability_configured: boolean;
  observability_message: string;
}

export interface AgentRunSummary {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  status: string;
  started_at: string;
}

export interface AgentRunDetail {
  id: string;
  grievance_public_reference: string | null;
  trigger_type: string;
  workflow_version: string;
  provider: string;
  model: string;
  status: string;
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
  ai_actor_log?: {
    actor: string;
    model: string;
    confidence: number;
    timestamp: string;
    reasoning: string;
  } | null;
  pipeline_flow?: {
    stage: number;
    key: string;
    title: string;
    status: string;
    confidence?: number | null;
    summary: string;
    details: string[];
  }[];
  handoff_chain?: {
    seq: number;
    from_agent: string;
    to_agent: string;
    payload_summary: string;
    decision_note: string;
    rule_ids: string[];
    confidence?: number | null;
  }[];
  observability_configured: boolean;
  trace_id: string | null;
  trace_url: string | null;
  started_at: string;
  completed_at: string | null;
  retrieval_method?: string | null;
  autonomous_action_outcome?: string | null;
  executed_tools?: {
    action_type: string;
    target_type: string;
    outcome: string;
    error_code?: string | null;
    executed_at: string;
  }[];
  work_orders?: {
    external_reference: string;
    mock_mode: boolean;
    status: string;
    payload_hash: string;
  }[];
  notifications_sent?: {
    event_type: string;
    channel: string;
    status: string;
  }[];
  rag_context?: {
    top_k?: number;
    retrieval_method?: string;
    embedding_model?: string;
    inbound_embedding_saved?: boolean;
    evidence_rationale?: string;
    precedent_synthesis?: {
      total_retrieved: number;
      resolved_count: number;
      human_reviewed_count: number;
      avg_resolution_days: number | null;
      sample_resolutions: string[];
    };
  } | null;
  policy_gate?: {
    source_of_truth?: string;
    sensitive?: boolean;
    identity_hiding?: boolean;
    auto_resolution_allowed?: boolean;
    auto_close_blocked?: boolean;
    human_review_required?: boolean;
    classification_confidence?: number;
    confidence_threshold?: number;
    confidence_passed?: boolean;
    decision?: string;
    rule_ids?: string[];
  } | null;
  delay_forecast?: {
    advisory_priority: string;
    breach_risk_forecast: string;
    breach_probability: number;
    estimated_delay_days: number;
    official_sla_days: number;
    open_queue_count: number;
    active_staff_count: number;
    avg_resolution_hours: number;
    history_avg_resolution_days?: number | null;
    history_sla_breach_rate?: number;
    chronic_recurrence_detected?: boolean;
    recurrence_count?: number;
    forecast_factors: string[];
  } | null;
  steps: {
    sequence_no: number;
    step_name: string;
    agent_name: string;
    status: string;
    confidence: number | null;
    output: Record<string, unknown> | null;
  }[];
  rag_retrievals: {
    source_record_id: string;
    source_dataset: string;
    rank: number;
    similarity_score: number;
    evidence_summary: string | null;
  }[];
  recommendations: {
    recommendation_type: string;
    proposed_value: string | null;
    rationale_summary: string;
    policy_rule_ref: string | null;
    review_state: string;
  }[];
  duplicate_candidates_count: number;
}

export interface TechHealthItem {
  name: string;
  status: string;
  detail: string;
}

export interface MainTechHealthSnapshot {
  components: TechHealthItem[];
  observability_configured: boolean;
  observability_message: string;
  release_info: {
    app_version: string;
    schema_version: string;
    app_profile: string;
    app_env: string;
  };
}

export interface ManagedLocalAdminItem {
  id: string;
  display_name: string;
  email: string;
  account_status: "ACTIVE" | "BLOCKED" | "DEACTIVATED";
  is_lead: boolean;
}

export interface ManagedGlobalUserItem {
  id: string;
  display_name: string;
  email: string;
  role_code: string;
  account_status: string;
  email_verified: boolean;
  override_count: number;
}

export interface AuditEventItem {
  id: string;
  actor_type: string;
  action: string;
  entity_type: string;
  entity_id: string;
  outcome: string;
  correlation_id: string | null;
  occurred_at: string;
}

function makeOpsIdempotencyKey(prefix = "jm-ops"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Validates optional announcement ticker links client-side (mirrors FastAPI `_sanitize_ticker_url`).
 * Allows ONLY safe internal paths starting with `/` (not `//`) or `https://` URLs with a valid host.
 */
export function validateTickerLinkUrl(raw: string): { ok: boolean; normalized: string | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, normalized: null };
  if (/\s/.test(trimmed)) {
    return { ok: false, normalized: null, error: "Link cannot contain spaces." };
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return { ok: true, normalized: trimmed };
  }
  if (trimmed.startsWith("https://")) {
    const rest = trimmed.slice("https://".length);
    if (rest.length > 0 && !rest.includes("@") && !rest.startsWith("/")) {
      return { ok: true, normalized: trimmed };
    }
    return { ok: false, normalized: null, error: "Enter a valid https:// host without user info." };
  }
  return { ok: false, normalized: null, error: "Link must start with / or https://." };
}

/**
 * Phase M9 Staff Operations Service (`MOB-14` Tabs 2–4 & `MOB-15`):
 * - Review / Incidents (HITL pending review, duplicate candidates, SLA escalations)
 * - Scoped Clarifications (officer-initiated request ↔ citizen response only; never free chat)
 * - Self-service Updates Ticker CRUD (APR-050: state_admin & developer_main_admin only)
 * - 8-Node AI Agent Trace Inspector (zero hidden CoT; zero fabricated Langfuse links)
 * - Scoped Account Management, Tech Health & Audit Events
 */
export const staffOpsService = {
  async fetchHitlReviewQueue(signal?: AbortSignal) {
    return staffService.fetchQueue({ status: "PENDING_OFFICER_REVIEW", signal });
  },

  async fetchDuplicateCandidates(signal?: AbortSignal) {
    return apiRequest<{ items: DuplicateCandidateItem[]; total: number }>(
      JANMITRA_API_PATHS.officerDuplicateCandidates,
      { signal },
    );
  },

  async linkDuplicateToIncident(candidateId: string) {
    NetworkService.requireOnline("link incident");
    return apiRequest<{
      incident_reference: string;
      linked_public_references: string[];
      review_state: string;
    }>(JANMITRA_API_PATHS.officerDuplicateLink(candidateId), {
      method: "POST",
      idempotencyKey: makeOpsIdempotencyKey("jm-inc"),
    });
  },

  async dismissDuplicateCandidate(candidateId: string) {
    NetworkService.requireOnline("dismiss duplicate");
    return apiRequest<{ id: string; review_state: string }>(
      JANMITRA_API_PATHS.officerDuplicateDismiss(candidateId),
      { method: "POST" },
    );
  },

  async fetchIncidentGroups(signal?: AbortSignal) {
    return apiRequest<{ items: IncidentGroupItem[]; total: number }>(
      JANMITRA_API_PATHS.officerIncidents,
      { signal },
    );
  },

  async notifyIncidentGroup(incidentRef: string, message: string) {
    NetworkService.requireOnline("notify citizens");
    return apiRequest<{ notified_count: number; notified_references: string[] }>(
      JANMITRA_API_PATHS.officerIncidentNotify(incidentRef),
      { method: "POST", body: { message } },
    );
  },

  async fetchEscalations(signal?: AbortSignal) {
    return apiRequest<{ items: EscalationItem[]; total: number }>(
      JANMITRA_API_PATHS.stateEscalations,
      { signal },
    );
  },

  async acknowledgeEscalation(escalationId: string) {
    NetworkService.requireOnline("acknowledge escalation");
    return apiRequest<{ id: string; status: string }>(
      `${JANMITRA_API_PATHS.stateEscalations}/${encodeURIComponent(escalationId)}/acknowledge`,
      { method: "POST", idempotencyKey: makeOpsIdempotencyKey("jm-esc") },
    );
  },

  async runSlaEscalations() {
    NetworkService.requireOnline("run SLA escalation check");
    return apiRequest<Record<string, unknown>>("/api/v1/admin/sla/run-escalations", {
      method: "POST",
      idempotencyKey: makeOpsIdempotencyKey("jm-sla"),
    });
  },

  /** Loads strictly scoped officer-initiated clarification threads from the staff queue. */
  async fetchClarificationThreads(signal?: AbortSignal): Promise<ScopedClarificationThread[]> {
    const queueRes = await apiRequest<{ items: StaffQueueItem[]; total: number }>(
      `${JANMITRA_API_PATHS.officerQueue}?page_size=15`,
      { signal },
    );
    const items = (queueRes.data?.items ?? []).slice(0, 12);
    const results = await Promise.allSettled(
      items.map((item) => staffService.fetchCaseDetail(item.public_reference)),
    );
    const threads: ScopedClarificationThread[] = [];
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.data && r.value.data.clarifications.length > 0) {
        const d = r.value.data;
        threads.push({
          public_reference: d.public_reference,
          title: d.title,
          status: d.status,
          department_name: d.department_name,
          clarifications: d.clarifications,
        });
      }
    }
    return threads;
  },

  // --- Announcements Ticker CRUD (APR-050: state_admin & developer_main_admin) ---
  async fetchAdminAnnouncements(signal?: AbortSignal) {
    return apiRequest<{ items: AdminAnnouncementItem[]; total: number }>(
      JANMITRA_API_PATHS.adminAnnouncements,
      { signal },
    );
  },

  async createAnnouncement(payload: {
    message_en: string;
    message_hi?: string | null;
    message_mr?: string | null;
    link_url?: string | null;
    is_pinned: boolean;
    is_active: boolean;
    display_order: number;
  }) {
    NetworkService.requireOnline("publish ticker announcement");
    return apiRequest<{ id: string; message_en: string; version: number }>(
      JANMITRA_API_PATHS.adminAnnouncements,
      { method: "POST", body: payload, idempotencyKey: makeOpsIdempotencyKey("jm-ann") },
    );
  },

  async updateAnnouncement(
    id: string,
    payload: {
      message_en?: string;
      message_hi?: string | null;
      message_mr?: string | null;
      link_url?: string | null;
      is_pinned?: boolean;
      is_active?: boolean;
      display_order?: number;
      expected_version: number;
    },
  ) {
    NetworkService.requireOnline("update ticker announcement");
    return apiRequest<{ id: string; is_active: boolean; version: number }>(
      `${JANMITRA_API_PATHS.adminAnnouncements}/${encodeURIComponent(id)}`,
      { method: "PATCH", body: payload, idempotencyKey: makeOpsIdempotencyKey("jm-ann") },
    );
  },

  async deleteAnnouncement(id: string) {
    NetworkService.requireOnline("delete ticker announcement");
    return apiRequest<{ deleted: boolean; id: string }>(
      `${JANMITRA_API_PATHS.adminAnnouncements}/${encodeURIComponent(id)}`,
      { method: "DELETE", idempotencyKey: makeOpsIdempotencyKey("jm-ann") },
    );
  },

  // --- Agent Trace Inspector (8-node, zero hidden CoT) ---
  async fetchAgentsStatus(signal?: AbortSignal) {
    return apiRequest<AgentRuntimeStatus>(JANMITRA_API_PATHS.agentsStatus, { signal });
  },

  async fetchAgentRuns(signal?: AbortSignal) {
    return apiRequest<{ items: AgentRunSummary[]; total: number }>(
      JANMITRA_API_PATHS.agentsRuns,
      { signal },
    );
  },

  async fetchAgentRunDetail(runId: string, signal?: AbortSignal) {
    return apiRequest<AgentRunDetail>(JANMITRA_API_PATHS.agentRun(runId), { signal });
  },

  // --- Health & Audit ---
  async probePublicHealth() {
    return apiRequest<Record<string, unknown>>(JANMITRA_API_PATHS.health, {
      skipAuth: true,
      timeoutMs: 12_000,
    });
  },

  async fetchMainTechHealth(signal?: AbortSignal) {
    return apiRequest<MainTechHealthSnapshot>(JANMITRA_API_PATHS.mainTechHealth, { signal });
  },

  async fetchAuditEvents(signal?: AbortSignal) {
    return apiRequest<{ items: AuditEventItem[]; total: number }>("/api/v1/admin/audit-events", {
      signal,
    });
  },

  // --- Scoped Account Management ---
  async fetchLocalAdmins(signal?: AbortSignal) {
    return apiRequest<{ items: ManagedLocalAdminItem[]; total: number }>(
      JANMITRA_API_PATHS.stateLocalAdmins,
      { signal },
    );
  },

  async updateLocalAdminStatus(
    userId: string,
    account_status: "ACTIVE" | "BLOCKED" | "DEACTIVATED",
  ) {
    NetworkService.requireOnline("update local admin status");
    return apiRequest<{ id: string; account_status: string }>(
      `${JANMITRA_API_PATHS.stateLocalAdmins}/${encodeURIComponent(userId)}/status`,
      {
        method: "PATCH",
        body: { account_status },
        idempotencyKey: makeOpsIdempotencyKey("jm-acct"),
      },
    );
  },

  async fetchGlobalUsers(signal?: AbortSignal) {
    return apiRequest<{ items: ManagedGlobalUserItem[]; total: number }>(
      "/api/v1/admin/main/users",
      { signal },
    );
  },
};
