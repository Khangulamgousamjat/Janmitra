import {
  JANMITRA_API_PATHS,
  normalizeApiError,
  type ApiEnvelope,
  type HealthPayload,
} from "@janmitra/shared";
import { webEnv } from "./env";

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly errorCode: string;
  readonly correlationId: string | null;
  readonly data: unknown;

  constructor(params: {
    message: string;
    statusCode: number;
    errorCode: string;
    correlationId: string | null;
    data?: unknown;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.statusCode = params.statusCode;
    this.errorCode = params.errorCode;
    this.correlationId = params.correlationId;
    this.data = params.data ?? null;
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  csrfToken?: string;
  locale?: "en" | "hi" | "mr";
  signal?: AbortSignal;
  timeoutMs?: number;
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
    locale = "en",
    signal,
    timeoutMs = 30_000,
  } = options;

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
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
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
      throw new ApiClientError({
        message: normalized.message,
        statusCode: response.status,
        errorCode: normalized.code,
        correlationId: normalized.correlationId ?? response.headers.get("X-Correlation-ID"),
        data: parsed?.data ?? null,
      });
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
}

export async function fetchBackendHealth(): Promise<ApiEnvelope<HealthPayload>> {
  return apiRequest<HealthPayload>(JANMITRA_API_PATHS.health, { timeoutMs: 4_000 });
}
