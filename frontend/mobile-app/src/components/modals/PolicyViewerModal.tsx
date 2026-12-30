import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { JANMITRA_POLICIES, POLICY_ORDER, type PolicyKey } from "@janmitra/shared";
import { ActionButton } from "@/components/inputs/ActionButton";
import { AutoText } from "@/components/ui/AutoText";
import { Radii, resolveFont, useAppTheme } from "@/theme";

interface PolicyViewerModalProps {
  visible: boolean;
  initialPolicy?: PolicyKey;
  onClose: () => void;
}

/**
 * In-App Legal & Policy Viewer (Mobile — powered by @janmitra/shared JANMITRA_POLICIES):
 * Displays Privacy, Terms, Security, Cookies, RTI, Accessibility, and Help identically to Web.
 * Solid opaque no-glass UI with 4-theme support & Devanagari-safe line heights.
 */
export function PolicyViewerModal({
  visible,
  initialPolicy = "privacy",
  onClose,
}: PolicyViewerModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [activeKey, setActiveKey] = useState<PolicyKey>(initialPolicy);

  useEffect(() => {
    if (visible) {
      setActiveKey(initialPolicy);
    }
  }, [visible, initialPolicy]);

  const doc = JANMITRA_POLICIES[activeKey];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={["top", "bottom"]} style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View
          style={[
            styles.header,
            { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.headerLeft}>
            <Feather name="shield" size={18} color={colors.primary} />
            <AutoText
              numberOfLines={1}
              style={[
                styles.headerTitle,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
              ]}
            >
              {doc.eyebrow}
            </AutoText>
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close policy viewer">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <View
          style={[
            styles.tabBar,
            { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}
          >
            {POLICY_ORDER.map((key) => {
              const item = JANMITRA_POLICIES[key];
              const active = key === activeKey;
              return (
                <Pressable
                  key={key}
                  onPress={() => setActiveKey(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.tabChip,
                    {
                      backgroundColor: active ? colors.primary : colors.bgGingerCream,
                      borderColor: active ? colors.primary : colors.borderSubtle,
                    },
                  ]}
                >
                  <AutoText
                    style={{
                      color: active ? "#FFFFFF" : colors.textPrimary,
                      fontSize: 12,
                      fontFamily: resolveFont(fontsLoaded, "latoBold"),
                    }}
                  >
                    {item.shortLabel}
                  </AutoText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView contentContainerStyle={styles.pad}>
          <View
            style={[
              styles.metaBanner,
              { backgroundColor: colors.bgGingerCream, borderColor: colors.borderSubtle },
            ]}
          >
            <AutoText
              style={[
                styles.docTitle,
                { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") },
              ]}
            >
              {doc.title}
            </AutoText>
            <AutoText
              style={[
                styles.docSub,
                { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
              ]}
            >
              {doc.subtitle}
            </AutoText>
            <AutoText
              style={[
                styles.updated,
                { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              {`Last Updated: ${doc.lastUpdated} · Applies to Web & Mobile`}
            </AutoText>
          </View>

          {doc.sections.map((section) => (
            <View
              key={section.heading}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              <AutoText
                style={[
                  styles.secHeading,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                ]}
              >
                {section.heading}
              </AutoText>
              {section.paragraphs?.map((p) => (
                <AutoText
                  key={p}
                  style={[
                    styles.body,
                    { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  {p}
                </AutoText>
              ))}
              {section.bullets?.map((b) => (
                <AutoText
                  key={b}
                  style={[
                    styles.body,
                    { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  {`• ${b}`}
                </AutoText>
              ))}
              {section.ordered?.map((item, idx) => (
                <AutoText
                  key={item}
                  style={[
                    styles.body,
                    { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                  ]}
                >
                  {`${idx + 1}. ${item}`}
                </AutoText>
              ))}
            </View>
          ))}

          <ActionButton variant="outline" onPress={onClose}>
            Close Policy Viewer
          </ActionButton>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  headerTitle: { fontSize: 18 },
  tabBar: { paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1 },
  tabRow: { flexDirection: "row", gap: 6, paddingRight: 16 },
  tabChip: { borderRadius: Radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  pad: { padding: 14, gap: 12, paddingBottom: 32 },
  metaBanner: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 6 },
  docTitle: { fontSize: 19, lineHeight: 26 },
  docSub: { fontSize: 13, lineHeight: 20 },
  updated: { fontSize: 11, marginTop: 2 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 8 },
  secHeading: { fontSize: 15, lineHeight: 22 },
  body: { fontSize: 13, lineHeight: 20 },
});
