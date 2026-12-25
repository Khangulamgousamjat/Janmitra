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

let inMemoryCsrfToken: string | undefined;

export function setCsrfToken(token: string | null | undefined): void {
  if (token && token.trim()) {
    inMemoryCsrfToken = token.trim();
  }
}

export function clearCsrfToken(): void {
  inMemoryCsrfToken = undefined;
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
