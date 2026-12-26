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

/** Zero-app-update live sync (APR-052): fetches announcements & portal config from FastAPI. */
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
};
