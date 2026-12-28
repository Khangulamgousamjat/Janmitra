import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { SUPPORTED_LOCALES } from "@janmitra/shared";
import { AutoText } from "@/components/ui/AutoText";
import { Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

/**
 * Single Language Shutter Dropdown Button (APR-051 / MOB-B18).
 * Opens clean opaque picker for English / हिंदी / मराठी without wiping unsaved drafts.
 */
export function LanguageShutterButton() {
  const { locale, setLocale, colors, fontsLoaded } = useAppTheme();
  const [open, setOpen] = useState(false);
  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Change language, current ${current.label}`}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.surface,
            borderColor: colors.borderStrong,
          },
        ]}
      >
        <Feather name="globe" size={14} color={colors.primary} />
        <Text
          style={[
            styles.triggerText,
            { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          {current.shortLabel}
        </Text>
        <Feather name="chevron-down" size={14} color={colors.textMuted} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View
            style={[
              styles.sheet,
              Elevations.lg,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <AutoText
              style={[
                styles.sheetTitle,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
              ]}
            >
              Select Language
            </AutoText>
            {SUPPORTED_LOCALES.map((item) => {
              const active = item.code === locale;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => {
                    setLocale(item.code);
                    setOpen(false);
                  }}
                  style={[
                    styles.option,
                    {
                      backgroundColor: active ? colors.bgGingerCream : colors.surface,
                      borderColor: active ? colors.primary : colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color: active ? colors.primary : colors.textPrimary,
                        fontFamily: resolveFont(fontsLoaded, active ? "latoBold" : "latoRegular"),
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                  {active && <Feather name="check" size={16} color={colors.primary} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  triggerText: {
    fontSize: 12,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(43, 24, 27, 0.35)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 320,
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  sheetTitle: {
    fontSize: 17,
    marginBottom: 4,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  optionText: {
    fontSize: 16,
  },
});
