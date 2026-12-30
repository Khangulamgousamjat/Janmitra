"use client";

import Link from "next/link";
import { ArrowRight, Bot, Mic } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * IGOD-inspired full-width Red Fort (Lal Qila) hero banner (APR-048):
 * - Clean majestic sandstone monument backdrop (NO blur, NO heavy box covering the fort!)
 * - Centered clickable solid #FFFFFF pill bar right in place of the old search bar:
 *   tapping anywhere opens the full Talking AI Chatbot & Live Voice Call at /chat.
 */
export function MonumentHeroBanner() {
  const { locale } = useAppUi();

  const copy =
    locale === "mr"
      ? {
          eyebrow: "बोलणारा AI सहाय्यक · इंग्रजी, हिंदी, मराठी व Hinglish",
          heading: "एकदा सांगा. आम्ही योग्य विभागापर्यंत पोहोचवतो.",
          barText: "जनमित्र AI शी बोला — तुमची तक्रार सांगा किंवा स्थिती तपासा…",
          barAction: "AI चॅट उघडा",
          liveHint: "थेट व्हॉइस कॉलद्वारे एक-एक प्रश्नाचे उत्तर देऊन तक्रार नोंदवा",
        }
      : locale === "hi"
        ? {
            eyebrow: "बोलने वाला AI सहायक · अंग्रेज़ी, हिंदी, मराठी व Hinglish",
            heading: "एक बार बताइए। हम सही विभाग तक पहुँचाते हैं।",
            barText: "जनमित्र AI से बात करें — अपनी शिकायत बताएँ या स्थिति जानें…",
            barAction: "AI चैट खोलें",
            liveHint: "लाइव वॉइस कॉल पर बोलकर एक-एक सवाल का जवाब दें और शिकायत दर्ज करें",
          }
        : {
            eyebrow: "Talking AI Assistant · EN, हिंदी, मराठी & Hinglish",
            heading: "Say it once. We take it to the right office.",
            barText: "Talk to JanMitra AI — speak or type your grievance…",
            barAction: "Open AI Chat",
            liveHint: "Click to start a live talking AI call or chat in EN, हिंदी, मराठी & Hinglish",
          };

  return (
    <section
      aria-label="JanMitra Hero Banner"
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
            "linear-gradient(180deg, rgba(252,248,243,0.82) 0%, rgba(252,248,243,0.60) 48%, rgba(252,248,243,0.88) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <p
          lang={locale}
          className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-primary)",
          }}
        >
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </p>

        <h1
          lang={locale}
          className="font-display mx-auto mt-3 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          style={{ color: "var(--jm-text-primary)" }}
        >
          {copy.heading}
        </h1>

        {/* Single clean clickable pill bar -> opens full Talking AI Chatbot (/chat) */}
        <Link
          href="/chat"
          aria-label={`${copy.barText} — ${copy.barAction}`}
          className="group mx-auto mt-8 flex max-w-2xl items-center gap-3 rounded-full border-2 p-2 pl-2.5 text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-150 group-hover:scale-105"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
          </span>

          <span
            lang={locale}
            className="min-w-0 flex-1 truncate px-1 text-sm font-semibold sm:text-base"
            style={{ color: "var(--jm-text-secondary)" }}
          >
            {copy.barText}
          </span>

          <span
            lang={locale}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-sm font-bold text-white transition-opacity group-hover:opacity-95"
            style={{ backgroundColor: "#0f7a53" }}
          >
            <span className="hidden sm:inline">{copy.barAction}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>

        <p
          lang={locale}
          className="mt-3 text-xs font-semibold"
          style={{ color: "var(--jm-text-secondary)" }}
        >
          {copy.liveHint}
        </p>
      </div>
    </section>
  );
}
