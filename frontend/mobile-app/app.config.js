/**
 * Expo dynamic config — loads ONLY public non-secret EXPO_PUBLIC_* variables!
 * NEVER place LLM API keys, SMTP credentials, DB URLs, or Firebase keys here.
 */
module.exports = ({ config }) => {
  const apiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || "https://janmitra-gzz8.onrender.com").replace(
    /\/+$/,
    "",
  );
  const appProfile =
    process.env.EXPO_PUBLIC_APP_PROFILE === "production" ? "production" : "hackfusion_demo";

  return {
    ...config,
    extra: {
      // MOB-OPEN-001: owner must confirm final Android package / iOS bundleIdentifier / EAS projectId before store builds.
      apiBaseUrl,
      appProfile,
      googleClientId: (process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || "").trim(),
      turnstileSiteKey: (process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY || "").trim(),
      sentryDsn: (process.env.EXPO_PUBLIC_SENTRY_DSN || "").trim(),
    },
  };
};
