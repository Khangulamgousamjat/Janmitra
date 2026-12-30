/**
 * Typed public environment configuration for JanMitra mobile app.
 * ONLY EXPO_PUBLIC_* non-secret values are permitted here.
 */
const DEFAULT_API_BASE_URL = "https://janmitra-gzz8.onrender.com";
const DEFAULT_TURNSTILE_SITE_KEY = "0x4AAAAAAHCoD0AJIhEQ4XIi";

export const mobileEnv = {
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, ""),
  appProfile:
    process.env.EXPO_PUBLIC_APP_PROFILE === "production" ? "production" : "hackfusion_demo",
  turnstileSiteKey: (
    process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY || DEFAULT_TURNSTILE_SITE_KEY
  ).trim(),
  googleClientId: (process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim(),
  sentryDsn: (process.env.EXPO_PUBLIC_SENTRY_DSN ?? "").trim(),
} as const;
