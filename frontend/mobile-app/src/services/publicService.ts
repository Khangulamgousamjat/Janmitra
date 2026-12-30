import { JANMITRA_API_PATHS, type LocaleCode } from "@janmitra/shared";
import type { TickerAnnouncement } from "@/components/brand/UpdatesTickerBar";
import { apiRequest } from "@/services/apiClient";

export interface PublicAnnouncementRecord {
  id: string;
  message_en: string;
  message_hi?: string | null;
  message_mr?: string | null;
  link_url?: string | null;
}

export interface PublicLeadershipSlot {
  slot_key: string;
  office_en: string;
  leader_name: string;
  organization_en: string;
  portrait_asset_path: string;
  display_order: number;
  authorised_for_prod: boolean;
}

export interface PortalConfigResponse {
  assets: {
    asset_key: string;
    asset_path: string;
    alt_text_en: string;
    authorised_for_prod: boolean;
  }[];
  leadership: PublicLeadershipSlot[];
  source: string;
  profile: string;
}

export const INITIAL_LEADERSHIP_SLOTS: PublicLeadershipSlot[] = [
  {
    slot_key: "pm_india",
    office_en: "Hon'ble Prime Minister of India",
    leader_name: "Shri Narendra Modi",
    organization_en: "Government of India",
    portrait_asset_path: "/assets/brand/leader-pm-india.jpg",
    display_order: 1,
    authorised_for_prod: true,
  },
  {
    slot_key: "cm_maharashtra",
    office_en: "Hon'ble Chief Minister of Maharashtra",
    leader_name: "Shri Devendra Fadnavis",
    organization_en: "Government of Maharashtra",
    portrait_asset_path: "/assets/brand/leader-cm-maharashtra.jpg",
    display_order: 2,
    authorised_for_prod: true,
  },
];

export const FALLBACK_ANNOUNCEMENTS: PublicAnnouncementRecord[] = [
  {
    id: "fallback-1",
    message_en: "Welcome to JanMitra — file grievances with photos, videos, or PDFs with zero login blockage.",
    message_hi: "जनमित्र में आपका स्वागत है — बिना लॉगिन के फोटो, वीडियो या PDF के साथ शिकायत दर्ज करें।",
    message_mr: "जनमित्रमध्ये आपले स्वागत आहे — लॉगिनशिवाय फोटो, व्हिडिओ किंवा PDF सह तक्रार नोंदवा.",
  },
  {
    id: "fallback-2",
    message_en: "Track any submitted complaint anytime using your unique Grievance ID.",
    message_hi: "अपनी शिकायत की स्थिति कभी भी यूनिक Grievance ID से ट्रैक करें।",
    message_mr: "तुमच्या तक्रारीची स्थिती कधीही Grievance ID द्वारे तपासा.",
  },
];

export function localizeAnnouncementText(
  item: PublicAnnouncementRecord,
  locale: LocaleCode,
): string {
  if (locale === "mr" && item.message_mr?.trim()) return item.message_mr.trim();
  if (locale === "hi" && item.message_hi?.trim()) return item.message_hi.trim();
  return item.message_en;
}

export function toTickerItems(
  records: PublicAnnouncementRecord[],
  locale: LocaleCode,
): TickerAnnouncement[] {
  return records
    .map((r) => ({ id: r.id, text: localizeAnnouncementText(r, locale) }))
    .filter((item) => Boolean(item.text.trim()));
}

export interface PublicTraceActorLog {
  actor: string;
  model: string;
  confidence: number;
  timestamp: string;
  reasoning: string;
}

export interface PublicTracePipelineStage {
  stage: number;
  key: string;
  title: string;
  status: string;
  confidence?: number | null;
  summary: string;
  details: string[];
}

export interface PublicTraceHandoffItem {
  seq: number;
  from_agent: string;
  to_agent: string;
  payload_summary: string;
  decision_note: string;
  rule_ids: string[];
  confidence?: number | null;
}

