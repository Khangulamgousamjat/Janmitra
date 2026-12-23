import { JANMITRA_API_PATHS } from "@janmitra/shared";
import { apiRequest } from "@/lib/apiClient";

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

/** Read non-HttpOnly double-submit CSRF cookie (never holds auth bearer token). */
export function readCsrfCookie(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("jm_csrf="));
  return match ? decodeURIComponent(match.slice("jm_csrf=".length)) : undefined;
}

export async function registerCitizen(payload: {
  display_name: string;
  email: string;
  mobile: string;
  password: string;
  confirm_password: string;
  preferred_language: "en" | "hi" | "mr";
}) {
  return apiRequest<{
    email_masked: string;
    verification_required: boolean;
    resend_cooldown_seconds: number;
  }>(JANMITRA_API_PATHS.authRegister, {
    method: "POST",
    body: payload,
  });
}

export async function loginWithPassword(payload: {
  identifier: string;
  password: string;
  door: "citizen" | "staff";
  device_label?: string;
}) {
  return apiRequest<{
    mfa_required: boolean;
    email_masked?: string;
    resend_cooldown_seconds?: number;
    csrf_token?: string;
    user?: AuthUserProfile;
  }>(JANMITRA_API_PATHS.authLogin, {
    method: "POST",
    body: payload,
  });
}

export async function verifyOtp(payload: {
  email: string;
  purpose: OtpPurpose;
  otp: string;
  device_label?: string;
}) {
  return apiRequest<{
    verified: boolean;
    purpose: string;
    csrf_token?: string;
    user?: AuthUserProfile;
  }>(JANMITRA_API_PATHS.authVerifyOtp, {
    method: "POST",
    body: payload,
  });
}

export async function resendOtp(payload: { email: string; purpose: OtpPurpose }) {
  return apiRequest<{
    sent: boolean;
    email_masked?: string;
    resend_cooldown_seconds: number;
  }>(JANMITRA_API_PATHS.authResendOtp, {
    method: "POST",
    body: payload,
  });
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

export async function forgotPassword(email: string) {
  return apiRequest<{
    sent: boolean;
    message: string;
    resend_cooldown_seconds: number;
  }>(JANMITRA_API_PATHS.authForgotPassword, {
    method: "POST",
    body: { email },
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

export async function fetchMe() {
  return apiRequest<{ user: AuthUserProfile; csrf_token: string }>(JANMITRA_API_PATHS.authMe);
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
  return apiRequest<{ logged_out: boolean }>(JANMITRA_API_PATHS.authLogout, {
    method: "POST",
    csrfToken: readCsrfCookie(),
  });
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
