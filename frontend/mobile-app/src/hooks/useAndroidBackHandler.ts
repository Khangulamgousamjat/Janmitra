import { useEffect, useRef } from "react";
import { BackHandler, Platform, ToastAndroid } from "react-native";
import { Timings } from "@/theme/colors";

interface FiveTierBackOptions {
  /** Tier 1: NotificationCenterModal / bottom sheet */
  hasSheetOpen: boolean;
  onCloseSheet: () => void;
  /** Tier 2: Manual / Tutorial / ChangePassword / Confirmation / Detail modal */
  hasModalOpen: boolean;
  onCloseModal: () => void;
  /** Tier 3: Active Intake Wizard (dirty guard prompts discard confirmation!) */
  hasIntakeOpen: boolean;
  isIntakeDirty: boolean;
  onRequestCloseIntake: () => void;
  /** Tier 4: Secondary tab -> root tab 0 */
  activeTab: number;
  onResetToRootTab: () => void;
}

/**
 * Exact 5-Tier Android Hardware BackHandler Stack (02_Mobile_App_Flow.md §3):
 * 1. Close Notification/sheet
 * 2. Close Modal
 * 3. Close Intake Wizard (dirty guard handled by caller ConfirmationModal)
 * 4. Secondary tab -> Tab 0
 * 5. Double-press within 2000ms to exit app
 */
export function useAndroidBackHandler(opts: FiveTierBackOptions): void {
  const optsRef = useRef<FiveTierBackOptions>(opts);
  optsRef.current = opts;
  const lastBackAtRef = useRef<number>(0);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const current = optsRef.current;
      if (current.hasSheetOpen) {
        current.onCloseSheet();
        return true;
      }
      if (current.hasModalOpen) {
        current.onCloseModal();
        return true;
      }
      if (current.hasIntakeOpen) {
        current.onRequestCloseIntake();
        return true;
      }
      if (current.activeTab !== 0) {
        current.onResetToRootTab();
        return true;
      }

      const now = Date.now();
      if (now - lastBackAtRef.current <= Timings.doubleBackExitMs) {
        return false; // Allow OS to exit app cleanly
      }
      lastBackAtRef.current = now;
      ToastAndroid.show("Press back again to exit JanMitra", ToastAndroid.SHORT);
      return true;
    });

    return () => sub.remove();
  }, []);
}
