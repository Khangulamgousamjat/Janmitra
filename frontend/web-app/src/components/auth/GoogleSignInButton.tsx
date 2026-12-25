"use client";

import { useEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/ui/ActionButton";
import { webEnv } from "@/lib/env";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (resp: GoogleCredentialResponse) => void;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "continue_with" | "signin_with" | "signup_with";
      shape?: "pill" | "rectangular";
      width?: number;
    },
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface GoogleSignInButtonProps {
  disabled?: boolean;
  onCredential: (idToken: string) => Promise<void>;
  onError: (message: string) => void;
}

const GIS_SCRIPT_ID = "janmitra-google-gis-sdk";

export function GoogleSignInButton({
  disabled = false,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  const clientId = webEnv.googleClientId;

  useEffect(() => {
    if (!clientId || typeof window === "undefined") return;
    let cancelled = false;

    const initGis = () => {
      if (cancelled || !containerRef.current) return;
      const gsi = window.google?.accounts?.id;
      if (!gsi) return;
      try {
        gsi.initialize({
          client_id: clientId,
          cancel_on_tap_outside: true,
          callback: (resp) => {
            if (!resp.credential) {
              onErrorRef.current("Google did not return a sign-in token. Please try again.");
              return;
            }
            setLoading(true);
            void onCredentialRef
              .current(resp.credential)
              .catch((err) => {
                onErrorRef.current(
                  err instanceof Error ? err.message : "Google Sign-In failed.",
                );
              })
              .finally(() => setLoading(false));
          },
        });
        containerRef.current.innerHTML = "";
        const measuredWidth = Math.min(360, Math.max(220, containerRef.current.clientWidth || 320));
        gsi.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          width: measuredWidth,
        });
        setReady(true);
      } catch {
        onErrorRef.current("Could not initialize Google Sign-In.");
      }
    };

    if (window.google?.accounts?.id) {
      initGis();
      return () => {
        cancelled = true;
      };
    }

    let script = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = GIS_SCRIPT_ID;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => initGis();
    const handleError = () => {
      if (!cancelled) {
        setReady(false);
      }
    };
    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);
    return () => {
      cancelled = true;
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };
  }, [clientId]);

  if (!clientId) {
    return (
      <ActionButton
        variant="outline"
        className="w-full"
        disabled={disabled}
        onClick={() =>
          onError(
            "Google Sign-In is not configured on this deployment yet. Please sign in with email or mobile.",
          )
        }
      >
        Continue with Google
      </ActionButton>
    );
  }

  return (
    <div className="w-full space-y-1">
      <div
        ref={containerRef}
        className={`flex min-h-11 w-full items-center justify-center ${
          disabled || loading ? "pointer-events-none opacity-60" : ""
        }`}
      />
      {!ready && (
        <ActionButton
          variant="outline"
          className="w-full"
          disabled={disabled}
          isLoading={loading}
          onClick={() =>
            onError("Loading Google Sign-In. If blocked by browser privacy tools, use email/mobile login.")
          }
        >
          Continue with Google
        </ActionButton>
      )}
    </div>
  );
}
