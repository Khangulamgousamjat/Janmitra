"use client";

import { useCallback, useEffect, useState } from "react";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import {
  UpdatesTickerBar,
  type TickerAnnouncement,
} from "@/components/brand/UpdatesTickerBar";
import { InFocusPortalGrid } from "@/components/home/InFocusPortalGrid";
import { LeadershipBanner } from "@/components/home/LeadershipBanner";
import { MonumentHeroBanner } from "@/components/home/MonumentHeroBanner";
import { PortalEntryHub } from "@/components/home/PortalEntryHub";
import { ResolvedIssuesShowcase } from "@/components/home/ResolvedIssuesShowcase";
import { FooterBar } from "@/components/layout/FooterBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { OfflineBanner } from "@/components/state/DefensiveStates";
import {
  fetchPublicAnnouncements,
  fetchPublicDepartments,
  fetchPublicPortalConfig,
  peekCachedPublicAnnouncements,
  peekCachedPublicDepartments,
  peekCachedPublicPortalConfig,
  type PublicDepartment,
  type PublicLeadershipItem,
} from "@/lib/publicApi";

const OFFLINE_FALLBACK_TICKER: TickerAnnouncement[] = [
  {
    id: "preview-fallback-1",
    messageEn:
      "JanMitra AI Demo Preview: Guests can submit grievances with up to 10 photos, 3 MP4 videos, and 3 PDFs — zero login blockage.",
    messageHi:
      "जनमित्र एआई डेमो पूर्वावलोकन: बिना लॉगिन के 10 फ़ोटो, 3 MP4 वीडियो और 3 PDF साक्ष्य संलग्न करें।",
    messageMr:
      "जनमित्र एआय डेमो पूर्वावलोकन: लॉगिन न करताही 10 फोटो, 3 MP4 व्हिडिओ आणि 3 PDF पुरावे जोडा.",
    linkUrl: "/help#evidence-limits",
  },
  {
    id: "preview-fallback-2",
    messageEn:
      "Track submitted complaints anytime by Grievance ID — no OTP or mobile-number lookup required.",
    messageHi:
      "अपनी यूनिक शिकायत आईडी से कभी भी स्थिति देखें — बिना OTP या मोबाइल नंबर के।",
    messageMr: "तुमच्या युनिक तक्रार आयडीद्वारे कधीही स्थिती तपासा — OTP शिवाय.",
    linkUrl: "/help#tracking",
  },
];

/**
 * CIT-01 Public Main Page (APR-047, APR-048, APR-049, APR-050, APR-051, APR-052):
 * 1. Faint 24-spoke Ashoka Chakra cream backdrop (motif only)
 * 2. Solid sticky header (GoI Emblem + MH Seal + JanMitraLogo + 4 color circles + Language Shutter)
 * 3. MahaDBT-style scrolling Updates Ticker (editable ONLY by state_admin & developer_main_admin)
 * 4. Full-width Red Fort (Lal Qila) hero with solid pill search/intake bar
 * 5. Official Leadership Strip (Hon'ble PM of India & Hon'ble CM of Maharashtra)
 * 6. Portal Entry Options Hub (Citizen / Guest 10-3-3 zero blockage / Track ID + Staff strip)
 * 7. IGOD 2-col section (How It Works + live 20 Departments from FastAPI + IN FOCUS sidebar)
 * 8. Solid theme-coloured footer with live /accessibility, /privacy, /rti, /terms, /help links
 */
const INITIAL_PORTAL_LEADERS: PublicLeadershipItem[] = [
  {
    slot_key: "pm_india",
    office_en: "Hon'ble Prime Minister of India",
    leader_name: "Shri Narendra Modi",
    organization_en: "Government of India",
    portrait_asset_path: "/assets/brand/leader-pm-india.jpg",
    display_order: 1,
    authorised_for_prod: true,
  },
  {
    slot_key: "cm_maharashtra",
    office_en: "Hon'ble Chief Minister of Maharashtra",
    leader_name: "Shri Devendra Fadnavis",
    organization_en: "Government of Maharashtra",
    portrait_asset_path: "/assets/brand/leader-cm-maharashtra.jpg",
    display_order: 2,
    authorised_for_prod: true,
  },
];

export default function PublicMainPage() {
  const [announcements, setAnnouncements] = useState<TickerAnnouncement[]>(
    () => peekCachedPublicAnnouncements() ?? OFFLINE_FALLBACK_TICKER,
  );
  const [leadership, setLeadership] = useState<PublicLeadershipItem[]>(
    () => peekCachedPublicPortalConfig()?.leadership ?? INITIAL_PORTAL_LEADERS,
  );
  const [departments, setDepartments] = useState<PublicDepartment[]>(
    () => peekCachedPublicDepartments() ?? [],
  );
  const [deptLoading, setDeptLoading] = useState<boolean>(
    () => peekCachedPublicDepartments() === null,
  );
  const [deptError, setDeptError] = useState<string | null>(null);

  const loadDepartments = useCallback(async (signal?: AbortSignal) => {
    if (peekCachedPublicDepartments() === null) {
      setDeptLoading(true);
    }
    setDeptError(null);
    try {
      const items = await fetchPublicDepartments(signal);
      if (!signal?.aborted) {
        setDepartments(items);
      }
    } catch (err) {
      if (signal?.aborted) return;
      const message =
        err instanceof Error
          ? err.message
          : "Could not load supported departments from the backend API.";
      setDeptError(message);
      setDepartments((prev) => (prev.length > 0 ? prev : []));
    } finally {
      if (!signal?.aborted) {
        setDeptLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    // Defer background API calls so hero, Login, Chat & Track buttons stay 100% clickable immediately.
    const kick = window.setTimeout(() => {
      if (cancelled) return;
      void loadDepartments(controller.signal);

      fetchPublicAnnouncements(controller.signal)
        .then((items) => {
          if (!cancelled && items.length > 0) {
            setAnnouncements(items);
          }
        })
        .catch(() => {
          // Keep multilingual demo fallback ticker visible if backend is waking up.
        });

      fetchPublicPortalConfig(controller.signal)
        .then((config) => {
          if (!cancelled && config?.leadership?.length) {
            setLeadership(config.leadership);
          }
        })
        .catch(() => {
          // LeadershipBanner displays authorised placeholder slots cleanly.
        });
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(kick);
      controller.abort();
    };
  }, [loadDepartments]);

  return (
    <div id="top" className="relative flex min-h-dvh flex-col">
      <AshokaChakraBackdrop />
      <SiteHeader />
      <UpdatesTickerBar items={announcements} />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-3 empty:hidden sm:px-6">
        <OfflineBanner onRetry={() => void loadDepartments()} />
      </div>

      <main id="main-content" className="relative z-10 flex-1">
        <MonumentHeroBanner />
        <LeadershipBanner items={leadership} />
        <ResolvedIssuesShowcase />
        <PortalEntryHub />
        <InFocusPortalGrid
          departments={departments}
          loading={deptLoading}
          error={deptError}
          onRetry={() => void loadDepartments()}
        />
      </main>

      <FooterBar />
    </div>
  );
}
