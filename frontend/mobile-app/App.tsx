import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { AuthUser } from "@janmitra/shared";
import {
  ActiveSessionsModal,
  AppTopHeader,
  BrandedTransitionLoader,
  BrandToastHost,
  ChangePasswordModal,
  DeleteAccountOtpModal,
  LanguageShutterButton,
  SessionExpiredDialog,
  ToastProvider,
  useToast,
} from "@/components";
import { useAndroidBackHandler } from "@/hooks/useAndroidBackHandler";
import { useAppFonts } from "@/hooks/useAppFonts";
import { useAppStateSessionCheck } from "@/hooks/useAppStateSessionCheck";
import { CitizenAuthScreen, GuestTrackScreen, WelcomeScreen } from "@/screens/auth";
import {
  CitizenChatScreen,
  CitizenWorkspaceScreen,
  GrievanceIntakeWizardScreen,
} from "@/screens/citizen";
import {
  authService,
  biometricService,
  NetworkService,
  secureTokenService,
  setSessionExpiredHandler,
} from "@/services";
import { AppThemeProvider } from "@/theme";

type UnauthRoute = "welcome" | "citizen" | "guest-intake" | "guest-track";

const CITIZEN_ONLY_MESSAGE =
  "This mobile app is for citizens only. Government officials should use the secure Web Admin Portal.";

