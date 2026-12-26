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

import { setSessionExpiredHandler } from "../services/apiClient";
import { authService } from "../services/authService";
import { NetworkService, OfflineGuardError } from "../services/networkService";
import { secureTokenService } from "../services/secureTokenService";

describe("Phase M4 Mobile Auth Service", () => {
  beforeEach(() => {
    storeMap.clear();
    vi.restoreAllMocks();
    NetworkService.setOnlineForTest(true);
    setSessionExpiredHandler(null);
  });

  it("uses skipAuth on login so wrong password (401) never fires SessionExpiredDialog", async () => {
    const onExpired = vi.fn();
    setSessionExpiredHandler(onExpired);

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "error",
              message: "Invalid credentials. Please check your details and try again.",
              error_code: "UNAUTHORIZED",
              metadata: { timestamp: "", correlation_id: "c-bad-pw" },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    await expect(
      authService.loginWithPassword({
        identifier: "citizen@example.com",
        password: "  wrong  ",
        door: "citizen",
      }),
    ).rejects.toThrow("Invalid credentials");
    expect(onExpired).not.toHaveBeenCalled();
  });

  it("stores session token in SecureStore on Citizen login & Staff MFA, clears on logout", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/auth/login")) {
        return new Response(
          JSON.stringify({
            status: "success",
            message: "Signed in",
            data: {
              mfa_required: false,
              session_token: "cit-bearer-tok",
              token_type: "bearer",
              user: { id: "u1", display_name: "Asha", role: "citizen" },
            },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c1" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/auth/verify-otp")) {
        return new Response(
          JSON.stringify({
            status: "success",
            message: "MFA ok",
            data: {
              verified: true,
              purpose: "STAFF_LOGIN_MFA",
              session_token: "staff-bearer-tok",
              token_type: "bearer",
              user: { id: "u2", display_name: "Admin", role: "developer_main_admin" },
            },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c2" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          status: "success",
          message: "Signed out",
          data: { logged_out: true },
          error_code: null,
          metadata: { timestamp: "", correlation_id: "c3" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await authService.loginWithPassword({
      identifier: "asha@example.com",
      password: "  PreserveSpaces1!  ",
      door: "citizen",
    });
    // Password must NEVER be trimmed!
    const loginBody = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(loginBody.password).toBe("  PreserveSpaces1!  ");
    expect(secureTokenService.getCachedToken()).toBe("cit-bearer-tok");

    await authService.verifyOtp({
      email: "admin@gov.in",
      purpose: "STAFF_LOGIN_MFA",
      otp: "123456",
    });
    expect(secureTokenService.getCachedToken()).toBe("staff-bearer-tok");

    await authService.logoutAccount();
    expect(secureTokenService.getCachedToken()).toBeNull();
  });

  it("blocks Change Password offline and sends Idempotency-Key online", async () => {
    NetworkService.setOnlineForTest(false);
    await expect(
      authService.changePassword({
        current_password: "OldPassword1!",
        new_password: "NewPassword2!",
        confirm_password: "NewPassword2!",
        revoke_other_sessions: true,
      }),
    ).rejects.toBeInstanceOf(OfflineGuardError);

    NetworkService.setOnlineForTest(true);
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: "success",
            message: "Updated",
            data: { changed: true, revoked_other_sessions: 1 },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c4" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await authService.changePassword({
      current_password: "OldPassword1!",
      new_password: "NewPassword2!",
      confirm_password: "NewPassword2!",
      revoke_other_sessions: true,
    });
    const headers = (fetchMock.mock.calls[0] as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeTruthy();
  });
});
