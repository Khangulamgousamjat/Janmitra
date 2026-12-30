/**
 * In-memory CSRF token holder for cross-origin Vercel <-> Render deployments.
 *
 * Why this exists:
 * - Auth stays 100% inside the HttpOnly; Secure; SameSite=None session cookie.
 * - On cross-origin hosts (e.g. janmitra-gk.vercel.app <-> janmitra-gzz8.onrender.com),
 *   document.cookie cannot read the backend's jm_csrf cookie.
 * - Keeping the double-submit CSRF token in JS module memory (NEVER localStorage/sessionStorage!)
 *   makes every authenticated mutation work seamlessly across both same-origin and cross-origin.
 */

import { clearSwrCache } from "./swrCache";

export interface SessionPreview {
  display_name: string;
  role: string;
  workspace_path: string;
  permissions?: string[];
}

const SESSION_PREVIEW_STORAGE_KEY = "jm_session_preview_v1";

let inMemoryCsrfToken: string | undefined;
let inMemorySessionPreview: SessionPreview | null = null;
let sessionHydrated = false;
const sessionListeners = new Set<() => void>();

function readStoredSessionPreview(): SessionPreview | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_PREVIEW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionPreview> | null;
    if (!parsed || typeof parsed.role !== "string" || typeof parsed.workspace_path !== "string") {
      return null;
    }
    return {
      display_name: typeof parsed.display_name === "string" ? parsed.display_name : "",
      role: parsed.role,
      workspace_path: parsed.workspace_path,
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : undefined,
    };
  } catch {
    return null;
  }
}

function writeStoredSessionPreview(user: SessionPreview | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!user) {
      window.sessionStorage.removeItem(SESSION_PREVIEW_STORAGE_KEY);
    } else {
      // Strictly non-secret UI hints only (NEVER stores CSRF tokens, JWTs, or session IDs!)
      window.sessionStorage.setItem(SESSION_PREVIEW_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage quota or restricted browsing mode
  }
}

function notifySessionListeners(): void {
  sessionListeners.forEach((fn) => fn());
}

export function setCsrfToken(token: string | null | undefined): void {
  if (token && token.trim()) {
    inMemoryCsrfToken = token.trim();
  }
}

export function clearCsrfToken(): void {
  inMemoryCsrfToken = undefined;
  clearSwrCache();
  sessionHydrated = true;
  writeStoredSessionPreview(null);
  if (inMemorySessionPreview !== null) {
    inMemorySessionPreview = null;
    notifySessionListeners();
  }
}

export function setSessionPreview(user: SessionPreview | null | undefined): void {
  sessionHydrated = true;
  const prev = getSessionPreview();
  const prevRole = prev?.role;
  const prevName = prev?.display_name;
  const next = user
    ? {
        display_name: user.display_name,
        role: user.role,
        workspace_path: user.workspace_path,
        permissions: Array.isArray(user.permissions) ? user.permissions : undefined,
      }
    : null;
  if (!next || prevRole !== next.role || prevName !== next.display_name) {
    clearSwrCache();
  }
  inMemorySessionPreview = next;
  writeStoredSessionPreview(next);
  notifySessionListeners();
}

export function getSessionPreview(): SessionPreview | null {
  if (!sessionHydrated && typeof window !== "undefined") {
    sessionHydrated = true;
    inMemorySessionPreview = readStoredSessionPreview();
  }
  return inMemorySessionPreview;
}

export function subscribeSessionPreview(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export function getCsrfToken(): string | undefined {
  if (inMemoryCsrfToken) return inMemoryCsrfToken;
  if (typeof document === "undefined") return undefined;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("jm_csrf="));
  return match ? decodeURIComponent(match.slice("jm_csrf=".length)) : undefined;
}
