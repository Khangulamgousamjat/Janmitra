import React, { useState } from "react";
import { Modal, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components";
import { Radii, resolveFont, useAppTheme } from "@/theme";

export const TUTORIAL_STORAGE_KEY = "janmitra_tutorial_completed_v1";

const SLIDES: { icon: React.ComponentProps<typeof Feather>["name"]; title: string; body: string }[] = [
  {
    icon: "grid",
    title: "1. Role-Scoped Dashboard",
    body: "See only the KPIs authorised for your role — personal-only workload for field workers, statewide totals for State Admin, and live platform health for Main Admin.",
  },
  {
    icon: "inbox",
    title: "2. Fast Search Queue & Safe Actions",
    body: "Search and filter cases smoothly with debounced lookup. Every action sends an idempotency key and protects unsaved text if a 409 conflict occurs.",
  },
  {
    icon: "shield",
    title: "3. HITL Review & Scoped Clarifications",
    body: "Sensitive and Critical cases wait for human review. Officer clarifications never pause SLA or auto-reject complaints.",
  },
  {
    icon: "cpu",
    title: "4. Transparent AI Traces & Security",
    body: "Inspect 8-node LangGraph runs, policy rules, and RAG context inside Ops — zero hidden chain-of-thought. Tokens stay strictly inside hardware-backed SecureStore.",
  },
];

export async function hasCompletedStaffTutorial(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(TUTORIAL_STORAGE_KEY);
    return val === "true";
  } catch {
    return false;
  }
}

export async function markStaffTutorialCompleted(): Promise<void> {
  try {
    await AsyncStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
  } catch {
    // Non-fatal UI preference failure.
  }
}

interface JanMitraTutorialModalProps {
  visible: boolean;
  onClose: () => void;
}

/** Single-time first-launch Staff Walkthrough (persisted in allowlisted AsyncStorage key). */
export function JanMitraTutorialModal({ visible, onClose }: JanMitraTutorialModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [step, setStep] = useState(0);
  const current = SLIDES[step] ?? SLIDES[0]!;
  const isLast = step === SLIDES.length - 1;

  const finish = async () => {
    await markStaffTutorialCompleted();
    setStep(0);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={() => void finish()}>
      <SafeAreaView style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <View style={styles.topRow}>
            <View style={[styles.iconWrap, { backgroundColor: colors.bgGingerCream }]}>
              <Feather name={current.icon} size={22} color={colors.primary} />
            </View>
            <Pressable onPress={() => void finish()} hitSlop={10} accessibilityLabel="Skip tutorial">
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <Text style={[styles.title, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
            {current.title}
          </Text>
          <Text style={[styles.body, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
            {current.body}
          </Text>

          <View style={styles.dots}>
            {SLIDES.map((s, idx) => (
              <View
                key={s.title}
                style={[
                  styles.dot,
                  { backgroundColor: idx === step ? colors.primary : colors.borderSubtle },
                ]}
              />
            ))}
          </View>

          <View style={styles.actions}>
            {step > 0 && (
              <ActionButton variant="outline" size="sm" onPress={() => setStep((v) => v - 1)}>
                Back
              </ActionButton>
            )}
            <View style={styles.flex}>
              <ActionButton
                showArrow={!isLast}
                onPress={() => {
                  if (isLast) void finish();
                  else setStep((v) => v + 1);
                }}
              >
                {isLast ? "Get Started" : "Next"}
              </ActionButton>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 20, 20, 0.55)",
    justifyContent: "center",
    padding: 20,
  },
  flex: { flex: 1 },
  card: { borderRadius: Radii.xl, borderWidth: 1, padding: 20, gap: 14 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  iconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18 },
  body: { fontSize: 14, lineHeight: 21 },
  dots: { flexDirection: "row", gap: 6, justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  actions: { flexDirection: "row", gap: 10, alignItems: "center", marginTop: 4 },
});
