export const webEnv = {
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, ""),
  appProfile:
    process.env.NEXT_PUBLIC_APP_PROFILE === "production" ? "production" : "hackfusion_demo",
} as const;
