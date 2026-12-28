import React from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { AutoText, useAutoTranslate } from "@/components/ui/AutoText";
import { devanagariLineHeight, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface CharCounterInputProps extends TextInputProps {
  label: string;
  value: string;
  maxLength: number;
  error?: string;
}

/** Input with live tabular-nums counter turning warning amber (#9E5E12) at 90% of limit. */
export function CharCounterInput({
  label,
  value,
  maxLength,
  error,
  multiline = false,
  placeholder,
  style,
  ...rest
}: CharCounterInputProps) {
  const { colors, isDevanagari, fontsLoaded } = useAppTheme();
  const translatedPlaceholder = useAutoTranslate(placeholder);
  const nearLimit = value.length >= Math.floor(maxLength * 0.9);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <AutoText
          style={[
            styles.label,
            { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          {label}
        </AutoText>
        <Text
          style={[
            styles.counter,
            tabularNums,
            {
              color: nearLimit ? colors.statusWarning : colors.textMuted,
              fontFamily: resolveFont(fontsLoaded, nearLimit ? "latoBold" : "latoRegular"),
            },
          ]}
        >
          {value.length}/{maxLength}
        </Text>
      </View>

      <TextInput
        {...rest}
        placeholder={translatedPlaceholder}
        value={value}
        maxLength={maxLength}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          multiline && styles.multiline,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.statusDanger : colors.borderStrong,
            color: colors.textPrimary,
            fontFamily: resolveFont(fontsLoaded, "latoRegular"),
            lineHeight: devanagariLineHeight(16, isDevanagari),
          },
          style,
        ]}
      />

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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 13,
  },
  counter: {
    fontSize: 12,
  },
  input: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  multiline: {
    minHeight: 112,
  },
  error: {
    fontSize: 12,
  },
});
