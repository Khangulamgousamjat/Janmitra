import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { UI_THEMES } from "@janmitra/shared";
import { useAppTheme } from "@/theme";

/**
 * 4 Big Color-Only Circular Theme Swatches (APR-051 / MOB-B18).
 * - ZERO visible text names (colors only; screen-reader labels provided).
 * - 32dp visible circle inside >= 44dp hit target, active outer ring + white gap.
 * - Order: Peacock Blue (#14475A DEFAULT), Maroon (#6E1F2E), Black (#1A1A1A), Navy (#14233F).
 */
export function ThemeSwatchPicker() {
  const { themeId, setThemeId } = useAppTheme();

  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Color theme">
      {UI_THEMES.map((item) => {
        const active = item.id === themeId;
        return (
          <Pressable
            key={item.id}
            onPress={() => setThemeId(item.id)}
            hitSlop={6}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={item.label}
            style={[
              styles.outerRing,
              {
                borderColor: active ? item.hex : "transparent",
                backgroundColor: active ? "#FFFFFF" : "transparent",
              },
            ]}
          >
            <View style={[styles.swatch, { backgroundColor: item.hex }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  outerRing: {
    width: 38,
    height: 38,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    padding: 2,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 999,
  },
});