export interface PublicTraceRagItem {
  source_record_id: string;
  source_dataset?: string;
  rank: number;
  similarity_score: number;
  evidence_summary: string;
}

export interface PublicTraceSummary {
  id: string;
  grievance_public_reference: string | null;
  workflow_version: string;
  provider: string;
  model: string;
  status: string;
  started_at: string;
  completed_at?: string | null;
  redacted_for_privacy: boolean;
  policy_decision: string | null;
  rag_hits_count: number;
  retrieval_method: string | null;
  autonomous_action_outcome: string | null;
  trace_id: string | null;
  trace_url: string | null;
  ai_actor_log?: PublicTraceActorLog | null;
}

export interface PublicTraceDetail {
  id: string;
  grievance_public_reference: string | null;
  provider: string;
  model: string;
  status: string;
  trace_id: string | null;
  trace_url: string | null;
  observability_configured: boolean;
  redacted_for_privacy?: boolean;
  verification_disclaimer?: string;
  holistic_priority?: {
    score: number;
    level: string;
    severity_score: number;
    urgency_score: number;
    affected_population_score: number;
    rationale: string;
  } | null;
  ethics_guardrails?: {
    auto_reject_forbidden?: boolean;
    legal_liability_forbidden?: boolean;
    sensitive_auto_close_forbidden?: boolean;
    liability_cue_detected?: boolean;
  } | null;
  ai_actor_log?: PublicTraceActorLog | null;
  pipeline_flow?: PublicTracePipelineStage[];
  handoff_chain?: PublicTraceHandoffItem[];
  rag_retrievals?: PublicTraceRagItem[];
  executed_tools?: { action_type: string; outcome: string; executed_at: string }[];
  work_orders?: { external_reference: string; mock_mode: boolean; status: string }[];
  notifications_sent?: { event_type: string; channel: string; status: string }[];
}

export interface PublicTracesFeedResponse {
  items: PublicTraceSummary[];
  total: number;
  observability_configured: boolean;
  observability_message: string;
  privacy_policy: string;
}

/** Zero-app-update live sync (APR-052): fetches announcements, config & redacted public traces. */
export const publicService = {
  async fetchAnnouncements(): Promise<PublicAnnouncementRecord[]> {
    try {
      const res = await apiRequest<{ items: PublicAnnouncementRecord[]; total: number }>(
        JANMITRA_API_PATHS.publicAnnouncements,
        { skipAuth: true, requireNetwork: false, timeoutMs: 25_000 },
      );
      const items = res.data?.items ?? [];
      return items.length > 0 ? items : FALLBACK_ANNOUNCEMENTS;
    } catch {
      return FALLBACK_ANNOUNCEMENTS;
    }
  },

  async fetchPortalConfig(): Promise<PortalConfigResponse | null> {
    try {
      const res = await apiRequest<PortalConfigResponse>(JANMITRA_API_PATHS.publicPortalConfig, {
        skipAuth: true,
        requireNetwork: false,
        timeoutMs: 25_000,
      });
      return res.data ?? null;
    } catch {
      return null;
    }
  },

  async fetchPublicTraces(limit = 20): Promise<PublicTracesFeedResponse> {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 30);
    const res = await apiRequest<PublicTracesFeedResponse>(
      `/api/v1/public/traces?limit=${safeLimit}`,
      { skipAuth: true, requireNetwork: false, timeoutMs: 45_000 },
    );
    return (
      res.data ?? {
        items: [],
        total: 0,
        observability_configured: false,
        observability_message: "Observability not configured",
        privacy_policy:
          "Zero citizen PII exposed. Sensitive and identity-hidden case text is redacted.",
      }
    );
  },

  async fetchPublicTraceDetail(runId: string): Promise<PublicTraceDetail> {
    const res = await apiRequest<PublicTraceDetail>(
      `/api/v1/public/traces/${encodeURIComponent(runId)}`,
      { skipAuth: true, requireNetwork: false, timeoutMs: 45_000 },
    );
    if (!res.data) {
      throw new Error("Could not load selected trace.");
    }
    return res.data;
  },
};
