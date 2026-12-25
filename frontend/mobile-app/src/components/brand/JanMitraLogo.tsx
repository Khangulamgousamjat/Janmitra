import React from "react";
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import type { UiThemeId } from "@janmitra/shared";
import { resolveFont, useAppTheme } from "@/theme";

type LogoVariant = "compact" | "horizontal" | "crest" | "seal" | "icon";

const HEADER_IMAGES: Record<UiThemeId, ImageSourcePropType> = {
  peacock: require("../../../assets/brand/logo/header-peacock.png"),
  maroon: require("../../../assets/brand/logo/header-maroon.png"),
  black: require("../../../assets/brand/logo/header-black.png"),
  navy: require("../../../assets/brand/logo/header-navy.png"),
};

const CREST_IMAGES: Record<UiThemeId, ImageSourcePropType> = {
  peacock: require("../../../assets/brand/logo/crest-peacock.png"),
  maroon: require("../../../assets/brand/logo/crest-maroon.png"),
  black: require("../../../assets/brand/logo/crest-black.png"),
  navy: require("../../../assets/brand/logo/crest-navy.png"),
};

const SEAL_IMAGES: Record<UiThemeId, ImageSourcePropType> = {
  peacock: require("../../../assets/brand/logo/seal-peacock.png"),
  maroon: require("../../../assets/brand/logo/seal-maroon.png"),
  black: require("../../../assets/brand/logo/seal-black.png"),
  navy: require("../../../assets/brand/logo/seal-navy.png"),
};

/**
 * Approved 4-theme JanMitra brand logo (ZERO "AI" text in artwork).
 * Automatically adapts to Peacock / Maroon / Black / Navy theme selection.
 */
export function JanMitraLogo({
  variant = "compact",
  size = 32,
}: {
  variant?: LogoVariant;
  size?: number;
}) {
  const { themeId, colors, fontsLoaded } = useAppTheme();

  if (variant === "crest") {
    return (
      <Image
        source={CREST_IMAGES[themeId]}
        style={{ width: size * 3.8, height: size * 2.4 }}
        resizeMode="contain"
        accessibilityLabel="JanMitra Official Crest"
      />
    );
  }

  if (variant === "seal") {
    return (
      <Image
        source={SEAL_IMAGES[themeId]}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="JanMitra Seal"
      />
    );
  }

  if (variant === "icon") {
    return (
      <Image
        source={HEADER_IMAGES[themeId]}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="JanMitra"
      />
    );
  }

  return (
    <View style={styles.row} accessibilityLabel="JanMitra Public Grievance Portal">
      <Image
        source={HEADER_IMAGES[themeId]}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
      <Text
        style={[
          styles.wordmark,
          {
            fontFamily: resolveFont(fontsLoaded, "manropeExtraBold"),
            fontSize: variant === "horizontal" ? 21 : 17,
            color: colors.textPrimary,
          },
        ]}
        numberOfLines={1}
      >
        Jan
        <Text style={{ color: colors.primary }}>Mitra</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  wordmark: {
    letterSpacing: -0.4,
  },
});
