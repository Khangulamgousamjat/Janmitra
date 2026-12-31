import {
  JANMITRA_API_PATHS,
  type ActiveSession,
  type AuthUser,
  type LocaleCode,
} from "@janmitra/shared";
import { abortAllPendingRequests, apiRequest } from "@/services/apiClient";
import { NetworkService } from "@/services/networkService";
import { secureTokenService } from "@/services/secureTokenService";

export type OtpPurpose =
  | "SIGNUP"
  | "PASSWORD_RESET"
  | "CONTACT_CHANGE"
  | "ACCOUNT_DELETE";

function newIdempotencyKey(): string {
  return `jm-auth-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Typed mobile Auth Service (MOB-R01..R07 / MOB-S01):
 * - All unauthenticated auth endpoints pass skipAuth: true so a wrong password (401)
 *   NEVER wipes an unrelated session or triggers SessionExpiredDialog.
 * - Session tokens persist strictly inside expo-secure-store (never AsyncStorage!).
 */
export const authService = {
  async registerCitizen(
    payload: {
      display_name: string;
      email: string;
      mobile: string;
      password: string;
      confirm_password: string;
      preferred_language: LocaleCode;
    },
    captchaToken?: string | null,
  ) {
    NetworkService.requireOnline("create your account");
    return apiRequest<{
      email_masked: string;
      verification_required: boolean;
      resend_cooldown_seconds: number;
    }>(JANMITRA_API_PATHS.authRegister, {
      method: "POST",
      body: payload,
      skipAuth: true,
      captchaToken,
      idempotencyKey: newIdempotencyKey(),
    });
  },

  async loginWithPassword(
    payload: {
      identifier: string;
      password: string;
      door?: "citizen";
      device_label?: string;
    },
    captchaToken?: string | null,
  ) {
    NetworkService.requireOnline("sign in");
    const res = await apiRequest<{
      mfa_required: boolean;
      email_masked?: string;
      resend_cooldown_seconds?: number;
      session_token?: string;
      token_type?: string;
      user?: AuthUser;
    }>(JANMITRA_API_PATHS.authLogin, {
      method: "POST",
      body: {
        ...payload,
        door: "citizen",
        device_label: payload.device_label ?? "JanMitra Citizen Mobile App",
      },
      skipAuth: true,
      captchaToken,
    });
    if (res.data?.session_token) {
      await secureTokenService.setToken(res.data.session_token);
    }
    return res;
  },

  async verifyOtp(payload: {
    email: string;
    purpose: OtpPurpose;
    otp: string;
    device_label?: string;
  }) {
    NetworkService.requireOnline("verify OTP");
    const res = await apiRequest<{
      verified: boolean;
      purpose: string;
      session_token?: string;
      token_type?: string;
      user?: AuthUser;
    }>(JANMITRA_API_PATHS.authVerifyOtp, {
      method: "POST",
      body: { ...payload, device_label: payload.device_label ?? "JanMitra Mobile App" },
      skipAuth: true,
    });
    if (res.data?.session_token) {
      await secureTokenService.setToken(res.data.session_token);
    }
    return res;
  },

  async resendOtp(
    payload: { email: string; purpose: OtpPurpose },
    captchaToken?: string | null,
  ) {
    NetworkService.requireOnline("resend OTP");
    return apiRequest<{
      sent: boolean;
      email_masked?: string;
      resend_cooldown_seconds: number;
    }>(JANMITRA_API_PATHS.authResendOtp, {
      method: "POST",
      body: payload,
      skipAuth: true,
      captchaToken,
    });
  },

  async loginWithGoogle(idToken: string) {
    NetworkService.requireOnline("sign in with Google");
    const res = await apiRequest<{
      session_token?: string;
      token_type?: string;
      user: AuthUser;
    }>(JANMITRA_API_PATHS.authGoogle, {
      method: "POST",
      body: { id_token: idToken, device_label: "JanMitra Mobile App" },
      skipAuth: true,
    });
    if (res.data?.session_token) {
      await secureTokenService.setToken(res.data.session_token);
    }
    return res;
  },

  async completeGoogleOnboarding(payload: { display_name: string; mobile: string }) {
    NetworkService.requireOnline("save your profile");
    return apiRequest<{ user: AuthUser }>(JANMITRA_API_PATHS.authGoogleOnboarding, {
      method: "POST",
      body: payload,
    });
  },

  async forgotPassword(email: string, captchaToken?: string | null) {
    NetworkService.requireOnline("request a password reset code");
    return apiRequest<{
      sent: boolean;
      message: string;
      resend_cooldown_seconds: number;
    }>(JANMITRA_API_PATHS.authForgotPassword, {
      method: "POST",
      body: { email },
      skipAuth: true,
      captchaToken,
    });
  },

  async resetPassword(payload: {
    email: string;
    otp: string;
    new_password: string;
    confirm_password: string;
  }) {
    NetworkService.requireOnline("reset your password");
    return apiRequest<{ reset: boolean }>(JANMITRA_API_PATHS.authResetPassword, {
      method: "POST",
      body: payload,
      skipAuth: true,
    });
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
    revoke_other_sessions: boolean;
  }) {
    NetworkService.requireOnline("change your password");
    return apiRequest<{ changed: boolean; revoked_other_sessions: number }>(
      JANMITRA_API_PATHS.authChangePassword,
      {
        method: "POST",
        body: payload,
        idempotencyKey: newIdempotencyKey(),
      },
    );
  },

  async fetchMe(options?: {
    skipIdleRefresh?: boolean;
    timeoutMs?: number;
    maxAttempts?: number;
    suppressSessionExpired?: boolean;
  }) {
    return apiRequest<{ user: AuthUser }>(JANMITRA_API_PATHS.authMe, {
      skipIdleRefresh: options?.skipIdleRefresh,
      timeoutMs: options?.timeoutMs,
      maxAttempts: options?.maxAttempts,
      suppressSessionExpired: options?.suppressSessionExpired,
    });
  },

  async listActiveSessions() {
    return apiRequest<{ items: ActiveSession[]; total: number }>(
      JANMITRA_API_PATHS.authSessions,
    );
  },

  async revokeSession(sessionId: string) {
    NetworkService.requireOnline("revoke session");
    return apiRequest<{ revoked: boolean; id: string }>(
      `${JANMITRA_API_PATHS.authSessions}/${encodeURIComponent(sessionId)}`,
      { method: "DELETE" },
    );
  },

  async revokeOtherSessions() {
    NetworkService.requireOnline("sign out other devices");
    return apiRequest<{ revoked_count: number }>(`${JANMITRA_API_PATHS.authSessions}/others`, {
      method: "DELETE",
    });
  },

  async logoutAccount() {
    try {
      if (secureTokenService.getCachedToken() && NetworkService.isOnline()) {
        await apiRequest<{ logged_out: boolean }>(JANMITRA_API_PATHS.authLogout, {
          method: "POST",
          requireNetwork: false,
        });
      }
    } finally {
      abortAllPendingRequests();
      await secureTokenService.clearToken();
    }
  },

  async requestDeleteAccountOtp() {
    NetworkService.requireOnline("request deletion OTP");
    return apiRequest<{
      sent: boolean;
      email_masked: string;
      resend_cooldown_seconds: number;
    }>(JANMITRA_API_PATHS.accountDeleteRequestOtp, {
      method: "POST",
    });
  },

  async confirmDeleteAccount(payload: { otp: string; reason: string }) {
    NetworkService.requireOnline("delete your account");
    const res = await apiRequest<{ deleted: boolean }>(JANMITRA_API_PATHS.deleteAccount, {
      method: "DELETE",
      body: payload,
    });
    abortAllPendingRequests();
    await secureTokenService.clearToken();
    return res;
  },
};
