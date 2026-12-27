import React, { useEffect, useState } from "react";
import { Text, type TextProps } from "react-native";
import {
  getCachedMobileTranslation,
  requestMobileTranslation,
  shouldAutoTranslateMobileText,
} from "@/services/translateService";
import { useAppTheme } from "@/theme";

/**
 * Drop-in hook for automatic EN / HI / MR translation across ANY existing or future mobile screen.
 * Batches concurrent calls into a single /api/v1/public/translate request and caches in AsyncStorage.
 */
export function useAutoTranslate(text: string | undefined | null): string {
  const { locale } = useAppTheme();
  const source = text ?? "";

  const [translated, setTranslated] = useState<string>(() => {
    if (locale === "en" || !source) return source;
    return getCachedMobileTranslation(source, locale) ?? source;
  });

  useEffect(() => {
    if (locale === "en" || !shouldAutoTranslateMobileText(source)) {
      setTranslated(source);
      return;
    }
    const cached = getCachedMobileTranslation(source, locale);
    if (cached !== undefined) {
      setTranslated(cached);
      return;
    }
    let active = true;
    setTranslated(source);
    void requestMobileTranslation(source, locale).then((next) => {
      if (active) setTranslated(next);
    });
    return () => {
      active = false;
    };
  }, [source, locale]);

  return locale === "en" ? source : translated;
}

export interface AutoTextProps extends TextProps {
  children: React.ReactNode;
  /** Disable auto-translation for IDs, user-entered names, or literal code. */
  noTranslate?: boolean;
}

/**
 * Drop-in replacement for React Native <Text> that automatically translates plain string
 * children into Hindi / Marathi whenever the user switches the app language!
 */
export function AutoText({ children, noTranslate = false, ...rest }: AutoTextProps) {
  const isPlainString = typeof children === "string";
  const translated = useAutoTranslate(!noTranslate && isPlainString ? children : null);

  return <Text {...rest}>{!noTranslate && isPlainString ? translated : children}</Text>;
}
