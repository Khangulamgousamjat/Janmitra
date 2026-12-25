/**
 * Typed public environment configuration for JanMitra mobile app.
 * ONLY EXPO_PUBLIC_* non-secret values are permitted here.
 */
export const mobileEnv = {
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://janmitra-gzz8.onrender.com").replace(
    /\/+$/,
    "",
  ),
  appProfile:
    process.env.EXPO_PUBLIC_APP_PROFILE === "production" ? "production" : "hackfusion_demo",
  googleClientId: (process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim(),
  sentryDsn: (process.env.EXPO_PUBLIC_SENTRY_DSN ?? "").trim(),
} as const;
