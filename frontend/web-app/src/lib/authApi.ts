import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { ApiClientError, apiRequest } from "@/lib/apiClient";
import { clearCsrfToken, getCsrfToken, setCsrfToken, setSessionPreview } from "@/lib/csrfStore";
import {
  clearStaffActivity,
  isStaffRole,
  readStaffLastActivity,
  touchStaffActivity,
} from "@/lib/safeRedirect";

export interface AuthUserProfile {
  id: string;
  display_name: string;
  email_masked: string;
  email: string | null;
  mobile_e164: string | null;
  role: "citizen" | "district_municipal_admin" | "state_admin" | "developer_main_admin";
  permissions: string[];
  workspace_path: string;
  preferred_language: string;
  account_status: string;
  email_verified: boolean;
  must_complete_profile: boolean;
}

export interface ActiveSessionItem {
  id: string;
  device_label: string;
  client_type: string;
  issued_at: string;
  last_active_at: string;
  is_current: boolean;
}

export type OtpPurpose =
  | "SIGNUP"
  | "STAFF_LOGIN_MFA"
  | "PASSWORD_RESET"
  | "CONTACT_CHANGE"
  | "ACCOUNT_DELETE";

/** Read active double-submit CSRF token (in-memory first for cross-origin, cookie fallback). */
export function readCsrfCookie(): string | undefined {
  return getCsrfToken();
}

export async function registerCitizen(
  payload: {
    display_name: string;
    email: string;
    mobile: string;
    password: string;
    confirm_password: string;
    preferred_language: "en" | "hi" | "mr";
  },
  captchaToken?: string | null,
) {
  return apiRequest<{
    email_masked: string;
    verification_required: boolean;
    resend_cooldown_seconds: number;
  }>(JANMITRA_API_PATHS.authRegister, {
    method: "POST",
    body: payload,
    captchaToken,
  });
}

export async function loginWithPassword(
  payload: {
    identifier: string;
    password: string;
    door: "citizen" | "staff";
    device_label?: string;
  },
  captchaToken?: string | null,
) {
  const res = await apiRequest<{
    mfa_required: boolean;
    email_masked?: string;
    resend_cooldown_seconds?: number;
    csrf_token?: string;
    user?: AuthUserProfile;
  }>(JANMITRA_API_PATHS.authLogin, {
    method: "POST",
    body: payload,
    captchaToken,
  });
  setCsrfToken(res.data?.csrf_token);
  if (res.data?.user) {
    invalidateMeCache();
    setSessionPreview(res.data.user);
    if (isStaffRole(res.data.user.role)) {
      touchStaffActivity();
    }
  }
  return res;
}

export async function verifyOtp(payload: {
  email: string;
  purpose: OtpPurpose;
  otp: string;
  device_label?: string;
}) {
  const res = await apiRequest<{
    verified: boolean;
    purpose: string;
    csrf_token?: string;
    user?: AuthUserProfile;
  }>(JANMITRA_API_PATHS.authVerifyOtp, {
    method: "POST",
    body: payload,
  });
  setCsrfToken(res.data?.csrf_token);
  if (payload.purpose === "STAFF_LOGIN_MFA" && res.data?.user) {
    invalidateMeCache();
    setSessionPreview(res.data.user);
    touchStaffActivity();
  }
  return res;
}

export async function resendOtp(
  payload: { email: string; purpose: OtpPurpose },
  captchaToken?: string | null,
) {
  return apiRequest<{
    sent: boolean;
    email_masked?: string;
    resend_cooldown_seconds: number;
  }>(JANMITRA_API_PATHS.authResendOtp, {
    method: "POST",
    body: payload,
    captchaToken,
  });
}

export async function loginWithGoogle(idToken: string) {
  const res = await apiRequest<{
    csrf_token: string;
    user: AuthUserProfile;
  }>(JANMITRA_API_PATHS.authGoogle, {
    method: "POST",
    body: { id_token: idToken },
  });
  setCsrfToken(res.data?.csrf_token);
  if (res.data?.user) {
    invalidateMeCache();
    setSessionPreview(res.data.user);
    if (isStaffRole(res.data.user.role)) {
      touchStaffActivity();
    }
  }
  return res;
}

export async function completeGoogleOnboarding(payload: {
  display_name: string;
  mobile: string;
}) {
  return apiRequest<{ user: AuthUserProfile }>("/api/v1/auth/google/onboarding", {
    method: "POST",
    body: payload,
    csrfToken: readCsrfCookie(),
  });
}

