import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import * as Notifications from "expo-notifications";
import type { AuthUser } from "@janmitra/shared";
import {
  ActiveSessionsModal,
  AppTopHeader,
  BrandedTransitionLoader,
  BrandToastHost,
  ChangePasswordModal,
  DeleteAccountOtpModal,
  LanguageShutterButton,
  NotificationCenterModal,
  SessionExpiredDialog,
  ToastProvider,
  useToast,
} from "@/components";
import { useAndroidBackHandler } from "@/hooks/useAndroidBackHandler";
import { useAppFonts } from "@/hooks/useAppFonts";
import { useAppStateSessionCheck } from "@/hooks/useAppStateSessionCheck";
import { CitizenAuthScreen, GuestTrackScreen, StaffLoginScreen, WelcomeScreen } from "@/screens/auth";
import { CitizenWorkspaceScreen, GrievanceIntakeWizardScreen } from "@/screens/citizen";
import { StaffWorkspaceScreen } from "@/screens/staff";
import {
  authService,
  biometricService,
  configureNotificationHandler,
  isStaffPushEligible,
  NetworkService,
  parseIncomingNotification,
  pushNotificationService,
  resolveStaffDeepLink,
  secureTokenService,
  setSessionExpiredHandler,
  type PushRegistrationResult,
  type StaffNotificationItem,
} from "@/services";
import { AppThemeProvider } from "@/theme";

configureNotificationHandler();

const STAFF_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const STAFF_IDLE_CHECK_INTERVAL_MS = 30_000;

type UnauthRoute = "welcome" | "citizen" | "staff" | "guest-intake" | "guest-track";

