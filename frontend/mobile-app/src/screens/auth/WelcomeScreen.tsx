import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { sanitizeGrievanceId, type PolicyKey } from "@janmitra/shared";
import {
  ActionButton,
  AshokaChakraBackdrop,
  JanMitraLogo,
  LanguageShutterButton,
  PolicyViewerModal,
  ThemeSwatchPicker,
  UpdatesTickerBar,
  useToast,
} from "@/components";
import { WELCOME_COPY } from "@/config/welcomeCopy";
import {
  FALLBACK_ANNOUNCEMENTS,
  INITIAL_LEADERSHIP_SLOTS,
  publicService,
  toTickerItems,
  type PublicAnnouncementRecord,
  type PublicLeadershipSlot,
} from "@/services/publicService";
import { devanagariLineHeight, Elevations, Radii, resolveFont, useAppTheme } from "@/theme";

const INDIA_EMBLEM = require("../../../assets/brand/india-emblem.png");
const MH_SEAL = require("../../../assets/brand/maharashtra-seal.png");
const RED_FORT_BANNER = require("../../../assets/brand/red-fort-banner.jpg");
const PM_PORTRAIT = require("../../../assets/brand/leader-pm-india.jpg");
const CM_PORTRAIT = require("../../../assets/brand/leader-cm-maharashtra.jpg");

interface WelcomeScreenProps {
  onOpenCitizenLogin: () => void;
  onOpenGuestChat: () => void;
  onOpenLiveTraces: () => void;
  onOpenGuestSubmit: (initialQuery?: string) => void;
  onOpenTrack: (initialQuery?: string) => void;
}

/**
 * Citizen-Only Mobile Welcome & Entry Screen:
 * - Clean sticky header w/ GoI + MH emblems, JanMitraLogo, 4-color circles & Language shutter
 * - Scrolling Updates Ticker Bar synced live from FastAPI (pull-to-refresh!)
 * - Compact Red Fort hero w/ solid #FFFFFF pill Track/Describe bar (zero blur!)
 * - 2-column Leadership Strip (PM of India & CM of Maharashtra w/ Tiranga portraits + error fallback)
 * - Entry Hub: Guest Submit (10/3/3 media), Chat Assistant (EN/HI/MR/Hinglish), Citizen Login, Track ID
 */
