import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";

const BIOMETRIC_PREF_KEY = "janmitra_biometric_lock_pref_v1";

export interface BiometricLockPreference {
  enabled: boolean;
  /** Open config item (MOB-OPEN-003): default 5 min reference. */
  autoLockMinutes: number;
}

const DEFAULT_PREF: BiometricLockPreference = {
  enabled: false,
  autoLockMinutes: 5,
};

/**
 * Optional local Biometric App Lock ONLY for returning active sessions (MOB-R06 / MOB-APR-009).
 * NEVER replaces server password + Email OTP MFA on fresh login or token expiry!
 */
export const biometricService = {
  async isDeviceSupported(): Promise<boolean> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      return hasHardware && enrolled;
    } catch {
      return false;
    }
  },

  async loadPreference(): Promise<BiometricLockPreference> {
    try {
      const raw = await AsyncStorage.getItem(BIOMETRIC_PREF_KEY);
      if (!raw) return DEFAULT_PREF;
      const parsed = JSON.parse(raw) as Partial<BiometricLockPreference>;
      return {
        enabled: Boolean(parsed.enabled),
        autoLockMinutes:
          typeof parsed.autoLockMinutes === "number" && parsed.autoLockMinutes >= 1
            ? Math.min(60, Math.round(parsed.autoLockMinutes))
            : DEFAULT_PREF.autoLockMinutes,
      };
    } catch {
      return DEFAULT_PREF;
    }
  },

  async savePreference(pref: BiometricLockPreference): Promise<void> {
    await AsyncStorage.setItem(BIOMETRIC_PREF_KEY, JSON.stringify(pref));
  },

  async promptUnlock(promptMessage = "Unlock JanMitra"): Promise<boolean> {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
      });
      return result.success;
    } catch {
      return false;
    }
  },
};