function AppShell({ initialUser }: { initialUser: AuthUser | null }) {
  const { showToast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [route, setRoute] = useState<UnauthRoute>("welcome");
  const [prefillTitle, setPrefillTitle] = useState("");
  const [prefillTrackId, setPrefillTrackId] = useState("");
  const [citizenTab, setCitizenTab] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [staffTab, setStaffTab] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [intakeDirty, setIntakeDirty] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(NetworkService.isOnline());
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | undefined>(undefined);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Phase M10: Staff-only operational alerts & deep-link state (ZERO citizen push prompts!).
  const [notifOpen, setNotifOpen] = useState(false);
  const [staffAlerts, setStaffAlerts] = useState<StaffNotificationItem[]>([]);
  const [pushReg, setPushReg] = useState<PushRegistrationResult | null>(null);
  const [deepLinkCaseRef, setDeepLinkCaseRef] = useState<string | null>(null);

  const isStaff = isStaffPushEligible(user?.role);
  const isStaffRef = useRef(isStaff);
  isStaffRef.current = isStaff;
  const staffTabRef = useRef<0 | 1 | 2 | 3 | 4>(staffTab);
  staffTabRef.current = staffTab;
  const lastStaffActiveAtRef = useRef<number>(Date.now());
  const lastStaffTabRef = useRef<0 | 1 | 2 | 3 | 4>(0);
  const lastExpiredDoorRef = useRef<"citizen" | "staff">("citizen");
  const idleExpiringRef = useRef(false);

  const unreadAlertsCount = useMemo(
    () => staffAlerts.filter((a) => !a.read).length,
    [staffAlerts],
  );

  const expireStaffIdle = useCallback(() => {
    if (idleExpiringRef.current || !isStaffRef.current) return;
    idleExpiringRef.current = true;
    lastExpiredDoorRef.current = "staff";
    lastStaffTabRef.current = staffTabRef.current;
    void pushNotificationService.deregisterOnSignOut().catch(() => {});
    void authService.logoutAccount().catch(() => {});
    setStaffAlerts([]);
    setPushReg(null);
    setNotifOpen(false);
    setDeepLinkCaseRef(null);
    setUser(null);
    setRoute("staff");
    setSessionExpiredMessage(
      "Your official session expired after 30 minutes of inactivity. Please sign in again to continue.",
    );
    setSessionExpiredOpen(true);
  }, []);

  useEffect(() => {
    const stopNet = NetworkService.start();
    const unsub = NetworkService.subscribe((online, recovered) => {
      setIsOnline(online);
      if (recovered) {
        showToast("success", "Back online.");
      } else if (!online) {
        showToast("offline", "No internet connection.");
      }
    });
    setSessionExpiredHandler(() => {
      const door: "staff" | "citizen" = isStaffRef.current ? "staff" : "citizen";
      lastExpiredDoorRef.current = door;
      if (door === "staff") {
        lastStaffTabRef.current = staffTabRef.current;
        setStaffAlerts([]);
        setPushReg(null);
        setNotifOpen(false);
        setDeepLinkCaseRef(null);
      }
      setUser(null);
      setRoute(door);
      setSessionExpiredMessage(
        door === "staff"
          ? "Your official session has expired. Please sign in again to return to your workspace."
          : undefined,
      );
      setSessionExpiredOpen(true);
    });
    return () => {
      setSessionExpiredHandler(null);
      unsub();
      stopNet();
    };
  }, [showToast]);

  // Staff/Admin-only 30-minute idle timer (citizens remain signed in persistently).
  useEffect(() => {
    if (!isStaff) {
      idleExpiringRef.current = false;
      return;
    }
    lastStaffActiveAtRef.current = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - lastStaffActiveAtRef.current >= STAFF_IDLE_TIMEOUT_MS) {
        expireStaffIdle();
      }
    }, STAFF_IDLE_CHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isStaff, expireStaffIdle]);

  const handleForeground = useCallback(
    (bgMs: number) => {
      if (!user || !secureTokenService.getCachedToken()) return;
      if (isStaffRef.current && Date.now() - lastStaffActiveAtRef.current >= STAFF_IDLE_TIMEOUT_MS) {
        expireStaffIdle();
        return;
      }
      void biometricService.loadPreference().then(async (pref) => {
        if (pref.enabled && bgMs >= pref.autoLockMinutes * 60_000) {
          const ok = await biometricService.promptUnlock("Unlock your JanMitra session");
          if (!ok) {
            showToast("warning", "Biometric unlock cancelled.");
          }
        }
      });
    },
    [user, showToast, expireStaffIdle],
  );

  const handleRevalidate = useCallback(() => {
    if (!secureTokenService.getCachedToken()) return;
    void authService
      .fetchMe({ skipIdleRefresh: true })
      .then((res) => {
        if (res.data?.user) setUser(res.data.user);
      })
      .catch(() => {
        // 401 handled globally; offline keeps cached session cleanly.
      });
  }, []);

  useAppStateSessionCheck({
    enabled: Boolean(user),
    onForeground: handleForeground,
    onRevalidate: handleRevalidate,
  });

  const handleRouteToDeepLink = useCallback(
    (rawData: unknown) => {
      if (!isStaff) return;
      const target = resolveStaffDeepLink(rawData);
      if (!target) {
        showToast("warning", "Ignored unrecognized or invalid alert link.");
        return;
      }
      setNotifOpen(false);
      setStaffTab(target.targetTab);
      if (target.publicRef) {
        setDeepLinkCaseRef(target.publicRef);
      }
    },
    [isStaff, showToast],
  );

  const syncOutboxAlerts = useCallback(async () => {
    if (!isStaff) return;
    try {
      const outbox = await pushNotificationService.fetchOperationalOutboxAlerts();
      if (outbox.length === 0) return;
      setStaffAlerts((prev) => {
        const existingIds = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        for (const item of outbox) {
          if (!existingIds.has(item.id)) merged.push(item);
        }
        return merged.slice(0, 50);
      });
    } catch {
      // Workers without audit.read receive 403 silently — keep live push alerts only.
    }
  }, [isStaff]);

  useEffect(() => {
    if (!user || !isStaffPushEligible(user.role)) {
      setPushReg(null);
      setStaffAlerts([]);
      setNotifOpen(false);
      setDeepLinkCaseRef(null);
      return;
    }

    let cancelled = false;
    void pushNotificationService.registerForStaff(user.role).then((res) => {
      if (!cancelled) setPushReg(res);
    });
    void syncOutboxAlerts();

    const recvSub = Notifications.addNotificationReceivedListener((notification) => {
      const item = parseIncomingNotification(
        notification.request.identifier,
        notification.request.content.title,
        notification.request.content.body,
        notification.request.content.data,
      );
      if (item) {
        setStaffAlerts((prev) => [item, ...prev.filter((x) => x.id !== item.id)].slice(0, 50));
      }
    });

    const respSub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleRouteToDeepLink(response.notification.request.content.data);
    });

    return () => {
      cancelled = true;
      recvSub.remove();
      respSub.remove();
    };
  }, [user, syncOutboxAlerts, handleRouteToDeepLink]);

  useAndroidBackHandler({
    hasSheetOpen: notifOpen,
    onCloseSheet: () => setNotifOpen(false),
    hasModalOpen: pwdOpen || sessionsOpen || deleteOpen,
    onCloseModal: () => {
      setPwdOpen(false);
      setSessionsOpen(false);
      setDeleteOpen(false);
    },
    hasIntakeOpen: route === "guest-intake" || (user?.role === "citizen" && citizenTab === 1),
    isIntakeDirty: intakeDirty,
    onRequestCloseIntake: () => {
      setRoute("welcome");
      setCitizenTab(0);
    },
    activeTab:
      user?.role === "citizen"
        ? citizenTab
        : user
          ? staffTab
          : route !== "welcome"
            ? 1
            : 0,
    onResetToRootTab: () => {
      if (user?.role === "citizen") setCitizenTab(0);
      else if (user) setStaffTab(0);
      else setRoute("welcome");
    },
  });

  const handleSignOut = async () => {
    if (isStaff) {
      await pushNotificationService.deregisterOnSignOut();
    }
    await authService.logoutAccount();
    setStaffAlerts([]);
    setPushReg(null);
    setNotifOpen(false);
    setDeepLinkCaseRef(null);
    lastStaffTabRef.current = 0;
    lastExpiredDoorRef.current = "citizen";
    setUser(null);
    setCitizenTab(0);
    setStaffTab(0);
    setRoute("welcome");
    showToast("success", "Signed out cleanly.");
  };

  return (
    <View
      style={styles.root}
      onStartShouldSetResponderCapture={() => {
        if (isStaffRef.current) {
          lastStaffActiveAtRef.current = Date.now();
        }
        return false;
      }}
    >
      {!user && route === "guest-intake" ? (
        <GrievanceIntakeWizardScreen
          mode="GUEST"
          initialTitle={prefillTitle}
          onDirtyChange={setIntakeDirty}
          onExit={() => {
            setPrefillTitle("");
            setRoute("welcome");
          }}
        />
      ) : !user && route === "guest-track" ? (
        <GuestTrackScreen
          initialId={prefillTrackId}
          onBack={() => {
            setPrefillTrackId("");
            setRoute("welcome");
          }}
        />
      ) : !user && route === "welcome" ? (
        <WelcomeScreen
          onOpenCitizenLogin={() => setRoute("citizen")}
          onOpenStaffLogin={() => setRoute("staff")}
          onOpenGuestSubmit={(q) => {
            setPrefillTitle(q ?? "");
            setRoute("guest-intake");
          }}
          onOpenTrack={(q) => {
            setPrefillTrackId(q ?? "");
            setRoute("guest-track");
          }}
        />
      ) : (
        <>
          <AppTopHeader
            onBack={!user ? () => setRoute("welcome") : undefined}
            title={
              user
                ? user.role.replace(/_/g, " ")
                : route === "staff"
                  ? "Staff Login"
                  : "Citizen Login"
            }
            isOnline={isOnline}
            onProbeNetwork={() => {
              void NetworkService.probeNetwork().then((online) => {
                showToast(
                  online ? "success" : "offline",
                  online ? "Connection active." : "Still offline.",
                );
              });
            }}
            showNotificationBell={isStaff}
            unreadCount={unreadAlertsCount}
            onPressBell={() => setNotifOpen(true)}
            rightSlot={<LanguageShutterButton />}
          />

          {!user ? (
            route === "citizen" ? (
              <CitizenAuthScreen
                onSignedIn={(signedUser) => {
                  setCitizenTab(0);
                  setUser(signedUser);
                }}
                onSwitchToStaffLogin={() => setRoute("staff")}
              />
            ) : (
              <StaffLoginScreen
                onSignedIn={(signedUser) => {
                  lastStaffActiveAtRef.current = Date.now();
                  idleExpiringRef.current = false;
                  setStaffTab(lastStaffTabRef.current);
                  setUser(signedUser);
                }}
                onSwitchToCitizenLogin={() => setRoute("citizen")}
              />
            )
          ) : user.role === "citizen" ? (
            <CitizenWorkspaceScreen
              user={user}
              activeTab={citizenTab}
              onChangeTab={setCitizenTab}
              onUserUpdated={setUser}
              onIntakeDirtyChange={setIntakeDirty}
              onOpenChangePassword={() => setPwdOpen(true)}
              onOpenSessions={() => setSessionsOpen(true)}
              onOpenDeleteAccount={() => setDeleteOpen(true)}
              onSignOut={handleSignOut}
            />
          ) : (
            <StaffWorkspaceScreen
              user={user}
              activeTab={staffTab}
              onChangeTab={setStaffTab}
              onOpenChangePassword={() => setPwdOpen(true)}
              onOpenSessions={() => setSessionsOpen(true)}
              onSignOut={handleSignOut}
              externalCaseRef={deepLinkCaseRef}
              onExternalCaseHandled={() => setDeepLinkCaseRef(null)}
            />
          )}
        </>
      )}

      <ChangePasswordModal
        visible={pwdOpen}
        user={user}
        onClose={() => setPwdOpen(false)}
      />
      <ActiveSessionsModal
        visible={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
      />
      <DeleteAccountOtpModal
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setUser(null);
          setRoute("welcome");
        }}
      />
      <SessionExpiredDialog
        visible={sessionExpiredOpen}
        message={sessionExpiredMessage}
        onSignIn={() => {
          setSessionExpiredOpen(false);
          setRoute(lastExpiredDoorRef.current);
        }}
      />
      <NotificationCenterModal
        visible={notifOpen}
        items={staffAlerts}
        registration={pushReg}
        onClose={() => setNotifOpen(false)}
        onMarkRead={(id) =>
          setStaffAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)))
        }
        onMarkAllRead={() =>
          setStaffAlerts((prev) => prev.map((a) => ({ ...a, read: true })))
        }
        onOpenAlert={(item) =>
          handleRouteToDeepLink({
            event_type: item.category,
            public_reference: item.publicRef ?? undefined,
          })
        }
        onRefreshOutbox={syncOutboxAlerts}
      />
      <BrandToastHost />
    </View>
  );
}

/** Phase M5 Root Entry: Welcome screen w/ live FastAPI ticker & leadership sync. */
export default function App() {
  const { ready: fontsReady, fontsLoaded } = useAppFonts();
  const [authReady, setAuthReady] = useState(false);
  const [initialUser, setInitialUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    void secureTokenService
      .hydrate()
      .then(async (tok) => {
        if (!tok) return;
        try {
          const res = await authService.fetchMe();
          if (res.data?.user) setInitialUser(res.data.user);
        } catch {
          // 401 wipes token automatically; offline keeps token intact.
        }
      })
      .finally(() => setAuthReady(true));
  }, []);

  const bootReady = fontsReady && authReady;

  return (
    <AppThemeProvider fontsLoaded={fontsLoaded}>
      <ToastProvider>
        {bootReady ? (
          <AppShell initialUser={initialUser} />
        ) : (
          <BrandedTransitionLoader variant="splash" message="Preparing JanMitra…" />
        )}
      </ToastProvider>
    </AppThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