export function WelcomeScreen({
  onOpenCitizenLogin,
  onOpenGuestChat,
  onOpenLiveTraces,
  onOpenGuestSubmit,
  onOpenTrack,
}: WelcomeScreenProps) {
  const { colors, locale, isDevanagari, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isStackLeaders = width < 480;
  const isTablet = width >= 768;
  const copy = WELCOME_COPY[locale];

  const [announcements, setAnnouncements] = useState<PublicAnnouncementRecord[]>(
    FALLBACK_ANNOUNCEMENTS,
  );
  const [leaders, setLeaders] = useState<PublicLeadershipSlot[]>(INITIAL_LEADERSHIP_SLOTS);
  const [refreshing, setRefreshing] = useState(false);
  const [policyModalKey, setPolicyModalKey] = useState<PolicyKey | null>(null);
  const [query, setQuery] = useState("");
  const [brokenPortraits, setBrokenPortraits] = useState<Record<string, boolean>>({});

  const syncLiveContent = useCallback(async () => {
    const [ann, cfg] = await Promise.all([
      publicService.fetchAnnouncements(),
      publicService.fetchPortalConfig(),
    ]);
    setAnnouncements(ann);
    if (cfg?.leadership && cfg.leadership.length > 0) {
      setLeaders(cfg.leadership);
    }
  }, []);

  useEffect(() => {
    void syncLiveContent();
  }, [syncLiveContent]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await syncLiveContent();
      showToast("success", "Portal updates synced.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleHeroSearch = () => {
    const raw = query.trim();
    if (!raw) {
      onOpenTrack();
      return;
    }
    const cleanId = sanitizeGrievanceId(raw);
    if (cleanId.startsWith("GRV-")) {
      onOpenTrack(cleanId);
    } else {
      onOpenGuestSubmit(raw);
    }
  };

  const resolvePortrait = (slotKey: string) => {
    if (slotKey === "pm_india") return PM_PORTRAIT;
    if (slotKey === "cm_maharashtra") return CM_PORTRAIT;
    return null;
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgCream }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <AshokaChakraBackdrop size={360} opacity={0.055} />

      {/* Clean Sticky Header — crisp full horizontal logo + balanced emblems */}
      <View
        style={[
          styles.header,
          Elevations.xs,
          { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
        ]}
      >
        <View style={styles.headerTopRow}>
          <View style={styles.brandCluster}>
            <Image
              source={INDIA_EMBLEM}
              style={styles.emblem}
              resizeMode="contain"
              accessibilityLabel={copy.govtIndia}
            />
            <Image
              source={MH_SEAL}
              style={styles.emblem}
              resizeMode="contain"
              accessibilityLabel={copy.govtMh}
            />
            <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
            <JanMitraLogo variant="compact" size={width < 360 ? 28 : 34} />
          </View>

          <LanguageShutterButton />
        </View>

        <View
          style={[
            styles.themeStrip,
            { backgroundColor: colors.bgGingerCream, borderTopColor: colors.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.themeLabel,
              { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {locale === "hi" ? "थीम" : locale === "mr" ? "थीम" : "THEME"}
          </Text>
          <ThemeSwatchPicker />
        </View>
      </View>

      {/* Scrolling Updates Ticker Strip (APR-050) */}
      <UpdatesTickerBar items={toTickerItems(announcements, locale)} />

      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={[
          styles.scrollContent,
          {
            maxWidth: isTablet ? 900 : undefined,
            paddingHorizontal: isTablet ? 32 : 14,
          },
        ]}
      >
        {/* Compact Red Fort (Lal Qila) Hero Card */}
        <ImageBackground
          source={RED_FORT_BANNER}
          resizeMode="cover"
          imageStyle={styles.heroImage}
          style={[styles.heroCard, Elevations.sm, { borderColor: colors.borderSubtle }]}
        >
            <View
              style={[
                styles.heroWash,
                { backgroundColor: "rgba(252, 248, 243, 0.90)" },
              ]}
            >
            <Text
              style={[
                styles.heroEyebrow,
                { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              {copy.heroEyebrow}
            </Text>
            <Text
              style={[
                styles.heroTitle,
                {
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "manropeExtraBold"),
                  lineHeight: devanagariLineHeight(20, isDevanagari),
                },
              ]}
            >
              {copy.heroTitle}
            </Text>
            <Text
              style={[
                styles.heroSubtitle,
                {
                  color: colors.textSecondary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  lineHeight: devanagariLineHeight(13, isDevanagari),
                },
              ]}
            >
              {copy.heroSubtitle}
            </Text>

            {/* Solid Opaque #FFFFFF Pill Search / Track Bar (ZERO glass blur!) */}
            <View
              style={[
                styles.pillBar,
                Elevations.xs,
                { backgroundColor: colors.surface, borderColor: colors.primary },
              ]}
            >
              <Feather name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
                onSubmitEditing={handleHeroSearch}
                placeholder={copy.searchPlaceholder}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.pillInput,
                  {
                    color: colors.textPrimary,
                    fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  },
                ]}
              />
              <Pressable
                onPress={handleHeroSearch}
                accessibilityRole="button"
                accessibilityLabel={copy.searchCta}
                style={[styles.pillGo, { backgroundColor: colors.primary }]}
              >
                <Text
                  style={[
                    styles.pillGoText,
                    { fontFamily: resolveFont(fontsLoaded, "latoBold") },
                  ]}
                >
                  {copy.searchCta}
                </Text>
              </Pressable>
            </View>
          </View>
        </ImageBackground>

        {/* Compact 2-Column Leadership Strip (PM of India & CM of Maharashtra) */}
        <View style={styles.section}>
          <View style={styles.sectionLabelRow}>
            <Feather name="award" size={14} color={colors.primary} />
            <Text
              style={[
                styles.sectionEyebrow,
                { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              {copy.leadershipEyebrow}
            </Text>
          </View>

          <View style={[styles.leaderGrid, isStackLeaders && styles.leaderGridStacked]}>
            {leaders.slice(0, 2).map((leader) => {
              const source = resolvePortrait(leader.slot_key);
              const showImage = Boolean(source) && leader.authorised_for_prod && !brokenPortraits[leader.slot_key];
              return (
                <View
                  key={leader.slot_key}
                  style={[
                    styles.leaderCard,
                    isStackLeaders && styles.leaderCardFull,
                    Elevations.xs,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  {showImage && source ? (
                    <Image
                      source={source}
                      style={[styles.portrait, { borderColor: colors.borderStrong }]}
                      resizeMode="cover"
                      onError={() =>
                        setBrokenPortraits((prev) => ({ ...prev, [leader.slot_key]: true }))
                      }
                      accessibilityLabel={`${leader.leader_name}, ${leader.office_en}`}
                    />
                  ) : (
                    <View
                      style={[
                        styles.portraitFallback,
                        { backgroundColor: colors.bgGingerCream, borderColor: colors.borderStrong },
                      ]}
                    >
                      <Feather name="user" size={24} color={colors.textMuted} />
                    </View>
                  )}

                  <View style={styles.leaderText}>
                    <Text
                      style={[
                        styles.leaderOrg,
                        { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                      ]}
                      numberOfLines={2}
                    >
                      {leader.organization_en}
                    </Text>
                    <Text
                      style={[
                        styles.leaderName,
                        { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
                      ]}
                      numberOfLines={2}
                    >
                      {leader.leader_name}
                    </Text>
                    <Text
                      style={[
                        styles.leaderOffice,
                        { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
                      ]}
                      numberOfLines={2}
                    >
                      {leader.office_en}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Entry Options Hub */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionEyebrow,
              { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {copy.entryEyebrow}
          </Text>
          <Text
            style={[
              styles.entryHeading,
              {
                color: colors.textPrimary,
                fontFamily: resolveFont(fontsLoaded, "manropeExtraBold"),
                lineHeight: devanagariLineHeight(20, isDevanagari),
              },
            ]}
          >
            {copy.entryHeading}
          </Text>

          {/* 1. Guest Submit Card (APR-047 — highlighted w/ zero login blockage badge!) */}
          <View
            style={[
              styles.entryCard,
              Elevations.sm,
              { backgroundColor: colors.surface, borderColor: colors.primary },
            ]}
          >
            <View
              style={[
                styles.guestBadge,
                { backgroundColor: colors.statusSuccessBg, borderColor: colors.statusSuccessBorder },
              ]}
            >
              <Feather name="upload-cloud" size={13} color={colors.statusSuccess} />
              <Text
                style={[
                  styles.guestBadgeText,
                  {
                    color: colors.statusSuccess,
                    fontFamily: resolveFont(fontsLoaded, "latoBold"),
                    lineHeight: devanagariLineHeight(11, isDevanagari),
                  },
                ]}
              >
                {copy.guestBadge}
              </Text>
            </View>
            <Text
              style={[
                styles.cardTitle,
                {
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "manropeBold"),
                  lineHeight: devanagariLineHeight(17, isDevanagari),
                },
              ]}
            >
              {copy.guestTitle}
            </Text>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: colors.textSecondary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  lineHeight: devanagariLineHeight(13, isDevanagari),
                },
              ]}
            >
              {copy.guestDesc}
            </Text>
            <ActionButton showArrow onPress={() => onOpenGuestSubmit()}>
              {copy.guestCta}
            </ActionButton>
          </View>

          {/* 2. Multilingual Chat Assistant Card (Guest EN / HI / MR / Hinglish!) */}
          <View
            style={[
              styles.entryCard,
              Elevations.xs,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                {
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "manropeBold"),
                  lineHeight: devanagariLineHeight(17, isDevanagari),
                },
              ]}
            >
              {copy.chatTitle}
            </Text>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: colors.textSecondary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  lineHeight: devanagariLineHeight(13, isDevanagari),
                },
              ]}
            >
              {copy.chatDesc}
            </Text>
            <ActionButton variant="secondary" showArrow onPress={onOpenGuestChat}>
              {copy.chatCta}
            </ActionButton>
          </View>

          {/* 3. Citizen Login / Register Card */}
          <View
            style={[
              styles.entryCard,
              Elevations.xs,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                {
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "manropeBold"),
                  lineHeight: devanagariLineHeight(17, isDevanagari),
                },
              ]}
            >
              {copy.citizenTitle}
            </Text>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: colors.textSecondary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  lineHeight: devanagariLineHeight(13, isDevanagari),
                },
              ]}
            >
              {copy.citizenDesc}
            </Text>
            <ActionButton variant="secondary" showArrow onPress={onOpenCitizenLogin}>
              {copy.citizenCta}
            </ActionButton>
          </View>

          {/* 3. Track by Grievance ID Card */}
          <View
            style={[
              styles.entryCard,
              Elevations.xs,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                {
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "manropeBold"),
                  lineHeight: devanagariLineHeight(17, isDevanagari),
                },
              ]}
            >
              {copy.trackTitle}
            </Text>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: colors.textSecondary,
                  fontFamily: resolveFont(fontsLoaded, "latoRegular"),
                  lineHeight: devanagariLineHeight(13, isDevanagari),
                },
              ]}
            >
              {copy.trackDesc}
            </Text>
            <ActionButton variant="outline" showArrow onPress={() => onOpenTrack()}>
              {copy.trackCta}
            </ActionButton>
          </View>

          {/* Public Redacted AI Transparency Traces Link (Zero Login / Zero PII) */}
          <View style={[styles.tracesBar, { borderColor: colors.borderSubtle }]}>
            <Text
              style={[
                styles.tracesText,
                { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
              ]}
            >
              {copy.liveTracesLabel}
            </Text>
            <Pressable onPress={onOpenLiveTraces} hitSlop={8}>
              <Text
                style={[
                  styles.tracesLink,
                  { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {copy.liveTracesLink}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Compact Footer Links & Notice */}
        <View style={[styles.footer, { borderTopColor: colors.borderSubtle }]}>
          <View style={styles.footerLinks}>
            {copy.footerLinks.map((item) => (
              <Pressable
                key={item.key}
                hitSlop={8}
                onPress={() => setPolicyModalKey(item.key as PolicyKey)}
              >
                <Text
                  style={[
                    styles.footerLinkText,
                    { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text
            style={[
              styles.footerNote,
              { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
            ]}
          >
            {copy.prototypeNote}
          </Text>
        </View>
      </ScrollView>

      <PolicyViewerModal
        visible={policyModalKey !== null}
        initialPolicy={policyModalKey ?? "privacy"}
        onClose={() => setPolicyModalKey(null)}
      />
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
  header: {
    borderBottomWidth: 1,
    paddingTop: 10,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  brandCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  emblem: {
    width: 30,
    height: 34,
  },
  divider: {
    width: 1,
    height: 26,
    marginHorizontal: 2,
  },
  themeStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  themeLabel: {
    fontSize: 10,
    letterSpacing: 1.0,
  },
  scrollContent: {
    width: "100%",
    alignSelf: "center",
    paddingVertical: 14,
    gap: 16,
    paddingBottom: 32,
  },
  heroCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  heroImage: {
    borderRadius: Radii.xl,
  },
  heroWash: {
    backgroundColor: "rgba(252, 248, 243, 0.86)",
    padding: 16,
    gap: 8,
  },
  heroEyebrow: {
    fontSize: 11,
    letterSpacing: 1.0,
  },
  heroTitle: {
    fontSize: 20,
  },
  heroSubtitle: {
    fontSize: 13,
  },
  pillBar: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radii.pill,
    borderWidth: 2,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    gap: 8,
  },
  pillInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  pillGo: {
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  pillGoText: {
    color: "#FFFFFF",
    fontSize: 12,
  },
  section: {
    gap: 10,
  },
  sectionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionEyebrow: {
    fontSize: 11,
    letterSpacing: 1.0,
  },
  leaderGrid: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
  },
  leaderGridStacked: {
    flexDirection: "column",
  },
  leaderCard: {
    flex: 1,
    minWidth: 148,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  leaderCardFull: {
    flex: 0,
    width: "100%",
  },
  portrait: {
    width: 54,
    height: 62,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  portraitFallback: {
    width: 54,
    height: 62,
    borderRadius: Radii.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  leaderText: {
    flex: 1,
    gap: 2,
  },
  leaderOrg: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  leaderName: {
    fontSize: 13,
  },
  leaderOffice: {
    fontSize: 11,
    lineHeight: 15,
  },
  entryHeading: {
    fontSize: 19,
  },
  entryCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  guestBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  guestBadgeText: {
    fontSize: 11,
  },
  cardTitle: {
    fontSize: 17,
  },
  cardDesc: {
    fontSize: 13,
  },
  tracesBar: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tracesText: {
    fontSize: 13,
  },
  tracesLink: {
    fontSize: 13,
    textDecorationLine: "underline",
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 8,
    alignItems: "center",
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 14,
    rowGap: 8,
    paddingHorizontal: 8,
  },
  footerLinkText: {
    fontSize: 12.5,
  },
  footerNote: {
    fontSize: 11,
    textAlign: "center",
  },
});
