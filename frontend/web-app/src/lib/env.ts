const rawApiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(
  /\/+$/,
  "",
);

// Use Next.js same-origin /api/v1/* rewrite in the browser so HttpOnly session & CSRF cookies
// stay first-party (preventing auto-logout in Vivaldi/Safari/Brave/Chrome) and skip CORS OPTIONS.
const useSameOriginProxy =
  typeof window !== "undefined" &&
  process.env.NODE_ENV !== "test" &&
  process.env.NEXT_PUBLIC_DISABLE_API_PROXY !== "true";

export const webEnv = {
  apiBaseUrl: useSameOriginProxy ? "" : rawApiBaseUrl,
  appProfile:
    process.env.NEXT_PUBLIC_APP_PROFILE === "production" ? "production" : "hackfusion_demo",
  googleClientId: (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim(),
  turnstileSiteKey: (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim(),
} as const;
