import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  Platform: { OS: "android" },
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => {}),
    removeItem: vi.fn(async () => {}),
  },
}));

vi.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(async () => {}),
  getPermissionsAsync: vi.fn(async () => ({ status: "granted" })),
  requestPermissionsAsync: vi.fn(async () => ({ status: "granted" })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: "ExponentPushToken[test]" })),
}));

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

import {
  ASYNC_STORAGE_ALLOWLIST,
  checkEvidenceCount,
  checkEvidenceFileExtension,
  EVIDENCE_LIMITS,
  normalizeGrievanceStatus,
  normalizeRole,
  sanitizeGrievanceId,
} from "@janmitra/shared";
import { resolveStaffDeepLink } from "../services/pushNotificationService";
import { isAllowedAsyncStorageKey } from "../services/secureTokenService";
import { validateTickerLinkUrl } from "../services/staffOpsService";

describe("Phase M11 End-to-End Scenarios A/B/C & Security Hygiene", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("Scenario A contract: Guest evidence limits match Citizen (10/3/3) and ID lookup sanitizes cleanly", () => {
    expect(EVIDENCE_LIMITS.maxImages).toBe(10);
    expect(EVIDENCE_LIMITS.maxVideos).toBe(3);
    expect(EVIDENCE_LIMITS.maxPdfs).toBe(3);

    expect(checkEvidenceCount("image", 9)).toBe(true);
    expect(checkEvidenceCount("image", 10)).toBe(false);
    expect(checkEvidenceCount("video", 2)).toBe(true);
    expect(checkEvidenceCount("video", 3)).toBe(false);
    expect(checkEvidenceCount("pdf", 2)).toBe(true);
    expect(checkEvidenceCount("pdf", 3)).toBe(false);
    expect(checkEvidenceFileExtension("leak.jpg", "image")).toBe(true);
    expect(checkEvidenceFileExtension("clip.mp4", "video")).toBe(true);
    expect(checkEvidenceFileExtension("doc.pdf", "pdf")).toBe(true);
    expect(checkEvidenceFileExtension("evil.exe", "pdf")).toBe(false);

    expect(sanitizeGrievanceId("  grv - 2026 - ab12  ")).toBe("GRV-2026-AB12");
    expect(normalizeGrievanceStatus("PENDING_OFFICER_REVIEW")).toBe("Pending Officer Review");
  });

  it("Scenario B contract: unknown role always falls back to least-privileged citizen", () => {
    expect(normalizeRole("super_hacker_admin")).toBe("citizen");
    expect(normalizeRole(undefined)).toBe("citizen");
    expect(normalizeRole("")).toBe("citizen");
    expect(normalizeRole("district_municipal_admin")).toBe("district_municipal_admin");
    expect(normalizeRole("state_admin")).toBe("state_admin");
    expect(normalizeRole("developer_main_admin")).toBe("developer_main_admin");
  });

  it("Scenario C contract: SLA escalation deep-link routes to Review tab (2) with zero PII", () => {
    const target = resolveStaffDeepLink({
      event_type: "SLA_ESCALATION",
      public_reference: "GRV-2026-ESC9",
    });
    expect(target).toEqual({
      category: "SLA_ESCALATION",
      targetTab: 2,
      publicRef: "GRV-2026-ESC9",
    });
    expect(
      resolveStaffDeepLink({
        event_type: "SLA_ESCALATION",
        public_reference: "GRV-2026-ESC9",
        token: "secret-jwt",
      }),
    ).toBeNull();
  });

  it("Security hygiene: strict AsyncStorage allowlist blocks auth tokens, OTPs, passwords, and staff notes", () => {
    for (const allowed of ASYNC_STORAGE_ALLOWLIST) {
      expect(isAllowedAsyncStorageKey(allowed)).toBe(true);
    }
    expect(isAllowedAsyncStorageKey("janmitra_drafts_cit-101_v1")).toBe(true);

    expect(isAllowedAsyncStorageKey("access_token")).toBe(false);
    expect(isAllowedAsyncStorageKey("session_token")).toBe(false);
    expect(isAllowedAsyncStorageKey("otp_code")).toBe(false);
    expect(isAllowedAsyncStorageKey("user_password")).toBe(false);
    expect(isAllowedAsyncStorageKey("staff_internal_notes")).toBe(false);
  });

  it("Security hygiene: ticker link validator blocks XSS and open-redirect vectors", () => {
    expect(validateTickerLinkUrl("javascript:fetch('/steal')").ok).toBe(false);
    expect(validateTickerLinkUrl("data:text/html,<script>alert(1)</script>").ok).toBe(false);
    expect(validateTickerLinkUrl("//attacker.invalid/phish").ok).toBe(false);
    expect(validateTickerLinkUrl("/help").ok).toBe(true);
  });
});
