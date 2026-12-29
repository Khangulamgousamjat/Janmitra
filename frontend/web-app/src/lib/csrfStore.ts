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

let inMemoryCsrfToken: string | undefined;
let inMemorySessionPreview: SessionPreview | null = null;
const sessionListeners = new Set<() => void>();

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
  if (inMemorySessionPreview !== null) {
    inMemorySessionPreview = null;
    notifySessionListeners();
  }
}

export function setSessionPreview(user: SessionPreview | null | undefined): void {
  const prevRole = inMemorySessionPreview?.role;
  const prevName = inMemorySessionPreview?.display_name;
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
  notifySessionListeners();
}

export function getSessionPreview(): SessionPreview | null {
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
