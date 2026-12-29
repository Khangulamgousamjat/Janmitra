"use client";

import { useEffect, useRef, useState } from "react";
import { webEnv } from "@/lib/env";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          appearance?: "always" | "execute" | "interaction-only";
          action?: string;
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

interface SecurityConfigState {
  loaded: boolean;
  enabled: boolean;
  siteKey: string;
}

let cachedSecurityConfig: SecurityConfigState | null = null;
let inflightConfigPromise: Promise<SecurityConfigState> | null = null;

async function fetchPublicSecurityConfig(): Promise<SecurityConfigState> {
  if (cachedSecurityConfig) return cachedSecurityConfig;
  if (inflightConfigPromise) return inflightConfigPromise;

  inflightConfigPromise = fetch(`${webEnv.apiBaseUrl}/api/v1/public/security-config`, {
    method: "GET",
    headers: { Accept: "application/json" },
  })
    .then(async (resp) => {
      if (!resp.ok) throw new Error("security-config unavailable");
      const json = (await resp.json()) as {
        data?: { captcha_enabled?: boolean; turnstile_site_key?: string };
      };
      const enabled = Boolean(json.data?.captcha_enabled);
      const siteKey = (json.data?.turnstile_site_key || webEnv.turnstileSiteKey || "").trim();
      const resolved = { loaded: true, enabled: enabled && siteKey.length > 0, siteKey };
      cachedSecurityConfig = resolved;
      return resolved;
    })
    .catch(() => {
      // Do NOT permanently cache failed fetches — retry on next modal/page mount.
      const fallbackSiteKey = webEnv.turnstileSiteKey.trim();
      return {
        loaded: true,
        enabled: fallbackSiteKey.length > 0,
        siteKey: fallbackSiteKey,
      };
    })
    .finally(() => {
      inflightConfigPromise = null;
    });

  return inflightConfigPromise;
}

function loadTurnstileScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.turnstile) return Promise.resolve(true);

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-janmitra-turnstile="true"]',
  );
  if (existing) {
    if (existing.dataset.loadFailed === "true") {
      existing.remove();
    } else {
      return new Promise((resolve) => {
        existing.addEventListener("load", () => resolve(Boolean(window.turnstile)), { once: true });
        existing.addEventListener("error", () => resolve(false), { once: true });
      });
    }
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.janmitraTurnstile = "true";
    script.onload = () => resolve(Boolean(window.turnstile));
    script.onerror = () => {
      script.dataset.loadFailed = "true";
      resolve(false);
    };
    document.head.appendChild(script);
  });
}

interface TurnstileWidgetProps {
  action: string;
  onVerify: (token: string | null) => void;
  resetSignal?: number;
}

/**
 * Cloudflare Turnstile CAPTCHA widget (Web):
 * - Auto-syncs live enabled flag & public site key from GET /api/v1/public/security-config.
 * - Renders nothing cleanly when CAPTCHA_ENABLED=false (local dev before keys are configured).
 * - Shows a clear warning pill + Retry button if blocked by an ad-blocker or domain mismatch.
 * - Never exposes secrets — verification happens strictly server-side in FastAPI.
 */
export function TurnstileWidget({ action, onVerify, resetSignal = 0 }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const [cfg, setCfg] = useState<SecurityConfigState>(
    cachedSecurityConfig ?? { loaded: false, enabled: false, siteKey: "" },
  );
  const [loadFailed, setLoadFailed] = useState(false);
  const [verified, setVerified] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    let active = true;
    void fetchPublicSecurityConfig().then((resolved) => {
      if (active) setCfg(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!cfg.enabled || !cfg.siteKey || !containerRef.current) return;
    let cancelled = false;
    setLoadFailed(false);
    setErrorMessage(null);

    void loadTurnstileScript().then((loaded) => {
      if (cancelled || !containerRef.current) return;
      if (!loaded || !window.turnstile) {
        setLoadFailed(true);
        setErrorMessage(
          "Security check could not load. Disable ad-blockers for this site or retry.",
        );
        onVerifyRef.current(null);
        return;
      }
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore teardown race.
        }
      }
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: cfg.siteKey,
          theme: "light",
          // Always show the verification widget visibly (fixes invisible CAPTCHA in modals!).
          appearance: "always",
          action,
          callback: (token) => {
            setLoadFailed(false);
            setVerified(true);
            setErrorMessage(null);
            onVerifyRef.current(token);
          },
          "expired-callback": () => {
            setVerified(false);
            onVerifyRef.current(null);
          },
          "error-callback": () => {
            setLoadFailed(true);
            setVerified(false);
            setErrorMessage(
              "Security verification failed to load (domain or network issue). Please retry.",
            );
            onVerifyRef.current(null);
          },
        });
      } catch {
        setLoadFailed(true);
        setErrorMessage("Security check could not initialize. Please retry.");
        onVerifyRef.current(null);
      }
    });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore teardown race.
        }
        widgetIdRef.current = null;
      }
    };
  }, [cfg.enabled, cfg.siteKey, action, retryNonce]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        setVerified(false);
        onVerifyRef.current(null);
      } catch {
        // Ignore reset failure.
      }
    }
  }, [resetSignal]);

  if (!cfg.enabled || !cfg.siteKey) {
    return null;
  }

  return (
    <div className="space-y-2 py-1" aria-label="Security verification">
      <div className="min-h-[65px] overflow-x-auto">
        <div ref={containerRef} />
      </div>
      {!verified && !loadFailed && (
        <p className="text-[11px] font-medium" style={{ color: "var(--jm-text-muted)" }}>
          Complete the Cloudflare security check above before continuing.
        </p>
      )}
      {loadFailed && errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{
            backgroundColor: "var(--jm-status-warn-bg)",
            borderColor: "var(--jm-status-warn-border)",
            color: "var(--jm-status-warn)",
          }}
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setRetryNonce((v) => v + 1)}
            className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-status-warn-border)",
              color: "var(--jm-primary)",
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
