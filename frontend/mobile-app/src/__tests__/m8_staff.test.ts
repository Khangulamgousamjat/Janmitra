import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async () => "tok-staff-test"),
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

import { NetworkService, OfflineGuardError } from "../services/networkService";
import { staffService } from "../services/staffService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Phase M8 Staff Workspace & Case Actions", () => {
  beforeEach(() => {
    netState.isConnected = true;
    netState.isInternetReachable = true;
    vi.restoreAllMocks();
  });

  it("routes fetchDashboardForRole to the exact role-scoped endpoint", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        status: "success",
        message: "ok",
        data: { role: "mock", permissions: [], kpis: { total: 1 } },
        error_code: null,
        metadata: { timestamp: "", correlation_id: "c-dash" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await staffService.fetchDashboardForRole("district_municipal_admin");
    await staffService.fetchDashboardForRole("state_admin");
    await staffService.fetchDashboardForRole("developer_main_admin");

    const urls = fetchMock.mock.calls.map((c) => c[0] as string);
    expect(urls[0]).toContain("/api/v1/officer/dashboard");
    expect(urls[1]).toContain("/api/v1/admin/state/overview");
    expect(urls[2]).toContain("/api/v1/admin/main/overview");
  });

  it("forwards search, status query params, and AbortSignal on fetchQueue", async () => {
    const controller = new AbortController();
    let abortedInFlight = false;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      controller.abort();
      abortedInFlight = Boolean(init?.signal?.aborted);
      return jsonResponse({
        status: "success",
        message: "ok",
        data: { items: [], total: 0 },
        error_code: null,
        metadata: { timestamp: "", correlation_id: "c-queue" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await staffService.fetchQueue({
      search: "water leak",
      status: "IN_PROGRESS",
      signal: controller.signal,
    });

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/officer/queue");
    expect(url).toContain("search=water+leak");
    expect(url).toContain("status=IN_PROGRESS");
    expect(abortedInFlight).toBe(true);
  });

  it("blocks performAction when offline with OfflineGuardError", async () => {
    netState.isConnected = false;
    netState.isInternetReachable = false;
    await NetworkService.probeNetwork();

    await expect(
      staffService.performAction("GRV-2026-A1", {
        action: "START_REVIEW",
        reason: "Checking evidence",
        expected_version: 1,
      }),
    ).rejects.toBeInstanceOf(OfflineGuardError);

    // Restore online flag in NetworkService cache
    netState.isConnected = true;
    netState.isInternetReachable = true;
    await NetworkService.probeNetwork();
  });

  it("sends Idempotency-Key and surfaces isConflict on HTTP 409", async () => {
    netState.isConnected = true;
    netState.isInternetReachable = true;
    await NetworkService.probeNetwork();

    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          status: "error",
          message: "Version conflict: reload the latest case state.",
          data: null,
          error_code: "VERSION_CONFLICT",
          metadata: { timestamp: "", correlation_id: "c-409" },
        },
        409,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      staffService.performAction(" grv-2026-a1b2 ", {
        action: "RESOLVE",
        reason: "Fixed main pipe",
        expected_version: 2,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      isConflict: true,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(url).toContain("/api/v1/grievances/GRV-2026-A1B2/actions");
    expect(headers["Idempotency-Key"]).toMatch(/^jm-stf-/);
  });

  it("forces assignment_type PRIMARY and sends Idempotency-Key on assignPrimaryOwner", async () => {
    netState.isConnected = true;
    netState.isInternetReachable = true;
    await NetworkService.probeNetwork();

    const fetchMock = vi.fn(async () =>
      jsonResponse({
        status: "success",
        message: "Assigned",
        data: { assigned: true },
        error_code: null,
        metadata: { timestamp: "", correlation_id: "c-assign" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await staffService.assignPrimaryOwner("grv-2026-c9", {
      assignee_user_id: "usr-off-7",
      reason: "Assigning ward engineer",
      expected_version: 3,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(url).toContain("/api/v1/grievances/GRV-2026-C9/assign");
    expect(headers["Idempotency-Key"]).toMatch(/^jm-stf-/);
    expect(body).toEqual({
      assignee_user_id: "usr-off-7",
      reason: "Assigning ward engineer",
      expected_version: 3,
      assignment_type: "PRIMARY",
    });
  });
});
