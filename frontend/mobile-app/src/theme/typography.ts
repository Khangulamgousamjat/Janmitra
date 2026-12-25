import { Platform, type TextStyle } from "react-native";

/**
 * Bundled offline font asset map (loaded via expo-font in useAppFonts.ts).
 * Guaranteed zero CDN dependency + safe OS sans-serif fallback on any load error.
 */
export const FontFamilies = {
  manropeLight: "Manrope_300Light",
  manropeRegular: "Manrope_400Regular",
  manropeMedium: "Manrope_500Medium",
  manropeSemiBold: "Manrope_600SemiBold",
  manropeBold: "Manrope_700Bold",
  manropeExtraBold: "Manrope_800ExtraBold",
  latoLight: "Lato_300Light",
  latoRegular: "Lato_400Regular",
  latoItalic: "Lato_400Regular_Italic",
  latoBold: "Lato_700Bold",
  latoBoldItalic: "Lato_700Bold_Italic",
  latoBlack: "Lato_900Black",
  systemFallback: Platform.select({ ios: "System", android: "sans-serif", default: "sans-serif" }),
} as const;

export function resolveFont(
  loaded: boolean,
  family: keyof typeof FontFamilies,
): string | undefined {
  return loaded ? FontFamilies[family] : FontFamilies.systemFallback;
}

/** Ensures Devanagari (mr / hi) matras never clip above/below line boxes. */
export function devanagariLineHeight(fontSize: number, isDevanagari: boolean): number {
  return Math.ceil(fontSize * (isDevanagari ? 1.5 : 1.38));
}

export const tabularNums: TextStyle = {
  fontVariant: ["tabular-nums"],
};

export const TypeScale = {
  micro: { fontSize: 11, lineHeight: 14, letterSpacing: 0.4 } satisfies TextStyle,
  caption: { fontSize: 12, lineHeight: 17 } satisfies TextStyle,
  label: { fontSize: 13, lineHeight: 18 } satisfies TextStyle,
  bodySmall: { fontSize: 14, lineHeight: 20 } satisfies TextStyle,
  body: { fontSize: 16, lineHeight: 24 } satisfies TextStyle,
  subheading: { fontSize: 19, lineHeight: 26 } satisfies TextStyle,
  title: { fontSize: 25, lineHeight: 32 } satisfies TextStyle,
  display: { fontSize: 32, lineHeight: 38 } satisfies TextStyle,
} as const;
