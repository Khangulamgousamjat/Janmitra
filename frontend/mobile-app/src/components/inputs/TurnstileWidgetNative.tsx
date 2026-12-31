import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Feather } from "@expo/vector-icons";
import { mobileEnv } from "@/config/env";
import { Radii, resolveFont, useAppTheme } from "@/theme";

interface SecurityConfigState {
  enabled: boolean;
  siteKey: string;
}

let cachedMobileSecurityCfg: SecurityConfigState | null = null;
let inflightMobileCfg: Promise<SecurityConfigState> | null = null;

function getFallbackConfig(): SecurityConfigState {
  const key = mobileEnv.turnstileSiteKey;
  return key ? { enabled: true, siteKey: key } : { enabled: false, siteKey: "" };
}

async function loadMobileSecurityConfig(): Promise<SecurityConfigState> {
  if (cachedMobileSecurityCfg) return cachedMobileSecurityCfg;
  if (inflightMobileCfg) return inflightMobileCfg;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  inflightMobileCfg = fetch(`${mobileEnv.apiBaseUrl}/api/v1/public/security-config`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: controller.signal,
  })
    .then(async (resp) => {
      if (!resp.ok) throw new Error("unavailable");
      const json = (await resp.json()) as {
        data?: { captcha_enabled?: boolean; turnstile_site_key?: string };
      };
      const siteKey = (json.data?.turnstile_site_key || mobileEnv.turnstileSiteKey || "").trim();
      const enabled = Boolean(json.data?.captcha_enabled && siteKey);
      const resolved = { enabled, siteKey };
      cachedMobileSecurityCfg = resolved;
      return resolved;
    })
    .catch(() => {
      // NEVER permanently cache disabled=false on cold-start timeout!
      return getFallbackConfig();
    })
    .finally(() => {
      clearTimeout(timer);
      inflightMobileCfg = null;
    });

  return inflightMobileCfg;
}

interface TurnstileWidgetNativeProps {
  action: string;
  onVerify: (token: string | null) => void;
  resetSignal?: number;
}

/**
 * Cloudflare Turnstile CAPTCHA widget (Mobile — react-native-webview):
 * - Uses public EXPO_PUBLIC_TURNSTILE_SITE_KEY immediately while syncing live backend config.
 * - Never permanently caches failure on Render cold start.
 * - Forces appearance: "always" and polls window.turnstile reliably.
 * - Verification ALWAYS happens strictly server-side in FastAPI.
 */
export function TurnstileWidgetNative({
  action,
  onVerify,
  resetSignal = 0,
}: TurnstileWidgetNativeProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const [cfg, setCfg] = useState<SecurityConfigState>(
    () => cachedMobileSecurityCfg ?? getFallbackConfig(),
  );
  const [status, setStatus] = useState<"loading" | "ready" | "verified" | "error">("loading");
  const [manualReload, setManualReload] = useState(0);

  useEffect(() => {
    let active = true;
    void loadMobileSecurityConfig().then((resolved) => {
      if (active) setCfg(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setStatus("loading");
    onVerifyRef.current(null);
  }, [resetSignal, manualReload]);

  // Surface a helpful Reload control if Cloudflare challenge stalls on a slow Android WebView.
  useEffect(() => {
    if (status !== "loading") return;
    const t = setTimeout(() => {
      setStatus((cur) => (cur === "loading" ? "error" : cur));
    }, 15_000);
    return () => clearTimeout(t);
  }, [status, resetSignal, manualReload]);

  const html = useMemo(() => {
    if (!cfg.enabled || !cfg.siteKey) return "";
    const safeKey = JSON.stringify(cfg.siteKey);
    const safeAction = JSON.stringify(action);
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
  <style>
    html, body { margin: 0; padding: 0; background: transparent; overflow: hidden; }
    body { min-height: 78px; display: flex; align-items: center; justify-content: center; }
  </style>
</head>
<body>
  <div id="ts-container"></div>
  <script>
    function post(type, token) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, token: token || "" }));
      }
    }
    var rendered = false;
    var attempts = 0;
    function tryRender() {
      attempts += 1;
      if (rendered) return;
      if (window.turnstile && typeof window.turnstile.render === "function") {
        rendered = true;
        post("ready", "");
        try {
          window.turnstile.render("#ts-container", {
            sitekey: ${safeKey},
            action: ${safeAction},
            theme: "light",
            appearance: "always",
            callback: function (t) { post("verified", t); },
            "expired-callback": function () { post("expired", ""); },
            "error-callback": function () { post("error", ""); }
          });
        } catch (e) {
          post("error", "");
        }
        return;
      }
      if (attempts >= 80) {
        post("error", "");
        return;
      }
      setTimeout(tryRender, 125);
    }
    tryRender();
  </script>
</body>
</html>`;
  }, [cfg.enabled, cfg.siteKey, action]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as { type?: string; token?: string };
      if (msg.type === "ready") {
        setStatus("ready");
      } else if (msg.type === "verified" && typeof msg.token === "string" && msg.token.length > 0) {
        setStatus("verified");
        onVerifyRef.current(msg.token);
      } else if (msg.type === "expired") {
        setStatus("ready");
        onVerifyRef.current(null);
      } else {
        setStatus("error");
        onVerifyRef.current(null);
      }
    } catch {
      setStatus("error");
      onVerifyRef.current(null);
    }
  };

  if (!cfg.enabled || !cfg.siteKey) {
    return null;
  }

  return (
    <View style={styles.outer}>
      <View style={[styles.wrap, { borderColor: colors.borderSubtle, backgroundColor: colors.surface }]}>
        {status === "loading" && (
          <View style={styles.overlay}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.overlayTxt, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              Loading security check…
            </Text>
          </View>
        )}
        <WebView
          key={`ts-${action}-${resetSignal}-${manualReload}`}
          originWhitelist={["https://challenges.cloudflare.com", "https://janmitra-gk.vercel.app", "https://*", "about:blank"]}
          source={{ html, baseUrl: "https://janmitra-gk.vercel.app" }}
          onMessage={handleMessage}
          onError={() => {
            setStatus("error");
            onVerifyRef.current(null);
          }}
          javaScriptEnabled
          domStorageEnabled
          thirdPartyCookiesEnabled
          sharedCookiesEnabled
          scrollEnabled={false}
          mixedContentMode="never"
          style={styles.webview}
        />
      </View>

      {status === "verified" && (
        <View style={styles.errRow}>
          <Feather name="check-circle" size={13} color={colors.statusSuccess} />
          <Text style={[styles.errTxt, { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
            Security check verified.
          </Text>
        </View>
      )}

      {status === "error" && (
        <View style={styles.errRow}>
          <Feather name="alert-circle" size={13} color={colors.statusDanger} />
          <Text style={[styles.errTxt, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            Security check could not load. Check internet and retry.
          </Text>
          <Pressable onPress={() => setManualReload((v) => v + 1)} hitSlop={8}>
            <Text style={[styles.retryTxt, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
              Reload
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    gap: 6,
  },
  wrap: {
    height: 86,
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    pointerEvents: "none",
  },
  overlayTxt: {
    fontSize: 12,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  errRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  errTxt: {
    fontSize: 12,
    flex: 1,
  },
  retryTxt: {
    fontSize: 12,
    textDecorationLine: "underline",
  },
});
