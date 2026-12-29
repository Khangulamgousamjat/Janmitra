/**
 * Safe internal redirect sanitizer and staff-only idle timeout helpers.
 *
 * Security invariants:
 * - Only internal relative paths starting with "/" (never "//", "\", or control chars) are accepted.
 * - localStorage holds ONLY a numeric epoch ms timestamp (`jm_staff_last_active_v1`) — ZERO tokens/PII.
 * - Idle auto-logout applies STRICTLY to staff/admin roles; citizens stay signed in persistently.
 */

export const STAFF_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const STAFF_LAST_ACTIVE_STORAGE_KEY = "jm_staff_last_active_v1";

export function sanitizeNextPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function isStaffRole(role: string | null | undefined): boolean {
  return Boolean(role && role !== "citizen");
}

export function buildStaffLoginRedirect(nextPath: string | null | undefined, reason?: "idle"): string {
  const params = new URLSearchParams();
  if (reason === "idle") {
    params.set("reason", "idle");
  }
  const safeNext = sanitizeNextPath(nextPath);
  if (safeNext && !safeNext.startsWith("/staff/login")) {
    params.set("next", safeNext);
  }
  const qs = params.toString();
  return qs ? `/staff/login?${qs}` : "/staff/login";
}

/**
 * Enforce strict role-boundary check on post-login redirects so a stale
 * ?next=/admin/main/users URL NEVER sends a State Admin or District Admin
 * into a 403 page or infinite login loop.
 */
export function resolvePostStaffLoginTarget(
  role: string | null | undefined,
  workspacePath: string | null | undefined,
  nextPath: string | null | undefined,
): string {
  const fallback =
    workspacePath && workspacePath.startsWith("/")
      ? workspacePath
      : role === "developer_main_admin"
        ? "/admin/main"
        : role === "state_admin"
          ? "/admin/state"
          : role === "district_municipal_admin"
            ? "/admin/local"
            : "/profile/security";

  const safeNext = sanitizeNextPath(nextPath);
  if (!safeNext) return fallback;
  if (
    safeNext.startsWith("/staff/login") ||
    safeNext.startsWith("/login") ||
    safeNext.startsWith("/register")
  ) {
    return fallback;
  }
  if (safeNext.startsWith("/admin/main") && role !== "developer_main_admin") {
    return fallback;
  }
  if (
    safeNext.startsWith("/admin/state") &&
    role !== "state_admin" &&
    role !== "developer_main_admin"
  ) {
    return fallback;
  }
  if (safeNext.startsWith("/admin/local") && !isStaffRole(role)) {
    return fallback;
  }
  return safeNext;
}

/** Returns true if the signed-in staff role is allowed to stay on `pathname`. */
export function isStaffPathAllowedForRole(
  pathname: string | null | undefined,
  role: string | null | undefined,
): boolean {
  if (!pathname || !isStaffRole(role)) return false;
  if (pathname.startsWith("/admin/main")) {
    return role === "developer_main_admin";
  }
  if (pathname.startsWith("/admin/state")) {
    return role === "state_admin" || role === "developer_main_admin";
  }
  return true;
}

export function touchStaffActivity(now: number = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STAFF_LAST_ACTIVE_STORAGE_KEY, String(now));
  } catch {
    // Ignore storage quota or restricted browsing mode failures.
  }
}

export function readStaffLastActivity(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STAFF_LAST_ACTIVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function clearStaffActivity(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STAFF_LAST_ACTIVE_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
