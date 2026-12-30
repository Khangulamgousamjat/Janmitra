import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Elevations, Radii, resolveFont, Timings, useAppTheme } from "@/theme";

export type ToastTone = "success" | "error" | "warning" | "offline" | "info";

interface ToastMessage {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  showToast: (tone: ToastTone, message: string) => void;
  dismissToast: (id: string) => void;
  toasts: ToastMessage[];
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICON_BY_TONE: Record<ToastTone, React.ComponentProps<typeof Feather>["name"]> = {
  success: "check-circle",
  error: "alert-circle",
  warning: "alert-triangle",
  offline: "wifi-off",
  info: "info",
};

/** BrandToast provider (3500ms info/success/warning, 4500ms error/offline, zero emojis). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (tone: ToastTone, message: string) => {
      const id = `t-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
      const holdMs =
        tone === "error" || tone === "offline" ? Timings.toastErrorMs : Timings.toastInfoMs;
      const timer = setTimeout(() => dismissToast(id), holdMs);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  const value = useMemo(
    () => ({ showToast, dismissToast, toasts }),
    [showToast, dismissToast, toasts],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>.");
  return ctx;
}

export function BrandToastHost() {
  const { toasts, dismissToast } = useToast();
  const { colors, fontsLoaded } = useAppTheme();

  if (toasts.length === 0) return null;

  return (
    <SafeAreaView edges={["bottom"]} pointerEvents="box-none" style={styles.host}>
      <View pointerEvents="box-none" style={styles.stack}>
        {toasts.map((item) => {
          const isDanger = item.tone === "error" || item.tone === "offline";
          const isWarn = item.tone === "warning";
          const isOk = item.tone === "success";
          const bg = isDanger
            ? colors.statusDangerBg
            : isWarn
              ? colors.statusWarningBg
              : isOk
                ? colors.statusSuccessBg
                : colors.statusInfoBg;
          const border = isDanger
            ? colors.statusDangerBorder
            : isWarn
              ? colors.statusWarningBorder
              : isOk
                ? colors.statusSuccessBorder
                : colors.statusInfoBorder;
          const fg = isDanger
            ? colors.statusDanger
            : isWarn
              ? colors.statusWarning
              : isOk
                ? colors.statusSuccess
                : colors.statusInfo;

          return (
            <View
              key={item.id}
              accessibilityRole="alert"
              style={[
                styles.toast,
                Elevations.md,
                { backgroundColor: bg, borderColor: border },
              ]}
            >
              <Feather name={ICON_BY_TONE[item.tone]} size={18} color={fg} />
              <Text
                style={[
                  styles.text,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {item.message}
              </Text>
              <Pressable
                onPress={() => dismissToast(item.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification"
              >
                <Feather name="x" size={16} color={colors.textMuted} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 12,
    zIndex: 100,
  },
  stack: {
    paddingHorizontal: 16,
    gap: 8,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    fontSize: 14,
  },
});
