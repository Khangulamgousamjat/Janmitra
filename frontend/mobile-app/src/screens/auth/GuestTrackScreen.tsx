import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { normalizeTimestamp, sanitizeGrievanceId } from "@janmitra/shared";
import {
  ActionButton,
  AutoText,
  CopyableIdPill,
  ErrorState,
  ScreenContainer,
  SkeletonCard,
} from "@/components";
import { citizenService, type PublicTrackingPayload } from "@/services/citizenService";
import { Elevations, Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

interface GuestTrackScreenProps {
  initialId?: string;
  onBack: () => void;
}

/**
 * Guest ID-Only Public Tracker (MOB-B04 / v8.1):
 * - Single Grievance ID lookup ONLY (NO mobile-number lookup!).
 * - Zero PII, zero officer identity, zero internal notes, zero receipt re-download.
 */
export function GuestTrackScreen({ initialId = "", onBack }: GuestTrackScreenProps) {
  const { colors, locale, fontsLoaded } = useAppTheme();
  const [input, setInput] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicTrackingPayload | null>(null);

  const lookup = async (raw: string) => {
    const clean = sanitizeGrievanceId(raw);
    setError(null);
    setResult(null);

    if (/^\d{10}$/.test(clean)) {
      setError("Mobile-number lookup is disabled for privacy. Enter your Grievance ID (e.g. GRV-2026-…).");
      return;
    }
    if (!clean.startsWith("GRV-")) {
      setError("Enter a valid Grievance ID starting with GRV-.");
      return;
    }

    setLoading(true);
    try {
      const res = await citizenService.fetchPublicStatus(clean);
      setResult(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find a matching grievance.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId.trim()) {
      void lookup(initialId);
    }
  }, [initialId]);

  return (
    <ScreenContainer>
      <Pressable onPress={onBack} hitSlop={8} style={styles.backRow}>
        <Feather name="arrow-left" size={16} color={colors.primary} />
        <AutoText style={[styles.backText, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
          Back
        </AutoText>
      </Pressable>

      <View
        style={[
          styles.card,
          Elevations.sm,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <AutoText style={[styles.heading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
          Track by Grievance ID
        </AutoText>
        <AutoText style={[styles.sub, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
          Enter your Grievance ID only. Officer identity, internal notes, and mobile-number lookup
          are never exposed publicly.
        </AutoText>

        <View style={styles.searchRow}>
          <TextInput
            value={input}
            onChangeText={(val) => setInput(val.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="GRV-2026-A1B2C3D4"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            onSubmitEditing={() => void lookup(input)}
            style={[
              styles.input,
              tabularNums,
              { borderColor: colors.borderStrong, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          />
          <ActionButton size="sm" onAction={() => lookup(input)}>
            Track
          </ActionButton>
        </View>
      </View>

      <View style={styles.resultWrap}>
        {loading && <SkeletonCard height={110} />}
        {error && <ErrorState message={error} />}
        {result && (
          <View
            style={[
              styles.card,
              Elevations.sm,
              { backgroundColor: colors.surface, borderColor: colors.primary },
            ]}
          >
            <View style={styles.topRow}>
              <CopyableIdPill value={result.public_reference} />
              <View style={[styles.statusBadge, { backgroundColor: colors.bgAlmond }]}>
                <Text style={[styles.statusText, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  {result.status.replace(/_/g, " ")}
                </Text>
              </View>
            </View>

            <Text style={[styles.meta, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              <AutoText>Department:</AutoText>{" "}
              <AutoText style={{ color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                {result.department_name}
              </AutoText>
            </Text>
            <Text style={[styles.meta, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              <AutoText>Category:</AutoText> <AutoText>{result.category_name}</AutoText>
            </Text>
            <Text style={[styles.meta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              <AutoText>Submitted:</AutoText> {normalizeTimestamp(result.submitted_at, locale).display} ·{" "}
              <AutoText>Target SLA:</AutoText> {normalizeTimestamp(result.resolution_due_at, locale).display}
            </Text>

            <View style={[styles.timeline, { borderTopColor: colors.borderSubtle }]}>
              <AutoText style={[styles.timelineTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                Public Status Timeline
              </AutoText>
              {result.timeline.map((step, idx) => (
                <View key={`${step.created_at}-${idx}`} style={styles.timelineRow}>
                  <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                  <View style={styles.timelineBody}>
                    <Text style={[styles.stepTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                      {step.status.replace(/_/g, " ")}
                    </Text>
                    <Text style={[styles.stepMeta, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                      {normalizeTimestamp(step.created_at, locale).display}
                    </Text>
                    {step.note ? (
                      <Text style={[styles.stepMeta, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                        {step.note}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
    alignSelf: "flex-start",
  },
  backText: {
    fontSize: 14,
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  heading: {
    fontSize: 20,
  },
  sub: {
    fontSize: 13,
    lineHeight: 18,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  resultWrap: {
    marginTop: 14,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statusBadge: {
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    textTransform: "uppercase",
  },
  meta: {
    fontSize: 13,
  },
  timeline: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 4,
    gap: 10,
  },
  timelineTitle: {
    fontSize: 15,
  },
  timelineRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 99,
    marginTop: 5,
  },
  timelineBody: {
    flex: 1,
    gap: 2,
  },
  stepTitle: {
    fontSize: 13,
  },
  stepMeta: {
    fontSize: 12,
  },
});
