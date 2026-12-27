import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { mobileEnv } from "@/config/env";
import { Radii, useAppTheme } from "@/theme";

interface SecurityConfigState {
  enabled: boolean;
  siteKey: string;
}

let cachedMobileSecurityCfg: SecurityConfigState | null = null;
let inflightMobileCfg: Promise<SecurityConfigState> | null = null;

async function loadMobileSecurityConfig(): Promise<SecurityConfigState> {
  if (cachedMobileSecurityCfg) return cachedMobileSecurityCfg;
  if (inflightMobileCfg) return inflightMobileCfg;

  inflightMobileCfg = fetch(`${mobileEnv.apiBaseUrl}/api/v1/public/security-config`, {
    method: "GET",
    headers: { Accept: "application/json" },
  })
    .then(async (resp) => {
      if (!resp.ok) throw new Error("unavailable");
      const json = (await resp.json()) as {
        data?: { captcha_enabled?: boolean; turnstile_site_key?: string };
      };
      const siteKey = (json.data?.turnstile_site_key || "").trim();
      const enabled = Boolean(json.data?.captcha_enabled && siteKey);
      const resolved = { enabled, siteKey };
      cachedMobileSecurityCfg = resolved;
      return resolved;
    })
    .catch(() => {
      const resolved = { enabled: false, siteKey: "" };
      cachedMobileSecurityCfg = resolved;
      return resolved;
    })
    .finally(() => {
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
 * - Auto-syncs live enabled flag & public site key from FastAPI /api/v1/public/security-config.
 * - Renders nothing cleanly when CAPTCHA_ENABLED=false.
 * - Verification ALWAYS happens strictly server-side in FastAPI.
 */
export function TurnstileWidgetNative({
  action,
  onVerify,
  resetSignal = 0,
}: TurnstileWidgetNativeProps) {
  const { colors } = useAppTheme();
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const [cfg, setCfg] = useState<SecurityConfigState>(
    cachedMobileSecurityCfg ?? { enabled: false, siteKey: "" },
  );

  useEffect(() => {
    let active = true;
    void loadMobileSecurityConfig().then((resolved) => {
      if (active) setCfg(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  const html = useMemo(() => {
    if (!cfg.enabled || !cfg.siteKey) return "";
    const safeKey = JSON.stringify(cfg.siteKey);
    const safeAction = JSON.stringify(action);
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
  <style>
    body { margin: 0; padding: 4px 0; background: transparent; display: flex; justify-content: center; }
  </style>
</head>
<body>
  <div id="ts-container"></div>
  <script>
    function post(type, token) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, token: token || "" }));
    }
    window.addEventListener("load", function () {
      if (!window.turnstile) { post("error", ""); return; }
      window.turnstile.render("#ts-container", {
        sitekey: ${safeKey},
        action: ${safeAction},
        theme: "light",
        appearance: "interaction-only",
        callback: function (t) { post("verified", t); },
        "expired-callback": function () { post("expired", ""); },
        "error-callback": function () { post("error", ""); }
      });
    });
  </script>
</body>
</html>`;
  }, [cfg.enabled, cfg.siteKey, action]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as { type?: string; token?: string };
      if (msg.type === "verified" && typeof msg.token === "string" && msg.token.length > 0) {
        onVerifyRef.current(msg.token);
      } else {
        onVerifyRef.current(null);
      }
    } catch {
      onVerifyRef.current(null);
    }
  };

  if (!cfg.enabled || !cfg.siteKey) {
    return null;
  }

  return (
    <View style={[styles.wrap, { borderColor: colors.borderSubtle }]}>
      <WebView
        key={`ts-${action}-${resetSignal}`}
        originWhitelist={["https://challenges.cloudflare.com", "https://*", "about:blank"]}
        source={{ html, baseUrl: "https://janmitra-gk.vercel.app" }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled={false}
        scrollEnabled={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 76,
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
