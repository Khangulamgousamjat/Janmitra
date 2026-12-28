const fs = require("node:fs");
const path = require("node:path");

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
  const hasGoogleServices = fs.existsSync(path.join(__dirname, "google-services.json"));
  const androidConfig = { ...(config.android || {}) };
  if (!hasGoogleServices) {
    delete androidConfig.googleServicesFile;
  }

  return {
    ...config,
    android: androidConfig,
    extra: {
      ...(config.extra || {}),
      apiBaseUrl,
      appProfile,
      googleClientId: (process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || "").trim(),
      turnstileSiteKey: (process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY || "").trim(),
      sentryDsn: (process.env.EXPO_PUBLIC_SENTRY_DSN || "").trim(),
    },
  };
};
