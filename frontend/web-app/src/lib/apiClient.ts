import {
  JANMITRA_API_PATHS,
  normalizeApiError,
  type ApiEnvelope,
  type HealthPayload,
} from "@janmitra/shared";
import { clearCsrfToken, getCsrfToken, setCsrfToken } from "./csrfStore";
import { webEnv } from "./env";
import { clearStaffActivity } from "./safeRedirect";
import {
  clearSwrCache,
  getInFlight,
  isSwrFresh,
  peekSwrCache,
  setInFlight,
  setSwrCache,
} from "./swrCache";

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly errorCode: string;
  readonly correlationId: string | null;
  readonly retryAfterSeconds: number | null;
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
    this.name = "ApiClientError";
    this.statusCode = params.statusCode;
    this.errorCode = params.errorCode;
    this.correlationId = params.correlationId;
    this.retryAfterSeconds = params.retryAfterSeconds ?? null;
    this.data = params.data ?? null;
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  csrfToken?: string;
  captchaToken?: string | null;
  locale?: "en" | "hi" | "mr";
  skipIdleRefresh?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Optional in-memory GET cache TTL in ms (0 disables reading from cache). */
  cacheTtlMs?: number;
}

const NO_LOGOUT_401_PATHS = [
  "/api/v1/auth/login",
  "/api/v1/auth/register",
  "/api/v1/auth/verify-otp",
  "/api/v1/auth/google",
  "/api/v1/auth/forgot-password",
  "/api/v1/auth/reset-password",
  "/api/v1/auth/change-password",
];

const NO_CACHE_GET_PREFIXES = [
  "/api/v1/auth/",
  "/api/v1/public/security-config",
  "/api/v1/health",
];

const NO_INVALIDATE_MUTATION_PREFIXES = [
  "/api/v1/intake/",
  "/api/v1/public/translate",
  "/api/v1/defense/",
];

function isCacheableGet(path: string): boolean {
  return !NO_CACHE_GET_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/** Synchronously read a previously cached GET response for instant 0ms tab painting. */
export function peekApiCache<T>(path: string): ApiEnvelope<T> | undefined {
  return peekSwrCache<ApiEnvelope<T>>(path);
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `jm-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Centralized API client:
 * - Always uses `credentials: "include"` for HttpOnly cookies (ZERO tokens in localStorage/sessionStorage).
 * - Attaches X-Correlation-ID, Accept-Language, optional CSRF & Idempotency-Key headers.
 * - Normalizes FastAPI errors through @janmitra/shared localized copy map.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const {
    method = "GET",
    body,
    idempotencyKey,
    csrfToken,
    captchaToken,
    locale = "en",
    skipIdleRefresh = false,
    signal,
    timeoutMs = 45_000,
    cacheTtlMs = 0,
  } = options;

  const canCacheGet = method === "GET" && !signal && isCacheableGet(path);
  if (canCacheGet) {
    if (cacheTtlMs > 0 && isSwrFresh(path, cacheTtlMs)) {
      const cached = peekSwrCache<ApiEnvelope<T>>(path);
      if (cached) return cached;
    }
    const existing = getInFlight<ApiEnvelope<T>>(path);
    if (existing) {
      return existing;
    }
  }

  const execute = async (): Promise<ApiEnvelope<T>> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": locale,
    "X-Correlation-ID": generateUuid(),
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const effectiveCsrf = csrfToken ?? (method !== "GET" ? getCsrfToken() : undefined);
  if (effectiveCsrf) {
    headers["X-CSRF-Token"] = effectiveCsrf;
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
    const response = await fetch(`${webEnv.apiBaseUrl}${path}`, {
      method,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const parsed = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

    if (!response.ok || !parsed || parsed.status === "error") {
      const normalized = normalizeApiError(parsed);
      // Cross-origin hard refresh recovery: hydrate in-memory CSRF token from /auth/me once & retry
      const rawServerMsg = typeof parsed?.message === "string" ? parsed.message.toLowerCase() : "";
      if (
        response.status === 403 &&
        method !== "GET" &&
        path !== JANMITRA_API_PATHS.authMe &&
        (normalized.message.toLowerCase().includes("security token") ||
          rawServerMsg.includes("security token")) &&
        !signal?.aborted
      ) {
        try {
          const meResp = await fetch(`${webEnv.apiBaseUrl}${JANMITRA_API_PATHS.authMe}`, {
            method: "GET",
            credentials: "include",
            headers: { Accept: "application/json" },
          });
          const meJson = (await meResp.json().catch(() => null)) as {
            data?: { csrf_token?: string };
          } | null;
          const refreshed = meJson?.data?.csrf_token;
          if (meResp.ok && refreshed) {
            setCsrfToken(refreshed);
            const retryResp = await fetch(`${webEnv.apiBaseUrl}${path}`, {
              method,
              headers: { ...headers, "X-CSRF-Token": refreshed },
              credentials: "include",
              body: body !== undefined ? JSON.stringify(body) : undefined,
              signal: controller.signal,
            });
            const retryParsed = (await retryResp.json().catch(() => null)) as ApiEnvelope<T> | null;
            if (retryResp.ok && retryParsed && retryParsed.status !== "error") {
              return retryParsed;
            }
          }
        } catch {
          // Fall through to original 403 error below.
        }
      }
      if (
        response.status === 401 &&
        !NO_LOGOUT_401_PATHS.some((p) => path.startsWith(p))
      ) {
        clearCsrfToken();
        clearStaffActivity();
      }
      const retryHeader = response.headers.get("Retry-After");
      const retryAfterSeconds =
        retryHeader && /^\d+$/.test(retryHeader.trim()) ? Number(retryHeader.trim()) : null;
      throw new ApiClientError({
        message: normalized.message,
        statusCode: response.status,
        errorCode: normalized.code,
        correlationId: normalized.correlationId ?? response.headers.get("X-Correlation-ID"),
        retryAfterSeconds,
        data: parsed?.data ?? null,
      });
    }

    if (canCacheGet) {
      setSwrCache(path, parsed);
    } else if (
      method !== "GET" &&
      !NO_INVALIDATE_MUTATION_PREFIXES.some((p) => path.startsWith(p))
    ) {
      clearSwrCache();
    }

    return parsed;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    throw new ApiClientError({
      message: isAbort
        ? "The request took too long. Your draft is safe — please retry."
        : "Unable to reach the server. Please check your connection and retry.",
      statusCode: 0,
      errorCode: isAbort ? "TIMEOUT" : "UNAVAILABLE_DEPENDENCY",
      correlationId: null,
    });
  } finally {
    clearTimeout(timer);
  }
  };

  const promise = execute();
  if (canCacheGet) {
    setInFlight(path, promise);
  }
  return promise;
}

export async function fetchBackendHealth(): Promise<ApiEnvelope<HealthPayload>> {
  return apiRequest<HealthPayload>(JANMITRA_API_PATHS.health, { timeoutMs: 4_000 });
}
