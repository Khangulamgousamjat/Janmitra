import React from "react";
import { Pressable, StyleSheet, type ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Radii, useAppTheme } from "@/theme";

interface IconButtonProps {
  icon: React.ComponentProps<typeof Feather>["name"];
  accessibilityLabel: string;
  size?: number;
  iconColor?: string;
  bordered?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  onPress: () => void;
}

/** Circular icon button guaranteeing >= 44x44dp hit target via hitSlop. */
export function IconButton({
  icon,
  accessibilityLabel,
  size = 18,
  iconColor,
  bordered = false,
  disabled = false,
  style,
  onPress,
}: IconButtonProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: colors.surface,
          borderColor: colors.borderSubtle,
          borderWidth: bordered ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      <Feather name={icon} size={size} color={iconColor ?? colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
