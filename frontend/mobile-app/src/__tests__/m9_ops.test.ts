import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async () => "tok-ops-test"),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}));

const netState = { isConnected: true, isInternetReachable: true };

vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: vi.fn(() => () => {}),
    fetch: vi.fn(async () => ({ ...netState })),
  },
}));

import { ASYNC_STORAGE_ALLOWLIST } from "@janmitra/shared";
import { NetworkService, OfflineGuardError } from "../services/networkService";
import { staffOpsService, validateTickerLinkUrl } from "../services/staffOpsService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Phase M9 Staff Review, Clarifications, Ticker & Agent Trace", () => {
  beforeEach(() => {
    netState.isConnected = true;
    netState.isInternetReachable = true;
    vi.restoreAllMocks();
  });

  it("validates ticker links identically to FastAPI (allows / and https://, rejects unsafe schemes)", () => {
    expect(validateTickerLinkUrl("")).toEqual({ ok: true, normalized: null });
    expect(validateTickerLinkUrl("/notices/water")).toEqual({ ok: true, normalized: "/notices/water" });
    expect(validateTickerLinkUrl("https://janmitra-gk.vercel.app/help")).toEqual({
      ok: true,
      normalized: "https://janmitra-gk.vercel.app/help",
    });
    expect(validateTickerLinkUrl("javascript:alert(1)").ok).toBe(false);
    expect(validateTickerLinkUrl("//evil.example/path").ok).toBe(false);
    expect(validateTickerLinkUrl("http://insecure.example").ok).toBe(false);
    expect(validateTickerLinkUrl("https://user@host.example").ok).toBe(false);
    expect(validateTickerLinkUrl("/bad path").ok).toBe(false);
  });

  it("blocks createAnnouncement when offline with OfflineGuardError", async () => {
    netState.isConnected = false;
    netState.isInternetReachable = false;
    await NetworkService.probeNetwork();

    await expect(
      staffOpsService.createAnnouncement({
        message_en: "Scheduled maintenance tonight",
        is_pinned: false,
        is_active: true,
        display_order: 1,
      }),
    ).rejects.toBeInstanceOf(OfflineGuardError);

    netState.isConnected = true;
    netState.isInternetReachable = true;
    await NetworkService.probeNetwork();
  });

  it("sends expected_version & Idempotency-Key on updateAnnouncement and flags 409 conflict", async () => {
    netState.isConnected = true;
    netState.isInternetReachable = true;
    await NetworkService.probeNetwork();

    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          status: "error",
          message: "Announcement updated elsewhere. Reload the latest version.",
          data: null,
          error_code: "CONFLICT",
          metadata: { timestamp: "", correlation_id: "c-ann-409" },
        },
        409,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      staffOpsService.updateAnnouncement("ann-123", {
        message_en: "Updated office hours",
        expected_version: 2,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      isConflict: true,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(url).toContain("/api/v1/admin/announcements/ann-123");
    expect(init.method).toBe("PATCH");
    expect(headers["Idempotency-Key"]).toMatch(/^jm-ann-/);
    expect(body.expected_version).toBe(2);
  });

  it("sends Idempotency-Key on acknowledgeEscalation", async () => {
    netState.isConnected = true;
    netState.isInternetReachable = true;
    await NetworkService.probeNetwork();

    const fetchMock = vi.fn(async () =>
      jsonResponse({
        status: "success",
        message: "Escalation acknowledged.",
        data: { id: "esc-77", status: "ACKNOWLEDGED" },
        error_code: null,
        metadata: { timestamp: "", correlation_id: "c-esc" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await staffOpsService.acknowledgeEscalation("esc-77");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(url).toContain("/api/v1/admin/state/escalations/esc-77/acknowledge");
    expect(init.method).toBe("POST");
    expect(headers["Idempotency-Key"]).toMatch(/^jm-esc-/);
  });

  it("maps agent run trace cleanly with null trace_url when observability is unconfigured", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        status: "success",
        message: "Agent run trace loaded.",
        data: {
          id: "run-9",
          grievance_public_reference: "GRV-2026-Z1",
          trigger_type: "MANUAL",
          workflow_version: "langgraph-8node-v1",
          provider: "gemini",
          model: "gemini-4-hydrogen",
          status: "COMPLETED",
          observability_configured: false,
          trace_id: null,
          trace_url: null,
          started_at: "2026-12-26T12:00:00Z",
          completed_at: "2026-12-26T12:00:02Z",
          steps: [],
          rag_retrievals: [],
          recommendations: [],
          duplicate_candidates_count: 1,
        },
        error_code: null,
        metadata: { timestamp: "", correlation_id: "c-run" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await staffOpsService.fetchAgentRunDetail("run-9");
    expect(res.data?.observability_configured).toBe(false);
    expect(res.data?.trace_url).toBeNull();
    expect(res.data?.duplicate_candidates_count).toBe(1);
  });

  it("keeps the staff tutorial persistence key inside the strict AsyncStorage allowlist", () => {
    expect(ASYNC_STORAGE_ALLOWLIST).toContain("janmitra_tutorial_completed_v1");
  });
});
