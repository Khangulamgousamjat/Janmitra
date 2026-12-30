"use client";

import Link from "next/link";
import { ArrowUpRight, FilePlus2, Search, UserCheck } from "lucide-react";
import { CitizenChatPortal } from "@/components/intake/CitizenChatPortal";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * IGOD-inspired full-width Red Fort (Lal Qila) hero banner (APR-048):
 * - Warm sandstone monument backdrop with subtle cream readability gradient wash (NO blur!)
 * - Front-and-center LIVE Talking JanMitra AI Chatbot right in place of the old search/track bar
 *   (supports hands-free voice interview, EN/HI/MR/Hinglish speech, grievance filing & GRV-ID tracking!)
 */
export function MonumentHeroBanner() {
  const { locale } = useAppUi();

  const copy =
    locale === "mr"
      ? {
          badge: "थेट बोलणारा AI सहाय्यक · इंग्रजी, हिंदी, मराठी व Hinglish",
          heading: "एकदा सांगा. आम्ही योग्य विभागापर्यंत पोहोचवतो.",
          fullChat: "पूर्ण स्क्रीन चॅट + मदत मार्गदर्शक",
          guestForm: "अतिथी पूर्ण फॉर्म (10 फोटो / 3 व्हिडिओ / 3 PDF)",
          trackId: "तक्रार आयडीने ट्रॅक करा",
          citizenLogin: "नागरिक लॉगिन",
        }
      : locale === "hi"
        ? {
            badge: "लाइव बोलने वाला AI सहायक · अंग्रेज़ी, हिंदी, मराठी व Hinglish",
            heading: "एक बार बताइए। हम सही विभाग तक पहुँचाते हैं।",
            fullChat: "फुल स्क्रीन चैट + मदद गाइड",
            guestForm: "अतिथि पूरा फ़ॉर्म (10 फ़ोटो / 3 वीडियो / 3 PDF)",
            trackId: "शिकायत आईडी से ट्रैक करें",
            citizenLogin: "नागरिक लॉगिन",
          }
        : {
            badge: "Live Talking AI Assistant · EN, हिंदी, मराठी & Hinglish",
            heading: "Say it once. We take it to the right office.",
            fullChat: "Full Screen Chat + Help Guide",
            guestForm: "Guest Full Form (10/3/3 Media)",
            trackId: "Track by Grievance ID",
            citizenLogin: "Citizen Login",
          };

  return (
    <section
      aria-label="JanMitra Hero Banner with Live AI Chatbot"
      className="relative w-full overflow-hidden border-b"
      style={{ borderColor: "var(--jm-border-subtle)" }}
    >
      {/* Full-width Red Fort (Lal Qila) background image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/brand/red-fort-banner.jpg"
        alt="Red Fort (Lal Qila), New Delhi with Indian Tricolour"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Warm cream readability gradient wash (solid linear gradient, ZERO blur!) */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(252,248,243,0.88) 0%, rgba(252,248,243,0.72) 45%, rgba(252,248,243,0.92) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="text-center">
          <p
            lang={locale}
            className="inline-flex items-center rounded-full border px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-primary)",
              color: "var(--jm-primary)",
            }}
          >
            {copy.badge}
          </p>
          <h1
            lang={locale}
            className="font-display mx-auto mt-3 max-w-3xl text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl"
            style={{ color: "var(--jm-text-primary)" }}
          >
            {copy.heading}
          </h1>
        </div>

        {/* Main Live Talking AI Chatbot — directly front & center in the hero */}
        <div className="mt-6">
          <CitizenChatPortal embedded />
        </div>

        {/* Compact quick-access links below the hero chatbot */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/chat"
            lang={locale}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white transition-opacity hover:opacity-95"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <span>{copy.fullChat}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/submit/guest"
            lang={locale}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-white px-4 text-xs font-bold transition-colors hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-primary)" }}
          >
            <FilePlus2 className="h-3.5 w-3.5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <span>{copy.guestForm}</span>
          </Link>
          <Link
            href="/track"
            lang={locale}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-white px-4 text-xs font-bold transition-colors hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-primary)" }}
          >
            <Search className="h-3.5 w-3.5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <span>{copy.trackId}</span>
          </Link>
          <Link
            href="/login"
            lang={locale}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-white px-4 text-xs font-bold transition-colors hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-primary)" }}
          >
            <UserCheck className="h-3.5 w-3.5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <span>{copy.citizenLogin}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
