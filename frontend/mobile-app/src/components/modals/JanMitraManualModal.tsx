import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { NoResultsState } from "@/components";
import { Radii, resolveFont, useAppTheme } from "@/theme";

interface ManualEntry {
  id: string;
  title: string;
  body: string;
}

const MANUAL_ENTRIES: ManualEntry[] = [
  {
    id: "roles",
    title: "Roles & Personal-Only Scope (v8.3)",
    body: "Field workers with personal-only scope see only their assigned KPIs and can only submit Rejection Recommendations. District/Municipal Leads can reassign PRIMARY owners and approve/reject. State Admin oversees statewide escalations, local admin accounts, and the Updates Ticker. Developer Main Admin manages global ops, health telemetry, and RBAC.",
  },
  {
    id: "hitl",
    title: "Sensitive & Critical Cases (HITL)",
    body: "Cases flagged SENSITIVE or Critical priority appear in the Review / Incidents tab and always require authorised human verification. Accessing a sensitive case detail writes an immutable DataAccessEvent audit record.",
  },
  {
    id: "clarify",
    title: "Clarifications & SLA Timer (v6.2)",
    body: "Clarifications are strictly officer-initiated structured questions — never free chat. Citizen non-response never auto-rejects or closes a grievance, and the SLA clock never pauses while awaiting a reply.",
  },
  {
    id: "ai",
    title: "AI Advisory vs Policy Rules",
    body: "The 8-node LangGraph pipeline proposes categories, summaries, RAG precedents, and duplicate links as advisory context only. Final routing, rejections, and closures remain strictly human and policy-enforced. External trace links show 'Observability not configured' when Langfuse is unset.",
  },
  {
    id: "ticker",
    title: "Live Updates Ticker (APR-050)",
    body: "Only State Admin and Developer Main Admin can publish, edit, pin, pause, or delete scrolling ticker notices. Updates sync immediately to Web and Mobile Welcome screens with zero app update needed.",
  },
  {
    id: "conflicts",
    title: "HTTP 409 Conflicts & Offline Protection",
    body: "If another staff member updates the same case or announcement first, JanMitra blocks overwrite (409), keeps your unsaved text intact, and offers Reload Latest. Consequential mutations require live internet connectivity.",
  },
  {
    id: "security",
    title: "Security & Session Hygiene",
    body: "Access tokens live exclusively in hardware-backed Expo SecureStore (Android Keystore / iOS Keychain) — never AsyncStorage. Change My Password and Active Sessions revocation are always available in the Ops tab.",
  },
];

interface JanMitraManualModalProps {
  visible: boolean;
  onClose: () => void;
}

/** Searchable offline Staff Quick-Reference Manual (Phase M9 / MOB-15). */
export function JanMitraManualModal({ visible, onClose }: JanMitraManualModalProps) {
  const { colors, fontsLoaded } = useAppTheme();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MANUAL_ENTRIES;
    return MANUAL_ENTRIES.filter(
      (e) => e.title.toLowerCase().includes(q) || e.body.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
            JanMitra Staff Manual
          </Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close manual">
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <View style={[styles.searchBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search manual topics…"
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
          />
        </View>

        <ScrollView contentContainerStyle={styles.pad}>
          {filtered.length === 0 ? (
            <NoResultsState onClear={() => setQuery("")} />
          ) : (
            filtered.map((entry) => (
              <View key={entry.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
                <Text style={[styles.title, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
                  {entry.title}
                </Text>
                <Text style={[styles.body, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  {entry.body}
                </Text>
              </View>
            ))
          )}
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
  headerTitle: { fontSize: 18 },
  searchBar: { padding: 12, borderBottomWidth: 1 },
  searchInput: { minHeight: 42, borderRadius: Radii.md, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  pad: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { borderRadius: Radii.lg, borderWidth: 1, padding: 14, gap: 6 },
  title: { fontSize: 15 },
  body: { fontSize: 13, lineHeight: 20 },
});
