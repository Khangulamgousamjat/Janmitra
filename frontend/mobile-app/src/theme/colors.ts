import type { UiThemeId } from "@janmitra/shared";

export interface ThemeAccentPalette {
  id: UiThemeId;
  primary: string;
  primaryHover: string;
  primaryActive: string;
}

/**
 * Locked 4-Theme Accent Map (APR-051):
 * - Default: Peacock Blue (#14475A)
 * - 2nd: Rich Maroon (#6E1F2E)
 * - 3rd: Classic Black (#1A1A1A)
 * - 4th: Midnight Navy (#14233F)
 * Surface & warm cream backgrounds stay constant — ZERO glassmorphism / blur!
 */
export const THEME_ACCENTS: Record<UiThemeId, ThemeAccentPalette> = {
  peacock: {
    id: "peacock",
    primary: "#14475A",
    primaryHover: "#0F3746",
    primaryActive: "#0B2833",
  },
  maroon: {
    id: "maroon",
    primary: "#6E1F2E",
    primaryHover: "#571723",
    primaryActive: "#45111B",
  },
  black: {
    id: "black",
    primary: "#1A1A1A",
    primaryHover: "#0F0F0F",
    primaryActive: "#050505",
  },
  navy: {
    id: "navy",
    primary: "#14233F",
    primaryHover: "#0E1A30",
    primaryActive: "#091120",
  },
};

export const DEFAULT_THEME_ID: UiThemeId = "peacock";

export const BaseColors = {
  bgCream: "#FCF8F3",
  bgGingerCream: "#F4E9DC",
  bgShimmerHi: "#FAF4EC",
  bgAlmond: "#EFE1D1",
  surface: "#FFFFFF",
  borderSubtle: "#E5D4C1",
  borderStrong: "#C9B199",
  textPrimary: "#2B181B",
  textSecondary: "#5C4346",
  textMuted: "#6E5557",
  textInverse: "#FFFFFF",
  statusSuccess: "#1F6B4E",
  statusSuccessBg: "#ECF5F1",
  statusSuccessBorder: "#BBD8CB",
  statusWarning: "#9E5E12",
  statusWarningBg: "#FDF4E7",
  statusWarningBorder: "#EBD2AE",
  statusDanger: "#9A2228",
  statusDangerBg: "#FCEEEF",
  statusDangerBorder: "#E8BFC2",
  statusInfo: "#4A3F55",
  statusInfoBg: "#F2EFF5",
  statusInfoBorder: "#D7D0DE",
} as const;

export const Colors = {
  ...BaseColors,
  primary: THEME_ACCENTS[DEFAULT_THEME_ID].primary,
  primaryHover: THEME_ACCENTS[DEFAULT_THEME_ID].primaryHover,
  primaryActive: THEME_ACCENTS[DEFAULT_THEME_ID].primaryActive,
} as const;

export interface ActiveColors {
  bgCream: string;
  bgGingerCream: string;
  bgShimmerHi: string;
  bgAlmond: string;
  surface: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  statusSuccess: string;
  statusSuccessBg: string;
  statusSuccessBorder: string;
  statusWarning: string;
  statusWarningBg: string;
  statusWarningBorder: string;
  statusDanger: string;
  statusDangerBg: string;
  statusDangerBorder: string;
  statusInfo: string;
  statusInfoBg: string;
  statusInfoBorder: string;
  primary: string;
  primaryHover: string;
  primaryActive: string;
}

export function buildThemeColors(themeId: UiThemeId): ActiveColors {
  const accent = THEME_ACCENTS[themeId] ?? THEME_ACCENTS[DEFAULT_THEME_ID];
  return {
    ...BaseColors,
    primary: accent.primary,
    primaryHover: accent.primaryHover,
    primaryActive: accent.primaryActive,
  };
}

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const Radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 9999,
} as const;

/** Solid no-glass elevation tokens (zero blur / neon glows). */
export const Elevations = {
  none: {
    elevation: 0,
    shadowColor: "#4A121C",
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
  },
  xs: {
    elevation: 1,
    shadowColor: "#4A121C",
    shadowOpacity: 0.05,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  sm: {
    elevation: 2,
    shadowColor: "#4A121C",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  md: {
    elevation: 5,
    shadowColor: "#4A121C",
    shadowOpacity: 0.09,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  lg: {
    elevation: 10,
    shadowColor: "#4A121C",
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
} as const;

export const Timings = {
  pressMs: 135,
  modalSlideMs: 290,
  shimmerMs: 1400,
  actionSuccessHoldMs: 1200,
  copyFeedbackMs: 1500,
  toastInfoMs: 3500,
  toastErrorMs: 4500,
  searchDebounceMs: 180,
  slowNetworkMs: 4000,
  splashTimeoutMs: 10000,
  doubleBackExitMs: 2000,
  sessionCheckCooldownMs: 60000,
} as const;
