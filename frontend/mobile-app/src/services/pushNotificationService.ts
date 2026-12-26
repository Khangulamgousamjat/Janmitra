import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { JANMITRA_API_PATHS, sanitizeGrievanceId } from "@janmitra/shared";
import { apiRequest } from "@/services/apiClient";
import { NetworkService } from "@/services/networkService";
import { safeLogger } from "@/services/safeLogger";

export const PUSH_DEVICE_STORAGE_KEY = "janmitra_push_device_id_v1";
export const STAFF_OPS_CHANNEL_ID = "janmitra-staff-ops";

export type StaffAlertCategory = "ASSIGNMENT" | "SLA_ESCALATION" | "CLARIFICATION_REPLY";

export const ALLOWLISTED_ALERT_CATEGORIES: readonly StaffAlertCategory[] = [
  "ASSIGNMENT",
  "SLA_ESCALATION",
  "CLARIFICATION_REPLY",
] as const;

export interface StaffDeepLinkTarget {
  category: StaffAlertCategory;
  targetTab: 1 | 2 | 3;
  publicRef: string | null;
}

export interface StaffNotificationItem {
  id: string;
  category: StaffAlertCategory;
  title: string;
  body: string;
  publicRef: string | null;
  receivedAt: string;
  read: boolean;
  source: "PUSH" | "OUTBOX";
}

export type PushRegistrationStatus =
  | "IDLE"
  | "REGISTERED"
  | "PERMISSION_DENIED"
  | "UNAVAILABLE"
  | "BACKEND_PENDING"
  | "SKIPPED_NON_STAFF";

export interface PushRegistrationResult {
  status: PushRegistrationStatus;
  deviceId: string | null;
  message: string;
}

const SENSITIVE_FIELD_RE = /phone|mobile|email|otp|token|password|secret|authorization|cookie/i;

/**
 * Configures foreground notification presentation for operational staff alerts (SDK 51 / ~0.28).
 * Call safely once at module or app startup.
 */
export function configureNotificationHandler(): void {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch (err) {
    safeLogger.warn("notification_handler_init_failed", {
      reason: err instanceof Error ? err.message : "unknown",
    });
  }
}

/**
 * Returns true ONLY for the 3 operational admin/staff roles.
 * Citizens & Guests NEVER receive routine status push prompts or alerts (PRD v5.5).
 */
export function isStaffPushEligible(role: string | null | undefined): boolean {
  return (
    role === "district_municipal_admin" ||
    role === "state_admin" ||
    role === "developer_main_admin"
  );
}

/**
 * Strict Allowlisted Deep-Link Router (MOB-S07):
 * - Accepts ONLY ASSIGNMENT, SLA_ESCALATION, or CLARIFICATION_REPLY.
 * - Rejects unknown routes, external URLs, and payloads containing raw PII keys.
 * - Sanitizes Grievance IDs safely (no spaces/injection).
 */
export function resolveStaffDeepLink(rawData: unknown): StaffDeepLinkTarget | null {
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
    return null;
  }
  const record = rawData as Record<string, unknown>;

  // Hard security guard: reject payloads embedding PII/secrets in deep-link data!
  for (const key of Object.keys(record)) {
    if (SENSITIVE_FIELD_RE.test(key)) {
      safeLogger.warn("deeplink_rejected_sensitive_key", { key });
      return null;
    }
  }

  const rawCategory = String(record.event_type ?? record.category ?? "")
    .trim()
    .toUpperCase();

  if (!ALLOWLISTED_ALERT_CATEGORIES.includes(rawCategory as StaffAlertCategory)) {
    return null;
  }
  const category = rawCategory as StaffAlertCategory;

  const targetTab: 1 | 2 | 3 =
    category === "ASSIGNMENT" ? 1 : category === "SLA_ESCALATION" ? 2 : 3;

  const rawRef = record.public_reference ?? record.grievance_ref ?? record.publicRef;
  let publicRef: string | null = null;
  if (typeof rawRef === "string" && rawRef.trim().length > 0) {
    const cleaned = sanitizeGrievanceId(rawRef);
    // Strict Grievance ID shape guard (blocks arbitrary paths / URLs / scripts)
    if (/^GRV-[A-Z0-9-]+$/.test(cleaned)) {
      publicRef = cleaned;
    } else {
      return null;
    }
  }

  return { category, targetTab, publicRef };
}

/** Maps an incoming Expo notification into a safe UI item (or null if non-allowlisted). */
export function parseIncomingNotification(
  id: string,
  title: string | null | undefined,
  body: string | null | undefined,
  data: unknown,
): StaffNotificationItem | null {
  const target = resolveStaffDeepLink(data);
  if (!target) return null;
  return {
    id,
    category: target.category,
    title: (title ?? target.category.replace(/_/g, " ")).trim(),
    body: (body ?? "Tap to open the operational case.").trim(),
    publicRef: target.publicRef,
    receivedAt: new Date().toISOString(),
    read: false,
    source: "PUSH",
  };
}

/** Builds a safe non-PII deep-link URI string (no phone, email, OTP, or token). */
export function buildSafeDeepLinkUri(target: StaffDeepLinkTarget): string {
  const base = `janmitra://staff/${target.category.toLowerCase()}`;
  return target.publicRef ? `${base}?ref=${encodeURIComponent(target.publicRef)}` : base;
}