function AppShell({ initialUser }: { initialUser: AuthUser | null }) {
  const { showToast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(
    initialUser && initialUser.role === "citizen" ? initialUser : null,
  );
  const [route, setRoute] = useState<UnauthRoute>("welcome");
  const [prefillTitle, setPrefillTitle] = useState("");
  const [prefillTrackId, setPrefillTrackId] = useState("");
  const [citizenTab, setCitizenTab] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [intakeDirty, setIntakeDirty] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(NetworkService.isOnline());
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState(false);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [guestChatOpen, setGuestChatOpen] = useState(false);

  const rejectIfNonCitizen = useCallback(
    (candidate: AuthUser): boolean => {
      if (candidate.role === "citizen") return false;
      void authService.logoutAccount().catch(() => {});
      setUser(null);
      setRoute("welcome");
      showToast("warning", CITIZEN_ONLY_MESSAGE);
      return true;
    },
    [showToast],
  );

  useEffect(() => {
    if (initialUser && initialUser.role !== "citizen") {
      rejectIfNonCitizen(initialUser);
    }
  }, [initialUser, rejectIfNonCitizen]);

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
      setUser(null);
      setRoute("citizen");
      setSessionExpiredOpen(true);
    });
    return () => {
      setSessionExpiredHandler(null);
      unsub();
      stopNet();
    };
  }, [showToast]);

  // Persistent citizen sessions: zero idle timeout; optional biometric lock on app return only.
  const handleForeground = useCallback(
    (bgMs: number) => {
      if (!user || !secureTokenService.getCachedToken()) return;
      void biometricService.loadPreference().then(async (pref) => {
        if (pref.enabled && bgMs >= pref.autoLockMinutes * 60_000) {
          const ok = await biometricService.promptUnlock("Unlock your JanMitra session");
          if (!ok) {
            showToast("warning", "Biometric unlock cancelled.");
          }
        }
      });
    },
    [user, showToast],
  );

  const handleRevalidate = useCallback(() => {
    if (!secureTokenService.getCachedToken()) return;
    void authService
      .fetchMe()
      .then((res) => {
        const fetched = res.data?.user;
        if (fetched && !rejectIfNonCitizen(fetched)) {
          setUser(fetched);
        }
      })
      .catch(() => {
        // 401 handled globally; offline keeps cached citizen session cleanly.
      });
  }, [rejectIfNonCitizen]);

  useAppStateSessionCheck({
    enabled: Boolean(user),
    onForeground: handleForeground,
    onRevalidate: handleRevalidate,
  });

  useAndroidBackHandler({
    hasSheetOpen: guestChatOpen,
    onCloseSheet: () => {
      setGuestChatOpen(false);
    },
    hasModalOpen: pwdOpen || sessionsOpen || deleteOpen,
    onCloseModal: () => {
      setPwdOpen(false);
      setSessionsOpen(false);
      setDeleteOpen(false);
    },
    hasIntakeOpen: route === "guest-intake" || (Boolean(user) && citizenTab === 1),
    isIntakeDirty: intakeDirty,
    onRequestCloseIntake: () => {
      setRoute("welcome");
      setCitizenTab(0);
    },
    activeTab: user ? citizenTab : route !== "welcome" ? 1 : 0,
    onResetToRootTab: () => {
      if (user) setCitizenTab(0);
      else setRoute("welcome");
    },
  });

  const handleSignOut = async () => {
    await authService.logoutAccount();
    setUser(null);
    setCitizenTab(0);
    setRoute("welcome");
    showToast("success", "Signed out cleanly.");
  };

  return (
    <View style={styles.root}>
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
          onOpenGuestChat={() => setGuestChatOpen(true)}
          onOpenLiveTraces={() => {}}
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
            title={user ? "Citizen Portal" : "Citizen Login"}
            isOnline={isOnline}
            onProbeNetwork={() => {
              void NetworkService.probeNetwork().then((online) => {
                showToast(
                  online ? "success" : "offline",
                  online ? "Connection active." : "Still offline.",
                );
              });
            }}
            rightSlot={<LanguageShutterButton />}
          />

          {!user ? (
            <CitizenAuthScreen
              onSignedIn={(signedUser) => {
                if (rejectIfNonCitizen(signedUser)) return;
                setCitizenTab(0);
                setUser(signedUser);
              }}
            />
          ) : (
            <CitizenWorkspaceScreen
              user={user}
              activeTab={citizenTab}
              onChangeTab={setCitizenTab}
              onUserUpdated={setUser}
              onIntakeDirtyChange={setIntakeDirty}
              onOpenChangePassword={() => setPwdOpen(true)}
              onOpenSessions={() => setSessionsOpen(true)}
              onOpenDeleteAccount={() => setDeleteOpen(true)}
              onOpenLiveTraces={() => {}}
              onSignOut={handleSignOut}
            />
          )}
        </>
      )}

      <CitizenChatScreen
        visible={!user && guestChatOpen}
        user={null}
        onClose={() => setGuestChatOpen(false)}
      />

      <ChangePasswordModal visible={pwdOpen} user={user} onClose={() => setPwdOpen(false)} />
      <ActiveSessionsModal visible={sessionsOpen} onClose={() => setSessionsOpen(false)} />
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
        onSignIn={() => {
          setSessionExpiredOpen(false);
          setRoute("citizen");
        }}
      />
      <BrandToastHost />
    </View>
  );
}

/** JanMitra Citizen Mobile App Root — 100% Citizen-Only (Admins use the Web Portal). */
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
          const res = await authService.fetchMe({
            skipIdleRefresh: true,
            timeoutMs: 12_000,
            maxAttempts: 1,
            suppressSessionExpired: true,
          });
          if (res.data?.user) {
            if (res.data.user.role === "citizen") {
              setInitialUser(res.data.user);
            } else {
              await authService.logoutAccount().catch(() => {});
            }
          }
        } catch {
          // 401 wipes token automatically; offline keeps citizen token intact.
        }
      })
      .finally(() => setAuthReady(true));
  }, []);

  const bootReady = fontsReady && authReady;

  return (
    <SafeAreaProvider>
      <AppThemeProvider fontsLoaded={fontsLoaded}>
        <ToastProvider>
          {bootReady ? (
            <AppShell initialUser={initialUser} />
          ) : (
            <BrandedTransitionLoader variant="splash" message="Preparing JanMitra…" />
          )}
        </ToastProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