export async function forgotPassword(email: string, captchaToken?: string | null) {
  return apiRequest<{
    sent: boolean;
    message: string;
    resend_cooldown_seconds: number;
  }>(JANMITRA_API_PATHS.authForgotPassword, {
    method: "POST",
    body: { email },
    captchaToken,
  });
}

export async function resetPassword(payload: {
  email: string;
  otp: string;
  new_password: string;
  confirm_password: string;
}) {
  return apiRequest<{ reset: boolean }>("/api/v1/auth/reset-password", {
    method: "POST",
    body: payload,
  });
}

export async function changePassword(payload: {
  current_password: string;
  new_password: string;
  confirm_password: string;
  revoke_other_sessions: boolean;
}) {
  return apiRequest<{ changed: boolean; revoked_other_sessions: number }>(
    JANMITRA_API_PATHS.authChangePassword,
    {
      method: "POST",
      body: payload,
      csrfToken: readCsrfCookie(),
    },
  );
}

let pendingSilentMe: ReturnType<typeof runFetchMe> | null = null;
let cachedMeResult: Awaited<ReturnType<typeof runFetchMe>> | null = null;
let cachedMeAt = 0;
const ME_CACHE_TTL_MS = 30_000;

export function invalidateMeCache(): void {
  cachedMeResult = null;
  cachedMeAt = 0;
}

async function runFetchMe(options?: { skipIdleRefresh?: boolean }) {
  try {
    const res = await apiRequest<{ user: AuthUserProfile; csrf_token: string }>(
      JANMITRA_API_PATHS.authMe,
      { skipIdleRefresh: options?.skipIdleRefresh },
    );
    setCsrfToken(res.data?.csrf_token);
    const user = res.data?.user ?? null;
    setSessionPreview(user);
    if (user && isStaffRole(user.role) && readStaffLastActivity() === null) {
      touchStaffActivity();
    }
    cachedMeResult = res;
    cachedMeAt = Date.now();
    return res;
  } catch (err) {
    if (err instanceof ApiClientError && err.statusCode === 401) {
      invalidateMeCache();
      clearCsrfToken();
      clearStaffActivity();
    }
    throw err;
  }
}

export async function fetchMe(options?: { skipIdleRefresh?: boolean; force?: boolean }) {
  if (
    !options?.force &&
    cachedMeResult &&
    Date.now() - cachedMeAt < ME_CACHE_TTL_MS
  ) {
    return cachedMeResult;
  }
  if (!pendingSilentMe) {
    pendingSilentMe = runFetchMe(options).finally(() => {
      pendingSilentMe = null;
    });
  }
  return pendingSilentMe;
}

export async function listActiveSessions() {
  return apiRequest<{ items: ActiveSessionItem[]; total: number }>(
    JANMITRA_API_PATHS.authSessions,
  );
}

export async function revokeSession(sessionId: string) {
  return apiRequest<{ revoked: boolean; id: string }>(
    `${JANMITRA_API_PATHS.authSessions}/${encodeURIComponent(sessionId)}`,
    {
      method: "DELETE",
      csrfToken: readCsrfCookie(),
    },
  );
}

export async function revokeOtherSessions() {
  return apiRequest<{ revoked_count: number }>(`${JANMITRA_API_PATHS.authSessions}/others`, {
    method: "DELETE",
    csrfToken: readCsrfCookie(),
  });
}

export async function logoutAccount() {
  try {
    return await apiRequest<{ logged_out: boolean }>(JANMITRA_API_PATHS.authLogout, {
      method: "POST",
      csrfToken: readCsrfCookie(),
    });
  } finally {
    invalidateMeCache();
    clearCsrfToken();
    clearStaffActivity();
  }
}

export async function requestDeleteAccountOtp() {
  return apiRequest<{
    sent: boolean;
    email_masked: string;
    resend_cooldown_seconds: number;
  }>("/api/v1/account/delete/request-otp", {
    method: "POST",
    csrfToken: readCsrfCookie(),
  });
}

export async function confirmDeleteAccount(payload: { otp: string; reason: string }) {
  return apiRequest<{ deleted: boolean }>(JANMITRA_API_PATHS.deleteAccount, {
    method: "DELETE",
    body: payload,
    csrfToken: readCsrfCookie(),
  });
}
