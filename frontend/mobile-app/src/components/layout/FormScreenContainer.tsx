import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppTheme } from "@/theme";

interface FormScreenContainerProps {
  header?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
  /** Set true when an outer AppTopHeader already handles the top status bar inset. */
  hasTopHeader?: boolean;
}

/**
 * Form wrapper with scrollable body (keyboardShouldPersistTaps="handled")
 * and pinned opaque bottom action bar above OS safe area.
 */
export function FormScreenContainer({
  header,
  footer,
  children,
  hasTopHeader = false,
}: FormScreenContainerProps) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  return (
    <SafeAreaView
      edges={hasTopHeader ? ["bottom"] : ["top", "bottom"]}
      style={[styles.safe, { backgroundColor: colors.bgCream }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      {header}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.body,
            {
              maxWidth: isTablet ? 900 : undefined,
              paddingHorizontal: isTablet ? 32 : 16,
            },
          ]}
        >
          {children}
        </ScrollView>
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.borderSubtle,
              paddingHorizontal: isTablet ? 32 : 16,
            },
          ]}
        >
          <View style={[styles.footerInner, { maxWidth: isTablet ? 900 : undefined }]}>
            {footer}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  body: {
    width: "100%",
    alignSelf: "center",
    paddingVertical: 16,
    gap: 14,
  },
  footer: {
    borderTopWidth: 1,
    paddingVertical: 12,
  },
  footerInner: {
    width: "100%",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
