import React from "react";
import { Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { useAutoTranslate } from "@/components/ui/AutoText";
import { Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

interface AppTopHeaderProps {
  title?: string;
  onBack?: () => void;
  isOnline?: boolean;
  onProbeNetwork?: () => void;
  rightSlot?: React.ReactNode;
}

/**
 * Persistent solid opaque App Top Header (zero glassmorphism/blur!).
 * - Optional Back button for auth screens + crisp JanMitra circular seal (30dp)
 * - Live Sync Active / Offline probe pill
 */
export function AppTopHeader({
  title,
  onBack,
  isOnline = true,
  onProbeNetwork,
  rightSlot,
}: AppTopHeaderProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const insets = useSafeAreaInsets();
  const translatedTitle = useAutoTranslate(title ?? "");
  const syncActiveLabel = useAutoTranslate("Sync Active");
  const offlineLabel = useAutoTranslate("Offline");

  return (
    <View
      style={[
        styles.header,
        Elevations.xs,
        {
          paddingTop: Math.max(insets.top, 8) + 4,
          backgroundColor: colors.surface,
          borderBottomColor: colors.borderSubtle,
        },
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <View style={styles.left}>
        {onBack && (
          <Pressable
            onPress={onBack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.backBtn, { borderColor: colors.borderSubtle }]}
          >
            <Feather name="arrow-left" size={18} color={colors.primary} />
          </Pressable>
        )}
        <JanMitraLogo variant="icon" size={30} />
        {title ? (
          <Text
            style={[
              styles.title,
              {
                color: colors.textPrimary,
                fontFamily: resolveFont(fontsLoaded, "manropeBold"),
              },
            ]}
            numberOfLines={1}
          >
            {translatedTitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.right}>
        {onProbeNetwork && (
          <Pressable
            onPress={onProbeNetwork}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isOnline ? "Sync active — tap to recheck" : "Offline — tap to retry"}
            style={[
              styles.syncPill,
              {
                backgroundColor: isOnline ? colors.statusSuccessBg : colors.statusDangerBg,
                borderColor: isOnline ? colors.statusSuccessBorder : colors.statusDangerBorder,
              },
            ]}
          >
            <Feather
              name={isOnline ? "check-circle" : "wifi-off"}
              size={12}
              color={isOnline ? colors.statusSuccess : colors.statusDanger}
            />
            <Text
              style={[
                styles.syncText,
                {
                  color: isOnline ? colors.statusSuccess : colors.statusDanger,
                  fontFamily: resolveFont(fontsLoaded, "latoBold"),
                },
              ]}
            >
              {isOnline ? syncActiveLabel : offlineLabel}
            </Text>
          </Pressable>
        )}

        {rightSlot}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  left: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  title: {
    fontSize: 14,
    flexShrink: 1,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  syncPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  syncText: {
    fontSize: 11,
  },
});
