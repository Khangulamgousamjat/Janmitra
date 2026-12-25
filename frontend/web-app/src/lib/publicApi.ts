import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { apiRequest } from "@/lib/apiClient";
import type { TickerAnnouncement } from "@/components/brand/UpdatesTickerBar";

export interface PublicDepartment {
  department_id: string;
  name: string;
  service_scope: string;
  jurisdiction_type: string;
  is_mock_data: boolean;
}

export interface PublicLeadershipItem {
  slot_key: string;
  office_en: string;
  leader_name: string;
  organization_en: string;
  portrait_asset_path: string;
  display_order: number;
  authorised_for_prod: boolean;
}

export interface PublicAssetItem {
  asset_key: string;
  asset_path: string;
  alt_text_en: string;
  authorised_for_prod: boolean;
}

export interface PortalConfigPayload {
  assets: PublicAssetItem[];
  leadership: PublicLeadershipItem[];
  source: string;
  profile: string;
}

interface RawAnnouncement {
  id: string;
  message_en: string;
  message_hi?: string | null;
  message_mr?: string | null;
  link_url?: string | null;
}

export async function fetchPublicDepartments(): Promise<PublicDepartment[]> {
  const res = await apiRequest<{ items: PublicDepartment[]; total: number; source: string }>(
    JANMITRA_API_PATHS.publicDepartments,
    { timeoutMs: 45_000 },
  );
  return res.data?.items ?? [];
}

export async function fetchPublicAnnouncements(): Promise<TickerAnnouncement[]> {
  const res = await apiRequest<{ items: RawAnnouncement[]; total: number }>(
    JANMITRA_API_PATHS.publicAnnouncements,
    { timeoutMs: 45_000 },
  );
  return (res.data?.items ?? []).map((item) => ({
    id: item.id,
    messageEn: item.message_en,
    messageHi: item.message_hi,
    messageMr: item.message_mr,
    linkUrl: item.link_url,
  }));
}

export async function fetchPublicPortalConfig(): Promise<PortalConfigPayload | null> {
  const res = await apiRequest<PortalConfigPayload>("/api/v1/public/portal-config", {
    timeoutMs: 45_000,
  });
  return res.data;
}
