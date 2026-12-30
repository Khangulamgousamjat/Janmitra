import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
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

const PUBLIC_CACHE_TTL_MS = 300_000;
const PUBLIC_TIMEOUT_MS = 12_000;

function mapAnnouncements(items: RawAnnouncement[] | undefined): TickerAnnouncement[] {
  return (items ?? []).map((item) => ({
    id: item.id,
    messageEn: item.message_en,
    messageHi: item.message_hi,
    messageMr: item.message_mr,
    linkUrl: item.link_url,
  }));
}

export function peekCachedPublicDepartments(): PublicDepartment[] | null {
  const cached = peekApiCache<{ items: PublicDepartment[]; total: number; source: string }>(
    JANMITRA_API_PATHS.publicDepartments,
  );
  return cached?.data?.items ?? null;
}

export function peekCachedPublicAnnouncements(): TickerAnnouncement[] | null {
  const cached = peekApiCache<{ items: RawAnnouncement[]; total: number }>(
    JANMITRA_API_PATHS.publicAnnouncements,
  );
  return cached?.data?.items?.length ? mapAnnouncements(cached.data.items) : null;
}

export function peekCachedPublicPortalConfig(): PortalConfigPayload | null {
  return peekApiCache<PortalConfigPayload>("/api/v1/public/portal-config")?.data ?? null;
}

export async function fetchPublicDepartments(signal?: AbortSignal): Promise<PublicDepartment[]> {
  const res = await apiRequest<{ items: PublicDepartment[]; total: number; source: string }>(
    JANMITRA_API_PATHS.publicDepartments,
    { timeoutMs: PUBLIC_TIMEOUT_MS, cacheTtlMs: PUBLIC_CACHE_TTL_MS, signal },
  );
  return res.data?.items ?? [];
}

export async function fetchPublicAnnouncements(signal?: AbortSignal): Promise<TickerAnnouncement[]> {
  const res = await apiRequest<{ items: RawAnnouncement[]; total: number }>(
    JANMITRA_API_PATHS.publicAnnouncements,
    { timeoutMs: PUBLIC_TIMEOUT_MS, cacheTtlMs: PUBLIC_CACHE_TTL_MS, signal },
  );
  return mapAnnouncements(res.data?.items);
}

export async function fetchPublicPortalConfig(
  signal?: AbortSignal,
): Promise<PortalConfigPayload | null> {
  const res = await apiRequest<PortalConfigPayload>("/api/v1/public/portal-config", {
    timeoutMs: PUBLIC_TIMEOUT_MS,
    cacheTtlMs: PUBLIC_CACHE_TTL_MS,
    signal,
  });
  return res.data;
}
