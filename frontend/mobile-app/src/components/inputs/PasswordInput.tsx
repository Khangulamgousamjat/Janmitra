import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AutoText, useAutoTranslate } from "@/components/ui/AutoText";
import { Radii, resolveFont, useAppTheme } from "@/theme";

interface PasswordInputProps extends Omit<TextInputProps, "secureTextEntry"> {
  label: string;
  error?: string;
}

/**
 * Masked password input (MOB-B13):
 * - NEVER trims password value!
 * - Disables autoCapitalize & autoCorrect.
 * - Inline Feather eye/eye-off toggle (>= 44x44dp hitSlop) preserving text & cursor.
 */
export function PasswordInput({ label, error, placeholder, style, ...rest }: PasswordInputProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const translatedPlaceholder = useAutoTranslate(placeholder);
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.wrap}>
      <AutoText
        style={[
          styles.label,
          { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
        ]}
      >
        {label}
      </AutoText>
      <View
        style={[
          styles.field,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.statusDanger : colors.borderStrong,
          },
        ]}
      >
        <Feather name="lock" size={18} color={colors.textMuted} style={styles.leftIcon} />
        <TextInput
          {...rest}
          placeholder={translatedPlaceholder}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            {
              color: colors.textPrimary,
              fontFamily: resolveFont(fontsLoaded, "latoRegular"),
            },
            style,
          ]}
        />
        <Pressable
          onPress={() => setVisible((prev) => !prev)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          style={styles.toggle}
        >
          <Feather name={visible ? "eye-off" : "eye"} size={18} color={colors.textMuted} />
        </Pressable>
      </View>
      {error ? (
        <AutoText
          accessibilityLiveRegion="polite"
          style={[
            styles.error,
            { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
          ]}
        >
          {error}
        </AutoText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontSize: 13,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  leftIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 10,
  },
  toggle: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  error: {
    fontSize: 12,
  },
});