async function ensureAndroidOpsChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(STAFF_OPS_CHANNEL_ID, {
    name: "JanMitra Operational Alerts",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 150, 250],
    enableVibrate: true,
  });
}

async function savePushDeviceId(deviceId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PUSH_DEVICE_STORAGE_KEY, deviceId);
  } catch {
    // Non-fatal preference storage failure.
  }
}

export async function loadPushDeviceId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(PUSH_DEVICE_STORAGE_KEY);
  } catch {
    return null;
  }
}

async function clearPushDeviceId(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PUSH_DEVICE_STORAGE_KEY);
  } catch {
    // Non-fatal preference cleanup failure.
  }
}

/**
 * Staff Push Notification Service (Phase M10 / MOB-16):
 * - Requests OS permission ONLY after Staff sign-in (never prompts Guests or Citizens!).
 * - Registers device token strictly via FastAPI POST /api/v1/staff/devices.
 * - Gracefully handles missing FCM/APNs credentials (MOB-OPEN-002) or missing route (404/501).
 * - Deregisters cleanly on Staff Sign Out.
 */
export const pushNotificationService = {
  async registerForStaff(role: string): Promise<PushRegistrationResult> {
    if (!isStaffPushEligible(role)) {
      return {
        status: "SKIPPED_NON_STAFF",
        deviceId: null,
        message: "Routine status push notifications are disabled for non-staff roles (v5.5).",
      };
    }

    try {
      await ensureAndroidOpsChannel();

      const existingPerm = await Notifications.getPermissionsAsync();
      let finalStatus = existingPerm.status;
      if (finalStatus !== "granted") {
        const req = await Notifications.requestPermissionsAsync();
        finalStatus = req.status;
      }

      if (finalStatus !== "granted") {
        return {
          status: "PERMISSION_DENIED",
          deviceId: null,
          message: "Notification permission denied — in-app alerts remain active.",
        };
      }

      let expoToken: string;
      try {
        const tokenRes = await Notifications.getExpoPushTokenAsync();
        expoToken = tokenRes.data;
      } catch {
        return {
          status: "UNAVAILABLE",
          deviceId: null,
          message: "Push token unavailable in this simulator/build (FCM/APNs keys pending — MOB-OPEN-002).",
        };
      }

      if (!NetworkService.isOnline()) {
        return {
          status: "UNAVAILABLE",
          deviceId: null,
          message: "Offline — device registration will retry when back online.",
        };
      }

      try {
        const res = await apiRequest<{ device_id?: string }>(JANMITRA_API_PATHS.staffDevices, {
          method: "POST",
          body: {
            expo_push_token: expoToken,
            platform: Platform.OS === "ios" ? "IOS" : "ANDROID",
            channel_id: STAFF_OPS_CHANNEL_ID,
          },
          idempotencyKey: `jm-dev-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        });
        const deviceId = res.data?.device_id ?? expoToken.slice(-12);
        await savePushDeviceId(deviceId);
        return {
          status: "REGISTERED",
          deviceId,
          message: "Operational push alerts active for this device.",
        };
      } catch (err) {
        const statusCode =
          err && typeof err === "object" && "statusCode" in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 405 || statusCode === 501) {
          return {
            status: "BACKEND_PENDING",
            deviceId: null,
            message: "Server /staff/devices route pending deployment (MOB-OPEN-002). In-app alert feed works cleanly.",
          };
        }
        throw err;
      }
    } catch (err) {
      safeLogger.warn("staff_push_register_failed", {
        reason: err instanceof Error ? err.message : "unknown",
      });
      return {
        status: "UNAVAILABLE",
        deviceId: null,
        message: "Could not register device for push alerts right now.",
      };
    }
  },

  async deregisterOnSignOut(): Promise<void> {
    const deviceId = await loadPushDeviceId();
    try {
      if (deviceId && NetworkService.isOnline()) {
        await apiRequest(
          `${JANMITRA_API_PATHS.staffDevices}/${encodeURIComponent(deviceId)}`,
          { method: "DELETE", requireNetwork: false },
        );
      }
    } catch {
      // Best-effort deregistration during logout; never block session wipe!
    } finally {
      await clearPushDeviceId();
    }
  },

  /**
   * Optional operational feed sync from /api/v1/admin/notifications/outbox (audit.read).
   * Strictly filters to allowlisted staff alert event types and strips any sensitive fields.
   */
  async fetchOperationalOutboxAlerts(): Promise<StaffNotificationItem[]> {
    const res = await apiRequest<{
      items: {
        id: string;
        event_type: string;
        payload_safe?: Record<string, unknown>;
        created_at: string;
      }[];
    }>("/api/v1/admin/notifications/outbox");

    const rows = res.data?.items ?? [];
    const alerts: StaffNotificationItem[] = [];
    for (const row of rows) {
      const candidate = {
        event_type: row.event_type,
        public_reference: row.payload_safe?.public_reference,
      };
      const target = resolveStaffDeepLink(candidate);
      if (!target) continue;
      alerts.push({
        id: row.id,
        category: target.category,
        title: target.category.replace(/_/g, " "),
        body: target.publicRef
          ? `Operational event for ${target.publicRef}`
          : "Operational alert recorded.",
        publicRef: target.publicRef,
        receivedAt: row.created_at,
        read: false,
        source: "OUTBOX",
      });
    }
    return alerts;
  },
};
