import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();
const requestPermMock = vi.fn(async () => ({ status: "granted" }));
const getPermMock = vi.fn(async () => ({ status: "undetermined" }));
const getTokenMock = vi.fn(async () => ({ data: "ExponentPushToken[test-abc123]" }));

vi.mock("react-native", () => ({
  Platform: { OS: "android" },
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (k: string) => storage.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => {
      storage.set(k, v);
    }),
    removeItem: vi.fn(async (k: string) => {
      storage.delete(k);
    }),
  },
}));

vi.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(async () => {}),
  getPermissionsAsync: () => getPermMock(),
  requestPermissionsAsync: () => requestPermMock(),
  getExpoPushTokenAsync: () => getTokenMock(),
}));

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async () => "tok-staff-push"),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}));

vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: vi.fn(() => () => {}),
    fetch: vi.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  },
}));

import { ASYNC_STORAGE_ALLOWLIST } from "@janmitra/shared";
import { NetworkService } from "../services/networkService";
import {
  buildSafeDeepLinkUri,
  isStaffPushEligible,
  PUSH_DEVICE_STORAGE_KEY,
  pushNotificationService,
  resolveStaffDeepLink,
} from "../services/pushNotificationService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Phase M10 Staff Push Notifications & Deep-Link Security", () => {
  beforeEach(async () => {
    storage.clear();
    requestPermMock.mockClear();
    getPermMock.mockClear();
    getTokenMock.mockClear();
    vi.restoreAllMocks();
    await NetworkService.probeNetwork();
  });

  it("blocks routine push permission prompts for citizens and guests (v5.5)", async () => {
    expect(isStaffPushEligible("citizen")).toBe(false);
    expect(isStaffPushEligible(null)).toBe(false);
    expect(isStaffPushEligible("district_municipal_admin")).toBe(true);
    expect(isStaffPushEligible("state_admin")).toBe(true);
    expect(isStaffPushEligible("developer_main_admin")).toBe(true);

    const res = await pushNotificationService.registerForStaff("citizen");
    expect(res.status).toBe("SKIPPED_NON_STAFF");
    expect(requestPermMock).not.toHaveBeenCalled();
    expect(getTokenMock).not.toHaveBeenCalled();
  });

  it("registers staff device token via FastAPI and deregisters cleanly on Sign Out", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return jsonResponse({
          status: "success",
          message: "registered",
          data: { device_id: "dev-99" },
          error_code: null,
          metadata: { timestamp: "", correlation_id: "c-dev" },
        });
      }
      return jsonResponse({
        status: "success",
        message: "deleted",
        data: { deleted: true },
        error_code: null,
        metadata: { timestamp: "", correlation_id: "c-del" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const reg = await pushNotificationService.registerForStaff("district_municipal_admin");
    expect(reg.status).toBe("REGISTERED");
    expect(storage.get(PUSH_DEVICE_STORAGE_KEY)).toBe("dev-99");
    expect(ASYNC_STORAGE_ALLOWLIST).toContain(PUSH_DEVICE_STORAGE_KEY);

    const [postUrl, postInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const postHeaders = postInit.headers as Record<string, string>;
    expect(postUrl).toContain("/api/v1/staff/devices");
    expect(postHeaders["Idempotency-Key"]).toMatch(/^jm-dev-/);

    await pushNotificationService.deregisterOnSignOut();
    const [delUrl, delInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(delUrl).toContain("/api/v1/staff/devices/dev-99");
    expect(delInit.method).toBe("DELETE");
    expect(storage.get(PUSH_DEVICE_STORAGE_KEY)).toBeUndefined();
  });

  it("degrades honestly to BACKEND_PENDING when /staff/devices returns 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            status: "error",
            message: "Not found",
            data: null,
            error_code: "NOT_FOUND",
            metadata: { timestamp: "", correlation_id: "c-404" },
          },
          404,
        ),
      ),
    );

    const reg = await pushNotificationService.registerForStaff("state_admin");
    expect(reg.status).toBe("BACKEND_PENDING");
    expect(reg.deviceId).toBeNull();
  });

  it("routes ONLY allowlisted staff alert categories and rejects PII or injection payloads", () => {
    const assignment = resolveStaffDeepLink({
      event_type: "ASSIGNMENT",
      public_reference: " grv-2026-ab12 ",
    });
    expect(assignment).toEqual({
      category: "ASSIGNMENT",
      targetTab: 1,
      publicRef: "GRV-2026-AB12",
    });
    expect(buildSafeDeepLinkUri(assignment!)).toBe("janmitra://staff/assignment?ref=GRV-2026-AB12");

    expect(
      resolveStaffDeepLink({ event_type: "SLA_ESCALATION", public_reference: "GRV-2026-E9" })
        ?.targetTab,
    ).toBe(2);
    expect(
      resolveStaffDeepLink({ event_type: "CLARIFICATION_REPLY", public_reference: "GRV-2026-C3" })
        ?.targetTab,
    ).toBe(3);

    // Reject unknown events, PII fields & malformed references
    expect(resolveStaffDeepLink({ event_type: "ROUTINE_STATUS", public_reference: "GRV-1" })).toBeNull();
    expect(
      resolveStaffDeepLink({ event_type: "ASSIGNMENT", public_reference: "GRV-1", phone: "9999999999" }),
    ).toBeNull();
    expect(
      resolveStaffDeepLink({ event_type: "ASSIGNMENT", public_reference: "GRV-1", email: "a@b.com" }),
    ).toBeNull();
    expect(
      resolveStaffDeepLink({ event_type: "ASSIGNMENT", public_reference: "https://evil.example" }),
    ).toBeNull();
    expect(
      resolveStaffDeepLink({ event_type: "ASSIGNMENT", public_reference: "../../etc/passwd" }),
    ).toBeNull();
  });
});
