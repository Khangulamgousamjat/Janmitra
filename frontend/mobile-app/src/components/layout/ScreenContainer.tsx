import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { useAppTheme } from "@/theme";

interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  showBackdrop?: boolean;
  contentStyle?: ViewStyle;
}

/**
 * Core solid screen wrapper:
 * - SafeAreaView + StatusBar + iOS KeyboardAvoidingView
 * - Phone (< 768dp): 16dp horizontal padding; Tablet (>= 768dp): centered maxWidth 900
 * - Optional faint 24-spoke Ashoka Chakra watermark (APR-049)
 */
export function ScreenContainer({
  children,
  scroll = true,
  showBackdrop = true,
  contentStyle,
}: ScreenContainerProps) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const innerStyle: ViewStyle = {
    width: "100%",
    maxWidth: isTablet ? 900 : undefined,
    alignSelf: "center",
    paddingHorizontal: isTablet ? 32 : 16,
    paddingVertical: isTablet ? 24 : 12,
    flexGrow: 1,
    ...(contentStyle ?? {}),
  };

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={[styles.safe, { backgroundColor: colors.bgCream }]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      {showBackdrop && <AshokaChakraBackdrop />}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={innerStyle}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, innerStyle]}>{children}</View>
        )}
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
});
