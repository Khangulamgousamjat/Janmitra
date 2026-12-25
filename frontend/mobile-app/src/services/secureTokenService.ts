import * as SecureStore from "expo-secure-store";
import { ASYNC_STORAGE_ALLOWLIST, CITIZEN_DRAFT_KEY_PREFIX } from "@janmitra/shared";

const SESSION_TOKEN_KEY = "janmitra_session_token_v1";
const ALLOWLIST_SET = new Set<string>(ASYNC_STORAGE_ALLOWLIST);

let cachedToken: string | null = null;

/**
 * Hardware-backed token store (Android Keystore / iOS Keychain via expo-secure-store).
 * STRICT SECURITY RULE (MOB-S01): ZERO auth tokens, OTPs, or passwords in AsyncStorage!
 */
export const secureTokenService = {
  async hydrate(): Promise<string | null> {
    try {
      const token = await SecureStore.getItemAsync(SESSION_TOKEN_KEY);
      cachedToken = token || null;
      return cachedToken;
    } catch {
      cachedToken = null;
      return null;
    }
  },

  getCachedToken(): string | null {
    return cachedToken;
  },

  async setToken(token: string): Promise<void> {
    const clean = token.trim();
    if (!clean) return;
    cachedToken = clean;
    await SecureStore.setItemAsync(SESSION_TOKEN_KEY, clean, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async clearToken(): Promise<void> {
    cachedToken = null;
    try {
      await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
    } catch {
      // Ignore deletion error if entry already absent.
    }
  },
};

/** Runtime assertion confirming an AsyncStorage key belongs strictly to the non-sensitive allowlist. */
export function isAllowedAsyncStorageKey(key: string): boolean {
  if (ALLOWLIST_SET.has(key)) return true;
  return key.startsWith(CITIZEN_DRAFT_KEY_PREFIX) && key.endsWith("_v1");
}
