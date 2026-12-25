import { EVIDENCE_LIMITS } from "./constants";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isValidIndianMobile(value: string): boolean {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  return INDIAN_MOBILE_RE.test(digits);
}

/** Internal-only redirect sanitizer — blocks open redirects (//, http:, javascript:). */
export function sanitizeInternalRedirect(path: string | null | undefined, fallback = "/"): string {
  if (!path) return fallback;
  const trimmed = path.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("/javascript:") || lower.includes("://")) {
    return fallback;
  }
  return trimmed;
}

export function checkEvidenceFileExtension(
  fileName: string,
  kind: "image" | "video" | "pdf",
): boolean {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (kind === "image") return (EVIDENCE_LIMITS.imageExts as readonly string[]).includes(ext);
  if (kind === "video") return (EVIDENCE_LIMITS.videoExts as readonly string[]).includes(ext);
  return (EVIDENCE_LIMITS.pdfExts as readonly string[]).includes(ext);
}
