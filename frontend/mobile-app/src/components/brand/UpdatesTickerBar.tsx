import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { LocaleCode } from "@janmitra/shared";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { devanagariLineHeight, Radii, resolveFont, useAppTheme } from "@/theme";

export interface TickerAnnouncement {
  id: string;
  text: string;
}

const BADGE_LABEL: Record<LocaleCode, string> = {
  en: "Latest Updates",
  hi: "ताज़ा अपडेट",
  mr: "ताज्या घडामोडी",
};

/**
 * MahaDBT-style scrolling Updates Ticker Bar (APR-050 / MOB-B17).
 * Includes Pause/Play control and automatic static fallback when Reduce Motion is enabled.
 */
export function UpdatesTickerBar({ items }: { items: TickerAnnouncement[] }) {
  const { colors, locale, isDevanagari, fontsLoaded } = useAppTheme();
  const reduceMotion = useReduceMotion();
  const [paused, setPaused] = useState(false);
  const translateX = useRef(new Animated.Value(0)).current;
  const shouldScroll = !paused && !reduceMotion && items.length > 0;

  useEffect(() => {
    if (!shouldScroll) {
      translateX.stopAnimation();
      translateX.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(translateX, {
          toValue: -280,
          duration: 11000,
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shouldScroll, translateX]);

  if (items.length === 0) return null;

  const joined = items.map((i) => i.text).join("   •   ");

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.bgGingerCream,
          borderColor: colors.borderSubtle,
        },
      ]}
      accessibilityRole="summary"
    >
      <View style={[styles.badge, { backgroundColor: colors.primary }]}>
        <Text
          style={[
            styles.badgeText,
            {
              fontFamily: resolveFont(fontsLoaded, "latoBold"),
              lineHeight: devanagariLineHeight(11, isDevanagari),
            },
          ]}
          numberOfLines={1}
        >
          {BADGE_LABEL[locale]}
        </Text>
      </View>

      <View style={styles.trackWrap}>
        {reduceMotion ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Text
              style={[
                styles.tickerText,
                {
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  lineHeight: devanagariLineHeight(13, isDevanagari),
                },
              ]}
            >
              {joined}
            </Text>
          </ScrollView>
        ) : (
          <Animated.Text
            numberOfLines={1}
            style={[
              styles.tickerText,
              {
                color: colors.textPrimary,
                fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                lineHeight: devanagariLineHeight(13, isDevanagari),
                transform: [{ translateX }],
              },
            ]}
          >
            {joined}
          </Animated.Text>
        )}
      </View>

      <Pressable
        onPress={() => setPaused((prev) => !prev)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={paused ? "Resume updates ticker" : "Pause updates ticker"}
        style={[styles.pauseBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}
      >
        <Feather name={paused ? "play" : "pause"} size={14} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  badge: {
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
  },
  trackWrap: {
    flex: 1,
    overflow: "hidden",
  },
  tickerText: {
    fontSize: 13,
  },
  pauseBtn: {
    width: 28,
    height: 28,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
