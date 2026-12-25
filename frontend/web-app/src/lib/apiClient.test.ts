import { describe, expect, it } from "vitest";
import {
  checkEvidenceFileExtension,
  EVIDENCE_LIMITS,
  isValidIndianMobile,
  normalizeApiError,
  normalizeRole,
  sanitizeGrievanceId,
  sanitizeInternalRedirect,
  UI_THEMES,
} from "@janmitra/shared";

describe("@janmitra/shared Phase 1 contracts", () => {
  it("defaults unknown roles to least-privileged citizen", () => {
    expect(normalizeRole("super_admin")).toBe("citizen");
    expect(normalizeRole(undefined)).toBe("citizen");
    expect(normalizeRole("developer_main_admin")).toBe("developer_main_admin");
  });

  it("sanitizes grievance IDs and blocks open redirects", () => {
    expect(sanitizeGrievanceId(" grv- 2026-001 ")).toBe("GRV-2026-001");
    expect(sanitizeInternalRedirect("https://evil.example")).toBe("/");
    expect(sanitizeInternalRedirect("//evil.example")).toBe("/");
    expect(sanitizeInternalRedirect("/track?id=1")).toBe("/track?id=1");
  });

  it("enforces exact 10/3/3 evidence limits and safe extensions", () => {
    expect(EVIDENCE_LIMITS.maxImages).toBe(10);
    expect(EVIDENCE_LIMITS.maxVideos).toBe(3);
    expect(EVIDENCE_LIMITS.maxPdfs).toBe(3);
    expect(checkEvidenceFileExtension("photo.JPG", "image")).toBe(true);
    expect(checkEvidenceFileExtension("malware.exe", "image")).toBe(false);
    expect(checkEvidenceFileExtension("clip.mp4", "video")).toBe(true);
    expect(checkEvidenceFileExtension("doc.pdf", "pdf")).toBe(true);
  });

  it("keeps Peacock Blue #14475A as default theme across 4 locked themes", () => {
    expect(UI_THEMES).toHaveLength(4);
    expect(UI_THEMES[0].id).toBe("peacock");
    expect(UI_THEMES[0].hex).toBe("#14475A");
    expect(UI_THEMES[0].isDefault).toBe(true);
  });

  it("maps API error codes without leaking raw internals", () => {
    const err = normalizeApiError({
      error_code: "FORBIDDEN",
      metadata: { timestamp: "2026-12-21T00:00:00Z", correlation_id: "cid-42" },
    });
    expect(err.code).toBe("FORBIDDEN");
    expect(err.correlationId).toBe("cid-42");
    expect(err.message).toContain("permission");

    // Preserves safe, actionable backend auth messages
    const authErr = normalizeApiError({
      error_code: "UNAUTHORIZED",
      message: "Invalid credentials. Please check your details and try again.",
    });
    expect(authErr.message).toBe("Invalid credentials. Please check your details and try again.");

    // Still blocks internal stack traces / SQL / internal error codes
    const internalErr = normalizeApiError({
      error_code: "UNEXPECTED_INTERNAL_FAILURE",
      message: "Traceback (most recent call last): psycopg error",
    });
    expect(internalErr.message).not.toContain("Traceback");
    expect(internalErr.message).not.toContain("psycopg");
  });

  it("accepts Indian mobile numbers with or without +91 prefix", () => {
    expect(isValidIndianMobile("9876543210")).toBe(true);
    expect(isValidIndianMobile("+91 98765 43210")).toBe(true);
    expect(isValidIndianMobile("1234567890")).toBe(false);
  });
});
