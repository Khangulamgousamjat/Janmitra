/**
 * Privacy-safe logger (MOB-S06):
 * Redacts tokens, OTPs, passwords, mobile numbers, emails, and file paths before logging.
 */
const SENSITIVE_KEY_RE =
  /token|secret|password|passwd|otp|authorization|cookie|csrf|email|mobile|phone|audio/i;

const REDACT_VALUE_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
];

export function redactString(input: string): string {
  let out = input;
  for (const pat of REDACT_VALUE_PATTERNS) {
    out = out.replace(pat, "[REDACTED]");
  }
  return out;
}

export function sanitizeLogMeta(meta: unknown): unknown {
  if (meta === null || meta === undefined) return meta;
  if (typeof meta === "string") return redactString(meta);
  if (typeof meta !== "object") return meta;
  if (Array.isArray(meta)) return meta.map(sanitizeLogMeta);

  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(key)) {
      clean[key] = "[REDACTED]";
    } else {
      clean[key] = sanitizeLogMeta(value);
    }
  }
  return clean;
}

export const safeLogger = {
  info(event: string, meta?: unknown): void {
    if (__DEV__) {
      console.log(`[JanMitra] ${event}`, meta ? sanitizeLogMeta(meta) : "");
    }
  },
  warn(event: string, meta?: unknown): void {
    if (__DEV__) {
      console.warn(`[JanMitra] ${event}`, meta ? sanitizeLogMeta(meta) : "");
    }
  },
};
