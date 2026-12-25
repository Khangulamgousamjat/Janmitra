import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Feather } from "@expo/vector-icons";
import { Radii, resolveFont, tabularNums, Timings, useAppTheme } from "@/theme";

/** Copyable tabular-nums Grievance ID pill (switches copy -> check + "Copied!" for 1500ms). */
export function CopyableIdPill({ value }: { value: string }) {
  const { colors, fontsLoaded } = useAppTheme();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), Timings.copyFeedbackMs);
    } catch {
      // Clipboard unavailable — selectable text still lets user copy manually.
    }
  };

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: colors.bgAlmond,
          borderColor: colors.borderSubtle,
        },
      ]}
    >
      <Text
        selectable
        style={[
          styles.text,
          tabularNums,
          { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
        ]}
      >
        {value}
      </Text>
      <Pressable
        onPress={() => void handleCopy()}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={copied ? "Copied" : `Copy ID ${value}`}
        style={styles.copyBtn}
      >
        <Feather
          name={copied ? "check" : "copy"}
          size={14}
          color={copied ? colors.statusSuccess : colors.primary}
        />
        {copied && (
          <Text
            style={[
              styles.copiedLabel,
              { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            Copied!
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  text: {
    fontSize: 13,
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  copiedLabel: {
    fontSize: 11,
  },
});
