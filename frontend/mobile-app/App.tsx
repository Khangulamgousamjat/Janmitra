import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  ActionButton,
  AppTopHeader,
  BrandedTransitionLoader,
  BrandToastHost,
  CharCounterInput,
  ConfirmationModal,
  CopyableIdPill,
  EmptyState,
  ErrorState,
  FeedbackNotice,
  LanguageShutterButton,
  OfflineBanner,
  PasswordInput,
  PermissionDeniedState,
  ScreenContainer,
  SessionExpiredDialog,
  SkeletonCard,
  SlowNetworkNotice,
  ThemeSwatchPicker,
  ToastProvider,
  UpdatesTickerBar,
  useToast,
} from "@/components";
import { useAndroidBackHandler } from "@/hooks/useAndroidBackHandler";
import { useAppFonts } from "@/hooks/useAppFonts";
import { useAppStateSessionCheck } from "@/hooks/useAppStateSessionCheck";
import {
  NetworkService,
  secureTokenService,
  setSessionExpiredHandler,
} from "@/services";
import { AppThemeProvider, devanagariLineHeight, Radii, resolveFont, useAppTheme } from "@/theme";

function DesignSystemAndLifecycleShell() {
  const { colors, locale, isDevanagari, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const [samplePwd, setSamplePwd] = useState("");
  const [sampleNote, setSampleNote] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(NetworkService.isOnline());
  const [activeTab, setActiveTab] = useState(0);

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
    setSessionExpiredHandler(() => setSessionExpiredOpen(true));
    return () => {
      setSessionExpiredHandler(null);
      unsub();
      stopNet();
    };
  }, [showToast]);

  const handleRevalidate = useCallback((_bgMs: number) => {
    // Phase M4 wires silent GET /api/v1/auth/me check when token is present.
    void NetworkService.probeNetwork();
  }, []);

  useAppStateSessionCheck({
    enabled: true,
    onRevalidate: handleRevalidate,
  });

  useAndroidBackHandler({
    hasSheetOpen: false,
    onCloseSheet: () => {},
    hasModalOpen: confirmOpen,
    onCloseModal: () => setConfirmOpen(false),
    hasIntakeOpen: false,
    isIntakeDirty: false,
    onRequestCloseIntake: () => {},
    activeTab,
    onResetToRootTab: () => setActiveTab(0),
  });

  const sampleHeading =
    locale === "mr"
      ? "जनमित्र — सार्वजनिक तक्रार निवारण"
      : locale === "hi"
        ? "जनमित्र — सार्वजनिक शिकायत निवारण"
        : "JanMitra — Core Ready (Phase M3)";

  return (
    <View style={styles.root}>
      <AppTopHeader
        title="Phase M3"
        isOnline={isOnline}
        onProbeNetwork={() => {
          void NetworkService.probeNetwork().then((online) => {
            showToast(online ? "success" : "offline", online ? "Connection active." : "Still offline.");
          });
        }}
        rightSlot={<LanguageShutterButton />}
      />
      <UpdatesTickerBar
        items={[
          { id: "1", text: sampleHeading },
          { id: "2", text: "SecureStore · NetInfo · Biometrics · 5-Tier BackHandler active" },
        ]}
      />
      <ScreenContainer>
        <View style={styles.stack}>
          {!isOnline && <OfflineBanner onRetry={() => void NetworkService.probeNetwork()} />}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <Text
              style={[
                styles.heading,
                {
                  color: colors.primary,
                  fontFamily: resolveFont(fontsLoaded, "manropeExtraBold"),
                  lineHeight: devanagariLineHeight(22, isDevanagari),
                },
              ]}
            >
              {sampleHeading}
            </Text>
            <ThemeSwatchPicker />
            <CopyableIdPill value="GRV-2026-A1B2C3D4" />
            <PasswordInput
              label="Sample Password (never trimmed)"
              value={samplePwd}
              onChangeText={setSamplePwd}
              placeholder="Type password…"
            />
            <CharCounterInput
              label="Description Counter (90% amber warning)"
              value={sampleNote}
              onChangeText={setSampleNote}
              maxLength={40}
              multiline
              placeholder="Test English / मराठी / हिंदी conjuncts…"
            />
            <View style={styles.btnRow}>
              <ActionButton
                showArrow
                onAction={async () => {
                  NetworkService.requireOnline("run action check");
                  await new Promise((resolve) => setTimeout(resolve, 350));
                  showToast("success", "Action confirmed once (double-tap safe).");
                }}
              >
                Verify Guard
              </ActionButton>
              <ActionButton variant="outline" onPress={() => setConfirmOpen(true)}>
                Open Confirm
              </ActionButton>
            </View>
          </View>

          <FeedbackNotice message="AI Suggestion chip — visually separated from official facts." />
          <SlowNetworkNotice />
          <EmptyState
            title="No grievances submitted yet."
            description="EmptyState primitive ready for Citizen & Staff workspaces."
            ctaLabel="Toast Demo"
            onCta={() => showToast("warning", "Toast notification verified.")}
          />
          <ErrorState message="Recoverable error preview." correlationId="cid-demo-001" />
          <PermissionDeniedState message="403 refusal keeps user signed in." />
          <SkeletonCard height={64} />
        </View>
      </ScreenContainer>

      <ConfirmationModal
        visible={confirmOpen}
        title="Discard changes?"
        message="This verifies the opaque ConfirmationModal component."
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          showToast("info", "Confirmed cleanly.");
        }}
      />
      <SessionExpiredDialog
        visible={sessionExpiredOpen}
        onSignIn={() => setSessionExpiredOpen(false)}
      />
      <BrandToastHost />
    </View>
  );
}

/** Phase M3 Root Entry: loads offline fonts + hydrates expo-secure-store session token. */
export default function App() {
  const { ready: fontsReady, fontsLoaded } = useAppFonts();
  const [storeReady, setStoreReady] = useState(false);

  useEffect(() => {
    void secureTokenService.hydrate().finally(() => setStoreReady(true));
  }, []);

  const bootReady = fontsReady && storeReady;

  return (
    <AppThemeProvider fontsLoaded={fontsLoaded}>
      <ToastProvider>
        {bootReady ? (
          <DesignSystemAndLifecycleShell />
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
  stack: {
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  heading: {
    fontSize: 22,
  },
  btnRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
});
