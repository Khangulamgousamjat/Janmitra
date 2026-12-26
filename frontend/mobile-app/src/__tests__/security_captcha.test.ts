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

import { authService } from "../services/authService";
import { NetworkService } from "../services/networkService";

describe("Mobile Security: X-Captcha-Token & HTTP 429 Retry-After", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await NetworkService.probeNetwork();
  });

  it("forwards X-Captcha-Token on unauthenticated login/register requests", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: "success",
            message: "ok",
            data: { mfa_required: true, email_masked: "a***@b.com", resend_cooldown_seconds: 60 },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c-cap" },
          }),
          { status: 202, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await authService.loginWithPassword(
      { identifier: "officer@example.com", password: "Password1!", door: "staff" },
      "turnstile-tok-xyz",
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Captcha-Token"]).toBe("turnstile-tok-xyz");
  });

  it("parses Retry-After header cleanly on HTTP 429 rate-limit responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "error",
              message: "Too many requests. Please wait 42 seconds and try again.",
              data: { retry_after_seconds: 42 },
              error_code: "RATE_LIMIT",
              metadata: { timestamp: "", correlation_id: "c-429" },
            }),
            {
              status: 429,
              headers: { "Content-Type": "application/json", "Retry-After": "42" },
            },
          ),
      ),
    );

    await expect(authService.forgotPassword("user@example.com", "tok")).rejects.toMatchObject({
      statusCode: 429,
      errorCode: "RATE_LIMIT",
      retryAfterSeconds: 42,
    });
  });
});
