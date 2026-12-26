import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { Timings } from "@/theme/colors";

/**
 * AppState foreground revalidation hook (60s cooldown):
 * Calls onRevalidate when returning to 'active' after > 60000ms, and passes
 * backgroundMs so optional Biometric App Lock knows whether to re-lock.
 */
export function useAppStateSessionCheck(params: {
  enabled: boolean;
  onRevalidate: (backgroundMs: number) => void;
  onForeground?: (backgroundMs: number) => void;
}): void {
  const onRevalidateRef = useRef(params.onRevalidate);
  onRevalidateRef.current = params.onRevalidate;
  const onForegroundRef = useRef(params.onForeground);
  onForegroundRef.current = params.onForeground;
  const lastCheckAtRef = useRef<number>(Date.now());
  const backgroundedAtRef = useRef<number | null>(null);
  const stateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    if (!params.enabled) return;

    const sub = AppState.addEventListener("change", (nextState) => {
      const prev = stateRef.current;
      stateRef.current = nextState;

      if (nextState === "background" || nextState === "inactive") {
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
        return;
      }

      if (prev !== "active" && nextState === "active") {
        const now = Date.now();
        const bgDuration =
          backgroundedAtRef.current !== null ? now - backgroundedAtRef.current : 0;
        backgroundedAtRef.current = null;

        onForegroundRef.current?.(bgDuration);
        if (now - lastCheckAtRef.current >= Timings.sessionCheckCooldownMs) {
          lastCheckAtRef.current = now;
          onRevalidateRef.current(bgDuration);
        }
      }
    });

    return () => sub.remove();
  }, [params.enabled]);
}
