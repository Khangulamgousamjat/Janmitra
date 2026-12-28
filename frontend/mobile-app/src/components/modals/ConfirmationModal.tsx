import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { AutoText } from "@/components/ui/AutoText";
import { Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

/** Solid opaque confirmation modal for destructive / consequential actions (zero blur). */
export function ConfirmationModal({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onCancel,
  onConfirm,
}: ConfirmationModalProps) {
  const { colors, fontsLoaded } = useAppTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[
            styles.card,
            Elevations.lg,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
          onPress={() => {}}
        >
          <View style={styles.titleRow}>
            <Feather
              name={destructive ? "alert-triangle" : "info"}
              size={20}
              color={destructive ? colors.statusDanger : colors.primary}
            />
            <AutoText
              style={[
                styles.title,
                { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
              ]}
            >
              {title}
            </AutoText>
          </View>
          <AutoText
            style={[
              styles.body,
              { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
            ]}
          >
            {message}
          </AutoText>
          <View style={styles.actions}>
            <ActionButton variant="outline" size="sm" onPress={onCancel}>
              {cancelLabel}
            </ActionButton>
            <ActionButton
              variant={destructive ? "destructive" : "primary"}
              size="sm"
              onAction={onConfirm}
            >
              {confirmLabel}
            </ActionButton>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(43, 24, 27, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 18,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 6,
  },
});
