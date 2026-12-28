"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { logoutAccount } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { broadcastLogout } from "@/lib/logoutChannel";
import {
  buildStaffLoginRedirect,
  clearStaffActivity,
  isStaffRole,
  readStaffLastActivity,
  STAFF_IDLE_TIMEOUT_MS,
  STAFF_LAST_ACTIVE_STORAGE_KEY,
  touchStaffActivity,
} from "@/lib/safeRedirect";

const CHECK_INTERVAL_MS = 15_000;
const WRITE_THROTTLE_MS = 5_000;

/**
 * Staff / Admin 30-minute idle auto-logout guard.
 *
 * - Runs strictly for non-citizen staff/admin roles (`district_municipal_admin`,
 *   `state_admin`, `developer_main_admin`).
 * - Citizens are NEVER timed out and remain signed in until manual sign-out or
 *   clearing browser data.
 * - Syncs last real interaction timestamp across open tabs via localStorage
 *   (`jm_staff_last_active_v1` numeric timestamp only — ZERO tokens or PII).
 */
export function StaffIdleGuard({
  onIdleLogout,
}: {
  onIdleLogout?: (message: string) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const sessionUser = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const active = isStaffRole(sessionUser?.role);
  const loggingOutRef = useRef(false);
  const lastWriteRef = useRef(0);
  const pathnameRef = useRef(pathname);
  const onIdleLogoutRef = useRef(onIdleLogout);
  pathnameRef.current = pathname;
  onIdleLogoutRef.current = onIdleLogout;

  useEffect(() => {
    if (!active) {
      loggingOutRef.current = false;
      return;
    }

    const mountTime = Date.now();
    if (readStaffLastActivity() === null) {
      touchStaffActivity(mountTime);
      lastWriteRef.current = mountTime;
    }

    const expireSession = () => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      clearStaffActivity();
      void logoutAccount()
        .catch(() => {})
        .finally(() => {
          broadcastLogout("staff");
          onIdleLogoutRef.current?.(
            "You were signed out after 30 minutes of inactivity.",
          );
          const currentPath =
            typeof window !== "undefined"
              ? `${window.location.pathname}${window.location.search}`
              : pathnameRef.current || "/admin/local";
          router.replace(buildStaffLoginRedirect(currentPath, "idle"));
        });
    };

    const checkIdle = () => {
      const lastActive = readStaffLastActivity() ?? mountTime;
      if (Date.now() - lastActive >= STAFF_IDLE_TIMEOUT_MS) {
        expireSession();
        return true;
      }
      return false;
    };

    // Check immediately on mount (catches tabs reopened after >30 min away).
    if (checkIdle()) {
      return;
    }

    const recordActivity = (force: boolean) => {
      if (loggingOutRef.current) return;
      const now = Date.now();
      const lastActive = readStaffLastActivity();
      if (lastActive !== null && now - lastActive >= STAFF_IDLE_TIMEOUT_MS) {
        expireSession();
        return;
      }
      if (force || now - lastWriteRef.current >= WRITE_THROTTLE_MS) {
        touchStaffActivity(now);
        lastWriteRef.current = now;
      }
    };

    const onDiscreteActivity = () => recordActivity(true);
    const onPassiveActivity = () => recordActivity(false);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STAFF_LAST_ACTIVE_STORAGE_KEY && event.newValue === null) {
        // Another tab cleared staff activity during logout / idle expiry.
        if (!loggingOutRef.current) {
          checkIdle();
        }
      }
    };

    window.addEventListener("pointerdown", onDiscreteActivity, { passive: true });
    window.addEventListener("keydown", onDiscreteActivity, { passive: true });
    window.addEventListener("click", onDiscreteActivity, { passive: true });
    window.addEventListener("touchstart", onDiscreteActivity, { passive: true });
    window.addEventListener("mousemove", onPassiveActivity, { passive: true });
    window.addEventListener("scroll", onPassiveActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onStorage);

    const interval = window.setInterval(checkIdle, CHECK_INTERVAL_MS);

    return () => {
      window.removeEventListener("pointerdown", onDiscreteActivity);
      window.removeEventListener("keydown", onDiscreteActivity);
      window.removeEventListener("click", onDiscreteActivity);
      window.removeEventListener("touchstart", onDiscreteActivity);
      window.removeEventListener("mousemove", onPassiveActivity);
      window.removeEventListener("scroll", onPassiveActivity);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onStorage);
      window.clearInterval(interval);
    };
  }, [active, router]);

  return null;
}
