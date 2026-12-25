import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { Elevations, Radii, resolveFont, Timings, useAppTheme } from "@/theme";

interface BrandedTransitionLoaderProps {
  variant?: "splash" | "transition";
  message?: string;
  onRetry?: () => void;
}

/**
 * Branded splash (86dp) & transition (64dp) loader:
 * - Surfaces slow notice after 4000ms
 * - Surfaces timeout Retry card after 10000ms
 */
export function BrandedTransitionLoader({
  variant = "transition",
  message = "Loading JanMitra…",
  onRetry,
}: BrandedTransitionLoaderProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [slow, setSlow] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    setSlow(false);
    setTimedOut(false);
    const slowTimer = setTimeout(() => setSlow(true), Timings.slowNetworkMs);
    const timeoutTimer = setTimeout(() => setTimedOut(true), Timings.splashTimeoutMs);
    return () => {
      clearTimeout(slowTimer);
      clearTimeout(timeoutTimer);
    };
  }, [message]);

  const markSize = variant === "splash" ? 86 : 64;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      style={[styles.wrap, { backgroundColor: colors.bgCream }]}
    >
      <View
        style={[
          styles.card,
          Elevations.sm,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <JanMitraLogo variant="seal" size={markSize} />
        <Text
          style={[
            styles.msg,
            {
              color: colors.textPrimary,
              fontFamily: resolveFont(fontsLoaded, "manropeBold"),
            },
          ]}
        >
          {message}
        </Text>

        {!timedOut ? (
          <ActivityIndicator size="small" color={colors.primary} style={styles.spinner} />
        ) : (
          <View style={styles.timeoutBox}>
            <Feather name="wifi-off" size={18} color={colors.statusWarning} />
            <Text
              style={[
                styles.subText,
                {
                  color: colors.textSecondary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                },
              ]}
            >
              Connection is taking longer than expected.
            </Text>
            {onRetry && (
              <ActionButton size="sm" onPress={onRetry}>
                Retry
              </ActionButton>
            )}
          </View>
        )}

        {slow && !timedOut && (
          <Text
            style={[
              styles.subText,
              {
                color: colors.statusWarning,
                fontFamily: resolveFont(fontsLoaded, "latoRegular"),
              },
            ]}
          >
            Still connecting — please wait a moment…
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 320,
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 12,
  },
  msg: {
    fontSize: 16,
    textAlign: "center",
  },
  spinner: {
    marginTop: 4,
  },
  subText: {
    fontSize: 13,
    textAlign: "center",
  },
  timeoutBox: {
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
});
