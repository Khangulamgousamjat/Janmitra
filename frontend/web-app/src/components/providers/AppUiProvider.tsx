"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { LocaleCode, UiThemeId } from "@janmitra/shared";
import {
  readStoredLocale,
  saveStoredLocale,
  UI_DICTIONARIES,
  type UiDictionary,
} from "@/lib/i18n";
import { AutoPageTranslator } from "@/components/providers/AutoPageTranslator";
import { StaffIdleGuard } from "@/components/auth/StaffIdleGuard";
import { fetchMe, invalidateMeCache } from "@/lib/authApi";
import { clearCsrfToken, getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { subscribeLogoutBroadcast, type LogoutDoor } from "@/lib/logoutChannel";
import { clearStaffActivity } from "@/lib/safeRedirect";
import { applyTheme, DEFAULT_THEME_ID, readStoredTheme } from "@/lib/theme";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface AppUiContextValue {
  theme: UiThemeId;
  setTheme: (next: UiThemeId) => void;
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
  t: UiDictionary;
  isOnline: boolean;
  toasts: ToastItem[];
  showToast: (tone: ToastTone, message: string) => void;
  dismissToast: (id: string) => void;
  lastLogoutEventAt: number | null;
  lastLogoutDoor: LogoutDoor | null;
  clearLogoutEvent: () => void;
}

const AppUiContext = createContext<AppUiContextValue | null>(null);

export function AppUiProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<UiThemeId>(DEFAULT_THEME_ID);
  const [locale, setLocaleState] = useState<LocaleCode>("en");
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastLogoutEventAt, setLastLogoutEventAt] = useState<number | null>(null);
  const [lastLogoutDoor, setLastLogoutDoor] = useState<LogoutDoor | null>(null);

  useEffect(() => {
    setThemeState(readStoredTheme());
    const storedLocale = readStoredLocale();
    setLocaleState(storedLocale);
    document.documentElement.lang = storedLocale;
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const unsubLogout = subscribeLogoutBroadcast((door) => {
      invalidateMeCache();
      clearCsrfToken();
      if (door === "staff") {
        clearStaffActivity();
      }
      setLastLogoutDoor(door);
      setLastLogoutEventAt(Date.now());
    });

    // Whenever a user signs back in within the same tab, clear stale logout markers immediately
    // so newly mounted dashboards never bounce the freshly authenticated user back to login.
    const unsubSession = subscribeSessionPreview(() => {
      if (getSessionPreview() !== null) {
        setLastLogoutEventAt(null);
        setLastLogoutDoor(null);
      }
    });

    // Defer silent session hydration slightly so initial page buttons & navigation respond instantaneously.
    const hydrateTimer = window.setTimeout(() => {
      void fetchMe({ skipIdleRefresh: true }).catch(() => {
        // Unauthenticated visitors and offline sessions stay cleanly signed out.
      });
    }, 250);

    return () => {
      window.clearTimeout(hydrateTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      unsubLogout();
      unsubSession();
    };
  }, []);

  const clearLogoutEvent = useCallback(() => {
    setLastLogoutEventAt(null);
    setLastLogoutDoor(null);
  }, []);

  const setTheme = useCallback((next: UiThemeId) => {
    setThemeState(next);
    applyTheme(next);
  }, []);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
    saveStoredLocale(next);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (tone: ToastTone, message: string) => {
      const id = `t-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      const holdMs = tone === "error" ? 6000 : 4000;
      window.setTimeout(() => dismissToast(id), holdMs);
    },
    [dismissToast],
  );

  const value = useMemo<AppUiContextValue>(
    () => ({
      theme,
      setTheme,
      locale,
      setLocale,
      t: UI_DICTIONARIES[locale],
      isOnline,
      toasts,
      showToast,
      dismissToast,
      lastLogoutEventAt,
      lastLogoutDoor,
      clearLogoutEvent,
    }),
    [
      theme,
      setTheme,
      locale,
      setLocale,
      isOnline,
      toasts,
      showToast,
      dismissToast,
      lastLogoutEventAt,
      lastLogoutDoor,
      clearLogoutEvent,
    ],
  );

  return (
    <AppUiContext.Provider value={value}>
      <AutoPageTranslator locale={locale} />
      <StaffIdleGuard onIdleLogout={(msg) => showToast("warning", msg)} />
      {children}
    </AppUiContext.Provider>
  );
}

export function useAppUi(): AppUiContextValue {
  const ctx = useContext(AppUiContext);
  if (!ctx) {
    throw new Error("useAppUi must be used inside <AppUiProvider>.");
  }
  return ctx;
}
