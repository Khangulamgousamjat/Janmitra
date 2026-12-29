import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { LocaleCode } from "@janmitra/shared";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { devanagariLineHeight, Radii, resolveFont, useAppTheme } from "@/theme";

export interface TickerAnnouncement {
  id: string;
  text: string;
}

const BADGE_LABEL: Record<LocaleCode, string> = {
  en: "Updates",
  hi: "अपडेट",
  mr: "अपडेट",
};

/**
 * Clean scrolling Updates Ticker Bar (APR-050):
 * - Measures real text & container width so text NEVER clips to ".." or cuts off awkwardly.
 * - Includes Pause/Play control and horizontal swipe fallback when Reduce Motion is enabled.
 */
export function UpdatesTickerBar({ items }: { items: TickerAnnouncement[] }) {
  const { colors, locale, isDevanagari, fontsLoaded } = useAppTheme();
  const reduceMotion = useReduceMotion();
  const [paused, setPaused] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;

  const joined = items.map((i) => i.text.trim()).filter(Boolean).join("   •   ");
  const needsScroll = !paused && !reduceMotion && trackWidth > 0 && textWidth > trackWidth;

  useEffect(() => {
    if (!needsScroll) {
      translateX.stopAnimation();
      translateX.setValue(0);
      return;
    }
    const distance = textWidth + 48;
    const duration = Math.max(9000, Math.round(distance * 26));
    translateX.setValue(0);

    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1200),
        Animated.timing(translateX, {
          toValue: -distance,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: trackWidth,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: 0,
          duration: Math.max(3000, Math.round(trackWidth * 26)),
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [needsScroll, trackWidth, textWidth, joined, translateX]);

  if (!joined) return null;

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
        <Feather name="volume-2" size={11} color="#FFFFFF" />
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

      <View
        style={styles.trackWrap}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      >
        {reduceMotion || paused ? (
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
          <Animated.View
            style={[
              styles.marqueeRow,
              { transform: [{ translateX }] },
            ]}
          >
            <Text
              numberOfLines={1}
              onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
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
          </Animated.View>
        )}
      </View>

      <Pressable
        onPress={() => setPaused((prev) => !prev)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={paused ? "Resume updates ticker" : "Pause updates ticker"}
        style={[
          styles.pauseBtn,
          { borderColor: colors.borderStrong, backgroundColor: colors.surface },
        ]}
      >
        <Feather name={paused ? "play" : "pause"} size={13} color={colors.primary} />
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
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
  },
  trackWrap: {
    flex: 1,
    minHeight: 24,
    overflow: "hidden",
    justifyContent: "center",
  },
  marqueeRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    width: 9999,
  },
  tickerText: {
    fontSize: 12.5,
    flexShrink: 0,
  },
  pauseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
