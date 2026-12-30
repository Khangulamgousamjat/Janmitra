import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { ActionButton } from "@/components/inputs/ActionButton";
import { AutoText } from "@/components/ui/AutoText";
import { Elevations, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface NotFoundStateProps {
  onGoHome: () => void;
  onOpenGuestSubmit?: () => void;
  onOpenTrack?: () => void;
  onOpenPolicies?: () => void;
}

/**
 * Designed Custom 404 / Route-Not-Found Screen (Mobile — matches Web not-found.tsx!):
 * Solid opaque card over AshokaChakraBackdrop with 4-theme awareness and quick destinations.
 */
export function NotFoundState({
  onGoHome,
  onOpenGuestSubmit,
  onOpenTrack,
  onOpenPolicies,
}: NotFoundStateProps) {
  const { colors, fontsLoaded } = useAppTheme();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={[styles.safe, { backgroundColor: colors.bgCream }]}>
      <AshokaChakraBackdrop size={340} opacity={0.055} />
      <View style={styles.center}>
        <View
          style={[
            styles.card,
            Elevations.sm,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <JanMitraLogo variant="crest" size={44} />

          <View
            style={[
              styles.badge,
              { backgroundColor: colors.bgGingerCream, borderColor: colors.borderStrong },
            ]}
          >
            <Feather name="compass" size={14} color={colors.primary} />
            <AutoText
              style={[
                styles.badgeText,
                { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              ERROR 404 · PAGE NOT FOUND
            </AutoText>
          </View>

          <Text
            style={[
              styles.bigNum,
              tabularNums,
              { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
            ]}
          >
            404
          </Text>

          <AutoText
            style={[
              styles.title,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
            ]}
          >
            We could not locate this screen
          </AutoText>

          <AutoText
            style={[
              styles.desc,
              { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
            ]}
          >
            The link may be outdated or invalid. Your grievances and drafts are completely safe —
            choose a destination below.
          </AutoText>

          <View style={styles.actions}>
            <ActionButton showArrow onPress={onGoHome}>
              Go to Home Screen
            </ActionButton>
            {onOpenGuestSubmit && (
              <ActionButton variant="secondary" showArrow onPress={onOpenGuestSubmit}>
                Submit as Guest (No Login)
              </ActionButton>
            )}
            {onOpenTrack && (
              <ActionButton variant="outline" onPress={onOpenTrack}>
                Track by Grievance ID
              </ActionButton>
            )}
            {onOpenPolicies && (
              <ActionButton variant="ghost" size="sm" onPress={onOpenPolicies}>
                Privacy &amp; Security Policies
              </ActionButton>
            )}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: "center", padding: 20 },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 11, letterSpacing: 0.5 },
  bigNum: { fontSize: 64, lineHeight: 70 },
  title: { fontSize: 20, textAlign: "center" },
  desc: { fontSize: 13, lineHeight: 20, textAlign: "center" },
  actions: { width: "100%", gap: 10, marginTop: 6 },
});
