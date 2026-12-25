import { describe, expect, it } from "vitest";
import {
  ASYNC_STORAGE_ALLOWLIST,
  checkEvidenceCount,
  checkEvidenceFileExtension,
  isValidEmail,
  isValidGrievanceId,
  isValidIndianMobile,
  normalizeApiError,
  normalizeGrievanceStatus,
  normalizeRole,
  normalizeTimestamp,
  sanitizeGrievanceId,
  sanitizeInternalRedirect,
  validatePasswordPolicy,
} from "../../../shared/src/index";

describe("@janmitra/shared mobile M1 contract", () => {
  it("normalizes roles safely without escalating unknown roles to admin", () => {
    expect(normalizeRole("developer_main_admin")).toBe("developer_main_admin");
    expect(normalizeRole("state_admin")).toBe("state_admin");
    expect(normalizeRole("district_municipal_admin")).toBe("district_municipal_admin");
    expect(normalizeRole("super_hacker")).toBe("citizen");
    expect(normalizeRole(null)).toBe("citizen");
  });

  it("validates statuses and formats timestamps without Invalid Date", () => {
    expect(normalizeGrievanceStatus("Submitted")).toBe("Submitted");
    expect(normalizeGrievanceStatus("UNKNOWN")).toBeNull();
    expect(normalizeTimestamp("not-a-date").iso).toBeNull();
    expect(normalizeTimestamp("not-a-date").display).toBe("—");
    const valid = normalizeTimestamp("2026-12-25T10:30:00Z", "en");
    expect(valid.iso).toBe("2026-12-25T10:30:00.000Z");
    expect(valid.display.length).toBeGreaterThan(5);
  });

  it("sanitizes Grievance IDs, redirects, and validates contact & password rules", () => {
    expect(sanitizeGrievanceId(" grv- 2026-a1b2 ")).toBe("GRV-2026-A1B2");
    expect(isValidGrievanceId("grv-2026-a1b2c3d4")).toBe(true);
    expect(isValidGrievanceId("9876543210")).toBe(false);
    expect(isValidEmail("citizen@example.com")).toBe(true);
    expect(isValidIndianMobile("+91 98765 43210")).toBe(true);
    expect(isValidIndianMobile("1234567890")).toBe(false);
    expect(validatePasswordPolicy("weak")).not.toBeNull();
    expect(validatePasswordPolicy("  ValidPass1!  ")).toBeNull();
    expect(sanitizeInternalRedirect("https://evil.example", "/")).toBe("/");
    expect(sanitizeInternalRedirect("/citizen/grievances", "/")).toBe("/citizen/grievances");
  });

  it("enforces 10/3/3 evidence rules and non-sensitive AsyncStorage allowlist", () => {
    expect(checkEvidenceCount("image", 9)).toBe(true);
    expect(checkEvidenceCount("image", 10)).toBe(false);
    expect(checkEvidenceCount("video", 3)).toBe(false);
    expect(checkEvidenceCount("pdf", 2)).toBe(true);
    expect(checkEvidenceFileExtension("proof.JPG", "image")).toBe(true);
    expect(checkEvidenceFileExtension("payload.exe", "pdf")).toBe(false);
    expect(ASYNC_STORAGE_ALLOWLIST).not.toContain("jm_session");
    expect(ASYNC_STORAGE_ALLOWLIST).not.toContain("auth_token");
  });

  it("maps API errors safely without leaking internals", () => {
    const safe = normalizeApiError({
      error_code: "UNAUTHORIZED",
      message: "Invalid credentials. Please check your details and try again.",
    });
    expect(safe.message).toBe("Invalid credentials. Please check your details and try again.");
    const internal = normalizeApiError({
      error_code: "UNEXPECTED_INTERNAL_FAILURE",
      message: "Traceback psycopg connection failed",
    });
    expect(internal.message).not.toContain("Traceback");
  });
});
