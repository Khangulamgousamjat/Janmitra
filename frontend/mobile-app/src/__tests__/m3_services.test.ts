import { beforeEach, describe, expect, it, vi } from "vitest";

const storeMap = new Map<string, string>();

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async (k: string) => storeMap.get(k) ?? null),
  setItemAsync: vi.fn(async (k: string, v: string) => {
    storeMap.set(k, v);
  }),
  deleteItemAsync: vi.fn(async (k: string) => {
    storeMap.delete(k);
  }),
}));

vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: vi.fn(() => () => {}),
    fetch: vi.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  },
}));

import { apiRequest, MobileApiError, setSessionExpiredHandler } from "../services/apiClient";
import { NetworkService, OfflineGuardError } from "../services/networkService";
import { sanitizeLogMeta } from "../services/safeLogger";
import { isAllowedAsyncStorageKey, secureTokenService } from "../services/secureTokenService";

describe("Phase M3 Mobile Core Services", () => {
  beforeEach(() => {
    storeMap.clear();
    vi.restoreAllMocks();
    NetworkService.setOnlineForTest(true);
    setSessionExpiredHandler(null);
  });

  it("blocks offline consequential mutations via NetworkService.requireOnline()", () => {
    NetworkService.setOnlineForTest(false);
    expect(() => NetworkService.requireOnline("submit grievance")).toThrow(OfflineGuardError);
    NetworkService.setOnlineForTest(true);
    expect(() => NetworkService.requireOnline("submit grievance")).not.toThrow();
  });

  it("clears secure token and triggers session-expired handler on 401", async () => {
    await secureTokenService.setToken("tok-abc-123");
    const onExpired = vi.fn();
    setSessionExpiredHandler(onExpired);

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "error",
              message: "Session expired.",
              error_code: "UNAUTHORIZED",
              metadata: { timestamp: "", correlation_id: "c-401" },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    await expect(apiRequest("/api/v1/auth/me")).rejects.toBeInstanceOf(MobileApiError);
    expect(secureTokenService.getCachedToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it("keeps user logged in on 403 and flags 409 conflicts", async () => {
    await secureTokenService.setToken("tok-keep-me");
    const onExpired = vi.fn();
    setSessionExpiredHandler(onExpired);

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "error",
              message: "Forbidden action.",
              error_code: "FORBIDDEN",
              metadata: { timestamp: "", correlation_id: "c-403" },
            }),
            { status: 403, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    await expect(apiRequest("/api/v1/admin/main/overview")).rejects.toThrow("Forbidden action.");
    expect(secureTokenService.getCachedToken()).toBe("tok-keep-me");
    expect(onExpired).not.toHaveBeenCalled();

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "error",
              message: "Record updated by another officer.",
              error_code: "CONFLICT",
              metadata: { timestamp: "", correlation_id: "c-409" },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    await expect(
      apiRequest("/api/v1/grievances/GRV-1/actions", { method: "POST", body: { a: 1 } }),
    ).rejects.toMatchObject({ isConflict: true, statusCode: 409 });
  });

  it("enforces strict AsyncStorage allowlist and privacy-safe log redaction", () => {
    expect(isAllowedAsyncStorageKey("janmitra_theme_v1")).toBe(true);
    expect(isAllowedAsyncStorageKey("janmitra_locale_v1")).toBe(true);
    expect(isAllowedAsyncStorageKey("janmitra_drafts_u123_v1")).toBe(true);
    expect(isAllowedAsyncStorageKey("janmitra_session_token_v1")).toBe(false);
    expect(isAllowedAsyncStorageKey("auth_otp")).toBe(false);

    const scrubbed = sanitizeLogMeta({
      authorization: "Bearer secret123",
      password: "MyPassword1!",
      note: "Contact citizen@example.com or 9876543210",
    }) as Record<string, string>;
    expect(scrubbed.authorization).toBe("[REDACTED]");
    expect(scrubbed.password).toBe("[REDACTED]");
    expect(scrubbed.note).not.toContain("citizen@example.com");
    expect(scrubbed.note).not.toContain("9876543210");
  });
});
