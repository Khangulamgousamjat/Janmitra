import React, { useEffect, useRef } from "react";
import { Animated, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { AutoText } from "@/components/ui/AutoText";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { Elevations, Radii, resolveFont, tabularNums, Timings, useAppTheme } from "@/theme";

/** 1. Valid empty list state with optional single constructive CTA. */
export function EmptyState({
  title,
  description,
  ctaLabel,
  onCta,
}: {
  title: string;
  description: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
      <Feather name="inbox" size={28} color={colors.primary} />
      <AutoText style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
        {title}
      </AutoText>
      <AutoText style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
        {description}
      </AutoText>
      {ctaLabel && onCta && (
        <ActionButton size="sm" showArrow onPress={onCta}>
          {ctaLabel}
        </ActionButton>
      )}
    </View>
  );
}

/** 2. Zero search/filter matches preserving filter reset action. */
export function NoResultsState({ onClear }: { onClear: () => void }) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
      <Feather name="search" size={26} color={colors.textMuted} />
      <AutoText style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
        No matching records found for your filters.
      </AutoText>
      <ActionButton variant="outline" size="sm" onPress={onClear}>
        Clear All Filters
      </ActionButton>
    </View>
  );
}

/** 3. Recoverable error state with user-safe message + selectable correlation Ref ID. */
export function ErrorState({
  message,
  correlationId,
  onRetry,
}: {
  message: string;
  correlationId?: string | null;
  onRetry?: () => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.panel,
        { backgroundColor: colors.statusDangerBg, borderColor: colors.statusDangerBorder },
      ]}
    >
      <Feather name="alert-circle" size={26} color={colors.statusDanger} />
      <Text style={[styles.copy, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
        {message}
      </Text>
      {correlationId ? (
        <Text
          selectable
          style={[styles.refText, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
        >
          Ref: {correlationId}
        </Text>
      ) : null}
      {onRetry && (
        <ActionButton variant="outline" size="sm" onPress={onRetry}>
          Retry
        </ActionButton>
      )}
    </View>
  );
}

/** 4. Inline validation error under a single field. */
export function FieldError({ message }: { message?: string | null }) {
  const { colors, fontsLoaded } = useAppTheme();
  if (!message) return null;
  return (
    <View accessibilityLiveRegion="polite" style={styles.inlineRow}>
      <Feather name="alert-circle" size={14} color={colors.statusDanger} />
      <Text style={[styles.inlineText, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
        {message}
      </Text>
    </View>
  );
}

/** 5. Top-of-form error summary with tap-to-scroll/focus jump links. */
export function FormErrorSummary({
  errors,
  onJumpToField,
}: {
  errors: { field: string; message: string }[];
  onJumpToField?: (field: string) => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  if (errors.length === 0) return null;
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.summaryBox,
        { backgroundColor: colors.statusDangerBg, borderColor: colors.statusDangerBorder },
      ]}
    >
      <View style={styles.inlineRow}>
        <Feather name="alert-triangle" size={16} color={colors.statusDanger} />
        <Text style={[styles.summaryTitle, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
          Please review {errors.length} issue(s):
        </Text>
      </View>
      {errors.map((err) => (
        <Pressable
          key={`${err.field}-${err.message}`}
          onPress={() => onJumpToField?.(err.field)}
          accessibilityRole="button"
        >
          <Text style={[styles.summaryItem, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            • {err.message}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** 6. Live offline banner with Retry probe action. */
export function OfflineBanner({ onRetry }: { onRetry?: () => void }) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        { backgroundColor: colors.statusDangerBg, borderColor: colors.statusDangerBorder },
      ]}
    >
      <Feather name="wifi-off" size={16} color={colors.statusDanger} />
      <AutoText style={[styles.bannerText, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
        No internet connection. Check Wi-Fi or mobile data and tap Retry.
      </AutoText>
      {onRetry && (
        <ActionButton variant="outline" size="sm" onPress={onRetry}>
          Retry
        </ActionButton>
      )}
    </View>
  );
}

/** 7. Non-blocking slow-network notice (prevents duplicate submissions). */
export function SlowNetworkNotice({ message = "Still processing — do not re-submit." }: { message?: string }) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: colors.statusWarningBg, borderColor: colors.statusWarningBorder },
      ]}
    >
      <Feather name="clock" size={16} color={colors.statusWarning} />
      <AutoText style={[styles.bannerText, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
        {message}
      </AutoText>
    </View>
  );
}

/** 8. HTTP 403 RBAC refusal — NEVER logs the user out! */
export function PermissionDeniedState({
  message = "You do not have permission to access this record or action.",
  onBack,
}: {
  message?: string;
  onBack?: () => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
      <Feather name="shield-off" size={28} color={colors.statusWarning} />
      <AutoText style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
        Access Restricted
      </AutoText>
      <AutoText style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
        {message}
      </AutoText>
      {onBack && (
        <ActionButton variant="outline" size="sm" onPress={onBack}>
          Go Back
        </ActionButton>
      )}
    </View>
  );
}

/** 9. HTTP 401 session-expired modal preserving safe local drafts. */
export function SessionExpiredDialog({
  visible,
  message = "Your session has expired. Please sign in again to continue. Any safe local draft has been preserved.",
  onSignIn,
}: {
  visible: boolean;
  message?: string;
  onSignIn: () => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalCard,
            Elevations.lg,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <Feather name="lock" size={26} color={colors.primary} />
          <AutoText style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
            Session Expired
          </AutoText>
          <AutoText style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            {message}
          </AutoText>
          <ActionButton showArrow onPress={onSignIn}>
            Sign In Again
          </ActionButton>
        </View>
      </View>
    </Modal>
  );
}

/** Inline AI-suggestion / informational callout banner. */
export function FeedbackNotice({
  label = "AI Suggestion — Please Review",
  message,
}: {
  label?: string;
  message: string;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  return (
    <View
      style={[
        styles.summaryBox,
        { backgroundColor: colors.bgGingerCream, borderColor: colors.borderStrong },
      ]}
    >
      <View style={styles.inlineRow}>
        <Feather name="cpu" size={14} color={colors.primary} />
        <AutoText style={[styles.summaryTitle, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
          {label}
        </AutoText>
      </View>
      <AutoText style={[styles.summaryItem, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
        {message}
      </AutoText>
    </View>
  );
}

/** Zero-CLS shimmer placeholder respecting Reduce Motion (1400ms cycle). */
export function SkeletonCard({ height = 84 }: { height?: number }) {
  const { colors } = useAppTheme();
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(0.8);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: Timings.shimmerMs / 2, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: Timings.shimmerMs / 2, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <Animated.View
      accessibilityLabel="Loading content"
      style={[
        styles.skeleton,
        {
          height,
          backgroundColor: colors.bgGingerCream,
          borderColor: colors.borderSubtle,
          opacity: pulse,
        },
      ]}
    />
  );
}

export function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.skelStack}>
      {Array.from({ length: count }, (_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  heading: {
    fontSize: 17,
    textAlign: "center",
  },
  copy: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  refText: {
    fontSize: 12,
  },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inlineText: {
    fontSize: 12,
    flex: 1,
  },
  summaryBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  summaryTitle: {
    fontSize: 13,
  },
  summaryItem: {
    fontSize: 13,
    lineHeight: 19,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  bannerText: {
    flex: 1,
    minWidth: 160,
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(43, 24, 27, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  skeleton: {
    width: "100%",
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  skelStack: {
    gap: 10,
  },
});
