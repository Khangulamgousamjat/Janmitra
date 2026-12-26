import { OFFICIAL_GRIEVANCE_STATUSES, OPERATIONAL_ROLES } from "./constants";
import type { ApiEnvelope, OfficialGrievanceStatus, OperationalRole } from "./types";

const ERROR_COPY_MAP: Record<string, string> = {
  VALIDATION_ERROR: "Please review the highlighted fields and try again.",
  UNAUTHORIZED: "Your session has expired. Please sign in again to continue.",
  FORBIDDEN: "You do not have permission to access this record or action.",
  NOT_FOUND: "We could not find a matching record for this ID.",
  CONFLICT: "This record was updated by another user. Reload Latest to see changes.",
  FILE_TOO_LARGE: "This file exceeds the allowed size limit.",
  UNSUPPORTED_MEDIA: "Unsupported file format. Upload JPG, PNG, MP4, or PDF only.",
  POLICY_CONFLICT: "This action conflicts with official category or workflow policy.",
  RATE_LIMIT: "Too many attempts. Please wait a moment and try again.",
  TIMEOUT: "The request took too long. Your draft is safe — please retry.",
  UNAVAILABLE_DEPENDENCY: "A supporting service is temporarily unavailable. Please retry.",
  MALFORMED_MODEL_OUTPUT: "AI analysis could not be validated. You may continue manually.",
  UNEXPECTED_INTERNAL_FAILURE: "Something went wrong on our side. Your draft is safe — please retry.",
};

/** Safe role normalizer — defaults unknown values to least-privileged 'citizen', never admin. */
export function normalizeRole(raw: unknown): OperationalRole {
  if (typeof raw === "string" && (OPERATIONAL_ROLES as readonly string[]).includes(raw)) {
    return raw as OperationalRole;
  }
  return "citizen";
}

const STATUS_BY_NORMALIZED_KEY = new Map<string, OfficialGrievanceStatus>(
  OFFICIAL_GRIEVANCE_STATUSES.map((s) => [s.toUpperCase().replace(/\s+/g, "_"), s]),
);

export function normalizeGrievanceStatus(raw: unknown): OfficialGrievanceStatus | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if ((OFFICIAL_GRIEVANCE_STATUSES as readonly string[]).includes(trimmed)) {
    return trimmed as OfficialGrievanceStatus;
  }
  const key = trimmed.toUpperCase().replace(/[\s-]+/g, "_");
  return STATUS_BY_NORMALIZED_KEY.get(key) ?? null;
}

export function sanitizeGrievanceId(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/** Safe ISO timestamp parser + locale formatter (zero Invalid Date crashes). */
export function normalizeTimestamp(
  rawIso: string | null | undefined,
  locale: "en" | "hi" | "mr" = "en",
): { iso: string | null; display: string } {
  if (!rawIso || typeof rawIso !== "string") {
    return { iso: null, display: "—" };
  }
  const date = new Date(rawIso);
  if (Number.isNaN(date.getTime())) {
    return { iso: null, display: "—" };
  }
  const bcp47 = locale === "hi" ? "hi-IN" : locale === "mr" ? "mr-IN" : "en-IN";
  try {
    return {
      iso: date.toISOString(),
      display: new Intl.DateTimeFormat(bcp47, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date),
    };
  } catch {
    return { iso: date.toISOString(), display: date.toISOString() };
  }
}

const INTERNAL_ONLY_CODES = new Set([
  "UNEXPECTED_INTERNAL_FAILURE",
  "MALFORMED_MODEL_OUTPUT",
]);

const UNSAFE_MESSAGE_RE =
  /traceback|sqlalchemy|psycopg|stack\s*trace|exception|syntax\s*error|\bselect\s+.+\s+from\b|\binsert\s+into\b|file\s+"|secret_key|smtp_password/i;

function pickSafeServerMessage(raw: unknown, code: string): string | null {
  if (INTERNAL_ONLY_CODES.has(code)) return null;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 240) return null;
  if (UNSAFE_MESSAGE_RE.test(trimmed)) return null;
  return trimmed;
}

export function normalizeApiError(payload: Partial<ApiEnvelope<unknown>> | null | undefined): {
  code: string;
  message: string;
  correlationId: string | null;
} {
  const code =
    typeof payload?.error_code === "string"
      ? payload.error_code
      : "UNEXPECTED_INTERNAL_FAILURE";
  const mappedMessage =
    pickSafeServerMessage(payload?.message, code) ??
    ERROR_COPY_MAP[code] ??
    "Something went wrong on our side. Your draft is safe — please retry.";
  const correlationId =
    typeof payload?.metadata?.correlation_id === "string"
      ? payload.metadata.correlation_id
      : null;

  return { code, message: mappedMessage, correlationId };
}
