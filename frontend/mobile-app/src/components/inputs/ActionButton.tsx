import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAutoTranslate } from "@/components/ui/AutoText";
import { Radii, resolveFont, Timings, useAppTheme } from "@/theme";

export type ActionButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
export type ActionButtonSize = "sm" | "md" | "lg";

interface ActionButtonProps {
  children: React.ReactNode;
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  showArrow?: boolean;
  isLoading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
  onPress?: () => void;
  /**
   * Optional async action handler:
   * - Synchronous `isExecutingRef` blocks double-taps before React re-renders.
   * - Transitions Idle -> Loading -> Success (1200ms check ONLY when promise resolves!) -> Idle.
   */
  onAction?: () => Promise<void> | void;
}

const HEIGHT_BY_SIZE: Record<ActionButtonSize, number> = {
  sm: 36,
  md: 44,
  lg: 50,
};

const PAD_X_BY_SIZE: Record<ActionButtonSize, number> = {
  sm: 14,
  md: 18,
  lg: 24,
};

export function ActionButton({
  children,
  variant = "primary",
  size = "md",
  showArrow = false,
  isLoading = false,
  disabled = false,
  accessibilityLabel,
  style,
  onPress,
  onAction,
}: ActionButtonProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const translatedLabel = useAutoTranslate(typeof children === "string" ? children : null);
  const [phase, setPhase] = useState<"idle" | "loading" | "success">("idle");
  const isExecutingRef = useRef(false);
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handlePress = async () => {
    if (disabled || isLoading || isExecutingRef.current) return;
    if (onPress) onPress();
    if (!onAction) return;

    isExecutingRef.current = true;
    setPhase("loading");
    try {
      await onAction();
      if (!mountedRef.current) return;
      setPhase("success");
      timerRef.current = setTimeout(() => {
        if (mountedRef.current) setPhase("idle");
        isExecutingRef.current = false;
      }, Timings.actionSuccessHoldMs);
    } catch {
      if (mountedRef.current) setPhase("idle");
      isExecutingRef.current = false;
    }
  };

  const bgMap: Record<ActionButtonVariant, string> = {
    primary: colors.primary,
    secondary: colors.bgAlmond,
    outline: colors.surface,
    ghost: "transparent",
    destructive: colors.statusDanger,
  };

  const fgMap: Record<ActionButtonVariant, string> = {
    primary: colors.textInverse,
    secondary: colors.textPrimary,
    outline: colors.textPrimary,
    ghost: colors.primary,
    destructive: "#FFFFFF",
  };

  const borderMap: Record<ActionButtonVariant, string> = {
    primary: "transparent",
    secondary: colors.borderSubtle,
    outline: colors.borderStrong,
    ghost: "transparent",
    destructive: "transparent",
  };

  const busy = isLoading || phase === "loading";
  const isDisabled = disabled || busy;
  const fg = fgMap[variant];

  return (
    <Pressable
      onPress={() => void handlePress()}
      disabled={isDisabled}
      hitSlop={size === "sm" ? 4 : 0}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy }}
      style={({ pressed }) => [
        styles.btn,
        {
          minHeight: HEIGHT_BY_SIZE[size],
          paddingHorizontal: PAD_X_BY_SIZE[size],
          backgroundColor: bgMap[variant],
          borderColor: borderMap[variant],
          borderWidth: variant === "outline" || variant === "secondary" ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1,
          gap: size === "sm" ? 6 : 8,
        },
        style,
      ]}
    >
      {busy && <ActivityIndicator size="small" color={fg} style={{ flexShrink: 0 }} />}
      {!busy && phase === "success" && <Feather name="check" size={16} color={fg} style={{ flexShrink: 0 }} />}
      <View style={styles.content}>
        {typeof children === "string" || typeof children === "number" ? (
          <Text
            style={[
              styles.label,
              {
                color: fg,
                fontSize: size === "sm" ? 13 : 14,
                fontFamily: resolveFont(fontsLoaded, "latoBold"),
              },
            ]}
            numberOfLines={1}
          >
            {typeof children === "string" ? translatedLabel : children}
          </Text>
        ) : (
          children
        )}
      </View>
      {showArrow && !busy && phase === "idle" && (
        <Feather name="arrow-right" size={size === "sm" ? 15 : 17} color={fg} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radii.pill,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: {
    fontWeight: "700",
  },
});
