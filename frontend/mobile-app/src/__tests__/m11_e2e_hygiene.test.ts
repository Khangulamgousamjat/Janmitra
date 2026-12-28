import fs from "node:fs";
import path from "node:path";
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
import { isAllowedAsyncStorageKey } from "../services/secureTokenService";

const MOBILE_ROOT = path.resolve(__dirname, "..", "..");

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      out.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("Phase M11 Citizen-Only Mobile Hygiene & Security Contracts", () => {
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
  });

  it("Citizen-only APK guard: zero admin/staff screens, services, or push listeners remain", () => {
    expect(fs.existsSync(path.join(MOBILE_ROOT, "src", "screens", "staff"))).toBe(false);
    expect(fs.existsSync(path.join(MOBILE_ROOT, "src", "screens", "auth", "StaffLoginScreen.tsx"))).toBe(false);
    expect(fs.existsSync(path.join(MOBILE_ROOT, "src", "services", "staffService.ts"))).toBe(false);
    expect(fs.existsSync(path.join(MOBILE_ROOT, "src", "services", "staffOpsService.ts"))).toBe(false);
    expect(fs.existsSync(path.join(MOBILE_ROOT, "src", "services", "pushNotificationService.ts"))).toBe(false);

    const files = [
      path.join(MOBILE_ROOT, "App.tsx"),
      ...listSourceFiles(path.join(MOBILE_ROOT, "src")),
    ];
    const forbidden = [
      "StaffLoginScreen",
      "StaffWorkspaceScreen",
      "staffService",
      "staffOpsService",
      "pushNotificationService",
      "expo-notifications",
      "AgentTraceModal",
      "GrievanceDetailModal",
      "NotificationCenterModal",
      "ScopedAccountsModal",
      "AnnouncementsManagerModal",
      "JanMitraManualModal",
      "JanMitraTutorialModal",
      "STAFF_LOGIN_MFA",
      "/api/v1/admin/",
      "/api/v1/officer/",
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      for (const token of forbidden) {
        expect(content, `${path.relative(MOBILE_ROOT, file)} must not reference ${token}`).not.toContain(token);
      }
    }
  });

  it("Security hygiene: strict AsyncStorage allowlist blocks auth tokens, OTPs, passwords, and internal notes", () => {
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
});
