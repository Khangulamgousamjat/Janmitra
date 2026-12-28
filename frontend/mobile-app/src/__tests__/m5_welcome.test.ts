import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}));

vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: vi.fn(() => () => {}),
    fetch: vi.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  },
}));

import { WELCOME_COPY } from "../config/welcomeCopy";
import {
  FALLBACK_ANNOUNCEMENTS,
  INITIAL_LEADERSHIP_SLOTS,
  publicService,
  toTickerItems,
} from "../services/publicService";

describe("Phase M5 Mobile Welcome & Live Sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("provides complete en/hi/mr citizen-only copy with guest chat & live traces links", () => {
    for (const locale of ["en", "hi", "mr"] as const) {
      expect(WELCOME_COPY[locale].guestTitle.length).toBeGreaterThan(5);
      expect(WELCOME_COPY[locale].guestBadge.length).toBeGreaterThan(5);
      expect(WELCOME_COPY[locale].chatCta.length).toBeGreaterThan(5);
      expect(WELCOME_COPY[locale].liveTracesLink.length).toBeGreaterThan(3);
      expect(WELCOME_COPY[locale].footerLinks).toHaveLength(5);
      expect("staffLink" in WELCOME_COPY[locale]).toBe(false);
    }
  });

  it("loads public redacted AI traces without authentication", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: "success",
            message: "ok",
            data: {
              items: [
                {
                  id: "run-1",
                  grievance_public_reference: "GRV-2026-PUB1",
                  workflow_version: "v2",
                  provider: "deterministic_fallback",
                  model: "rule-engine-v1",
                  status: "COMPLETED",
                  started_at: "2026-12-28T00:00:00Z",
                  redacted_for_privacy: true,
                  policy_decision: "HUMAN_REVIEW",
                  rag_hits_count: 5,
                  retrieval_method: "vector",
                  autonomous_action_outcome: "PROPOSED_SAFE",
                  trace_id: null,
                  trace_url: null,
                },
              ],
              total: 1,
              observability_configured: false,
              observability_message: "Observability not configured",
              privacy_policy: "Zero citizen PII exposed.",
            },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c-tr" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const feed = await publicService.fetchPublicTraces(20);
    expect(feed.items[0]?.grievance_public_reference).toBe("GRV-2026-PUB1");
    expect(feed.items[0]?.redacted_for_privacy).toBe(true);
    const calledHeaders = (fetchMock.mock.calls[0] as [string, RequestInit])[1]
      .headers as Record<string, string>;
    expect(calledHeaders.Authorization).toBeUndefined();
  });

  it("ships Tiranga PM & CM leadership defaults and localizes announcements cleanly", () => {
    expect(INITIAL_LEADERSHIP_SLOTS).toHaveLength(2);
    expect(INITIAL_LEADERSHIP_SLOTS[0]?.leader_name).toBe("Shri Narendra Modi");
    expect(INITIAL_LEADERSHIP_SLOTS[1]?.leader_name).toBe("Shri Devendra Fadnavis");

    const mrItems = toTickerItems(FALLBACK_ANNOUNCEMENTS, "mr");
    expect(mrItems[0]?.text).toContain("जनमित्रमध्ये");
    const hiItems = toTickerItems(FALLBACK_ANNOUNCEMENTS, "hi");
    expect(hiItems[0]?.text).toContain("जनमित्र में");
  });

  it("falls back cleanly when live announcements API is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    const items = await publicService.fetchAnnouncements();
    expect(items).toEqual(FALLBACK_ANNOUNCEMENTS);
  });

  it("loads live announcements payload from FastAPI when reachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "success",
              message: "ok",
              data: {
                items: [{ id: "live-1", message_en: "Portal maintenance Sunday 2 AM" }],
                total: 1,
              },
              error_code: null,
              metadata: { timestamp: "", correlation_id: "c-ann" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );
    const items = await publicService.fetchAnnouncements();
    expect(items[0]?.id).toBe("live-1");
    expect(items[0]?.message_en).toContain("maintenance");
  });
});
