import React from "react";
import { Image, type ImageSourcePropType } from "react-native";
import type { UiThemeId } from "@janmitra/shared";
import { useAppTheme } from "@/theme";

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
 * Approved 4-theme JanMitra brand logo (true PNG aspect ratios, ZERO duplicate text, ZERO "AI" text).
 * - header-*.png is 667x260 (~2.56:1 wide full horizontal lockup)
 * - seal-*.png is 510x512 (square circular seal)
 */
export function JanMitraLogo({
  variant = "compact",
  size = 34,
}: {
  variant?: LogoVariant;
  size?: number;
}) {
  const { themeId } = useAppTheme();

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

  if (variant === "seal" || variant === "icon") {
    return (
      <Image
        source={SEAL_IMAGES[themeId]}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="JanMitra Seal"
      />
    );
  }

  const height = variant === "horizontal" ? Math.max(size, 38) : Math.max(size, 32);
  const width = Math.round(height * 2.56);
  return (
    <Image
      source={HEADER_IMAGES[themeId]}
      style={{ width, height }}
      resizeMode="contain"
      accessibilityLabel="JanMitra Public Grievance Portal"
    />
  );
}
