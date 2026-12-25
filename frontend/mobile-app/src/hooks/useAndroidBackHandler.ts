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
  const lastBackAtRef = useRef<number>(0);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (opts.hasSheetOpen) {
        opts.onCloseSheet();
        return true;
      }
      if (opts.hasModalOpen) {
        opts.onCloseModal();
        return true;
      }
      if (opts.hasIntakeOpen) {
        opts.onRequestCloseIntake();
        return true;
      }
      if (opts.activeTab !== 0) {
        opts.onResetToRootTab();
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
  }, [opts]);
}
