import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  LOCALE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  UI_THEMES,
  type LocaleCode,
  type UiThemeId,
} from "@janmitra/shared";
import { buildThemeColors, DEFAULT_THEME_ID, type ActiveColors } from "./colors";
import { hydrateMobileTranslationCache } from "@/services/translateService";

interface AppThemeContextValue {
  themeId: UiThemeId;
  setThemeId: (next: UiThemeId) => void;
  colors: ActiveColors;
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
  isDevanagari: boolean;
  fontsLoaded: boolean;
}

const VALID_THEMES = new Set<string>(UI_THEMES.map((t) => t.id));
const VALID_LOCALES = new Set<string>(["en", "hi", "mr"]);

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

/**
 * Persists strictly non-sensitive UI preferences (janmitra_theme_v1, janmitra_locale_v1)
 * inside AsyncStorage allowlist — ZERO auth tokens, OTPs, or passwords!
 */
export function AppThemeProvider({
  fontsLoaded = false,
  children,
}: {
  fontsLoaded?: boolean;
  children: React.ReactNode;
}) {
  const [themeId, setThemeIdState] = useState<UiThemeId>(DEFAULT_THEME_ID);
  const [locale, setLocaleState] = useState<LocaleCode>("en");

  useEffect(() => {
    let active = true;
    void hydrateMobileTranslationCache();
    Promise.all([
      AsyncStorage.getItem(THEME_STORAGE_KEY),
      AsyncStorage.getItem(LOCALE_STORAGE_KEY),
    ])
      .then(([storedTheme, storedLocale]) => {
        if (!active) return;
        if (storedTheme && VALID_THEMES.has(storedTheme)) {
          setThemeIdState(storedTheme as UiThemeId);
        }
        if (storedLocale && VALID_LOCALES.has(storedLocale)) {
          setLocaleState(storedLocale as LocaleCode);
        }
      })
      .catch(() => {
        // Keep safe defaults on storage read failure.
      });
    return () => {
      active = false;
    };
  }, []);

  const setThemeId = useCallback((next: UiThemeId) => {
    setThemeIdState(next);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
    void AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<AppThemeContextValue>(
    () => ({
      themeId,
      setThemeId,
      colors: buildThemeColors(themeId),
      locale,
      setLocale,
      isDevanagari: locale === "hi" || locale === "mr",
      fontsLoaded,
    }),
    [themeId, setThemeId, locale, setLocale, fontsLoaded],
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme(): AppThemeContextValue {
  const ctx = useContext(AppThemeContext);
  if (!ctx) {
    throw new Error("useAppTheme must be used inside <AppThemeProvider>.");
  }
  return ctx;
}
