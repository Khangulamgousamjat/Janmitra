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

/** Enforce 10 images / 3 videos / 3 PDFs identically for Guest and Citizen (APR-047). */
export function checkEvidenceCount(
  kind: "image" | "video" | "pdf",
  currentCount: number,
): boolean {
  const limit =
    kind === "image"
      ? EVIDENCE_LIMITS.maxImages
      : kind === "video"
        ? EVIDENCE_LIMITS.maxVideos
        : EVIDENCE_LIMITS.maxPdfs;
  return currentCount < limit;
}

const GRIEVANCE_ID_RE = /^GRV-\d{4}-[A-Z0-9]{4,16}$/;

export function isValidGrievanceId(raw: string): boolean {
  const clean = raw.replace(/\s+/g, "").toUpperCase();
  return GRIEVANCE_ID_RE.test(clean);
}

/** Matches backend password policy strictly (NEVER trims password!). */
export function validatePasswordPolicy(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (password.length > 128) {
    return "Password must not exceed 128 characters.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter.";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter.";
  }
  if (!/\d/.test(password)) {
    return "Password must include at least one number.";
  }
  return null;
}
