import {
  normalizeApiError,
  type ApiEnvelope,
  type LocaleCode,
} from "@janmitra/shared";
import { mobileEnv } from "@/config/env";
import { NetworkService } from "@/services/networkService";
import { safeLogger } from "@/services/safeLogger";
import { secureTokenService } from "@/services/secureTokenService";
import { Timings } from "@/theme/colors";

export class MobileApiError extends Error {
  readonly statusCode: number;
  readonly errorCode: string;
  readonly correlationId: string | null;
  readonly retryAfterSeconds: number | null;
  readonly isConflict: boolean;
  readonly data: unknown;

  constructor(params: {
    message: string;
    statusCode: number;
    errorCode: string;
    correlationId: string | null;
    retryAfterSeconds?: number | null;
    data?: unknown;
  }) {
    super(params.message);
    this.name = "MobileApiError";
    this.statusCode = params.statusCode;
    this.errorCode = params.errorCode;
    this.correlationId = params.correlationId;
    this.retryAfterSeconds = params.retryAfterSeconds ?? null;
    this.isConflict = params.statusCode === 409;
    this.data = params.data ?? null;
  }
}

export interface MobileRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  guestDraftToken?: string | null;
  captchaToken?: string | null;
  locale?: LocaleCode;
  skipIdleRefresh?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxAttempts?: number;
  suppressSessionExpired?: boolean;
  skipAuth?: boolean;
  requireNetwork?: boolean;
  onSlow?: () => void;
}

type SessionExpiredHandler = () => void;
let onSessionExpiredHandler: SessionExpiredHandler | null = null;
const activeControllers = new Set<AbortController>();

export function setSessionExpiredHandler(handler: SessionExpiredHandler | null): void {
  onSessionExpiredHandler = handler;
}

/** Cancels all in-flight API requests (e.g. on logout or 401 wipe). */
export function abortAllPendingRequests(): void {
  activeControllers.forEach((ctrl) => ctrl.abort());
  activeControllers.clear();
}

function makeUuid(): string {
  return `jm-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Centralized FastAPI mobile HTTP client (MOB-S01..S06):
 * - Injects Authorization: Bearer <token>, X-Client-Type: MOBILE_BEARER, Accept-Language, X-Correlation-ID.
 * - Retries transient failures ONLY for GET/idempotent reads with bounded backoff + jitter.
 * - 401 clears secure token & fires SessionExpiredHandler (preserves safe local drafts!).
 * - 403 throws PermissionDenied error — NEVER logs user out!
 * - 409 surfaces isConflict=true so caller keeps unsaved notes copyable + Reload Latest.
 */
export async function apiRequest<T>(
  path: string,
  options: MobileRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const {
    method = "GET",
    body,
    idempotencyKey,
    guestDraftToken,
    captchaToken,
    locale = "en",
    skipIdleRefresh = false,
    signal,
    timeoutMs = 60_000,
    maxAttempts: customMaxAttempts,
    suppressSessionExpired = false,
    skipAuth = false,
    requireNetwork = method !== "GET",
    onSlow,
  } = options;

  if (requireNetwork) {
    NetworkService.requireOnline();
  }

  const maxAttempts = customMaxAttempts ?? (method === "GET" ? 2 : 1);
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    activeControllers.add(controller);

    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        activeControllers.delete(controller);
        throw new MobileApiError({
          message: "Request cancelled.",
          statusCode: 0,
          errorCode: "CANCELLED",
          correlationId: null,
        });
      }
      signal.addEventListener("abort", onExternalAbort, { once: true });
    }

    let timedOut = false;
    const slowTimer = setTimeout(() => onSlow?.(), Timings.slowNetworkMs);
    const timeoutTimer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const correlationId = makeUuid();
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-Language": locale,
      "X-Correlation-ID": correlationId,
      "X-Client-Type": "MOBILE_BEARER",
    };

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (!skipAuth) {
      const token = secureTokenService.getCachedToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    if (guestDraftToken) {
      headers["X-Guest-Draft-Token"] = guestDraftToken;
    }
    if (idempotencyKey) {
      headers["Idempotency-Key"] = idempotencyKey;
    }
    if (captchaToken && captchaToken.trim()) {
      headers["X-Captcha-Token"] = captchaToken.trim();
    }
    if (skipIdleRefresh) {
      headers["X-Skip-Idle-Refresh"] = "1";
    }

    try {
      const resp = await fetch(`${mobileEnv.apiBaseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const parsed = (await resp.json().catch(() => null)) as ApiEnvelope<T> | null;

      if (!resp.ok || !parsed || parsed.status === "error") {
        const normalized = normalizeApiError(parsed);

        if (resp.status === 401 && !skipAuth) {
          await secureTokenService.clearToken();
          abortAllPendingRequests();
          if (!suppressSessionExpired) {
            onSessionExpiredHandler?.();
          }
        }

        // Transient 5xx retry strictly on GET reads
        if (method === "GET" && resp.status >= 502 && attempt < maxAttempts) {
          await sleep(250 * attempt + Math.random() * 150);
          continue;
        }

        safeLogger.warn("api_error", {
          method,
          path,
          status: resp.status,
          code: normalized.code,
          correlationId: normalized.correlationId ?? correlationId,
        });

        const retryHeader = resp.headers.get("Retry-After");
        const retryAfterSeconds =
          retryHeader && /^\d+$/.test(retryHeader.trim()) ? Number(retryHeader.trim()) : null;
        throw new MobileApiError({
          message: normalized.message,
          statusCode: resp.status,
          errorCode: normalized.code,
          correlationId: normalized.correlationId ?? resp.headers.get("X-Correlation-ID"),
          retryAfterSeconds,
          data: parsed?.data ?? null,
        });
      }

      return parsed;
    } catch (err) {
      lastError = err;
      if (err instanceof MobileApiError) {
        throw err;
      }
      if (method === "GET" && attempt < maxAttempts && !signal?.aborted) {
        await sleep(250 * attempt + Math.random() * 150);
        continue;
      }
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (isAbort && !timedOut) {
        throw new MobileApiError({
          message: "Request cancelled.",
          statusCode: 0,
          errorCode: "CANCELLED",
          correlationId,
        });
      }
      throw new MobileApiError({
        message: isAbort
          ? "The request took too long. Your draft is safe — please retry."
          : "Unable to reach the server. Please check your connection and retry.",
        statusCode: 0,
        errorCode: isAbort ? "TIMEOUT" : "UNAVAILABLE_DEPENDENCY",
        correlationId,
      });
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(timeoutTimer);
      activeControllers.delete(controller);
      if (signal) {
        signal.removeEventListener("abort", onExternalAbort);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Request failed.");
}
