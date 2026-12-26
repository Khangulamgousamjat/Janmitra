"use client";

import Link from "next/link";
import { Compass, FilePlus2, Home, Search, ShieldCheck } from "lucide-react";
import { AshokaChakraBackdrop } from "@/components/brand/AshokaChakraBackdrop";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { FooterBar } from "@/components/layout/FooterBar";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAppUi } from "@/components/providers/AppUiProvider";

const NOT_FOUND_COPY = {
  en: {
    badge: "Error 404 · Page Not Found",
    title: "We could not locate this page on JanMitra",
    desc: "The link may be outdated, moved, or mistyped. Your submitted grievances and drafts are completely safe — choose a verified destination below.",
    home: "Go to Home Page",
    guest: "Submit Grievance (No Login)",
    track: "Track by Grievance ID",
    privacy: "Privacy & Security Policies",
    help: "Help & FAQ",
  },
  hi: {
    badge: "त्रुटि 404 · पृष्ठ नहीं मिला",
    title: "जनमित्र पर यह पृष्ठ उपलब्ध नहीं है",
    desc: "संभव है कि यह लिंक पुराना हो, हटाया गया हो या गलत टाइप हुआ हो। आपकी शिकायतें और ड्राफ्ट पूरी तरह सुरक्षित हैं — नीचे से सही विकल्प चुनें।",
    home: "मुख्य पृष्ठ पर जाएँ",
    guest: "बिना लॉगिन शिकायत दर्ज करें",
    track: "Grievance ID से ट्रैक करें",
    privacy: "गोपनीयता व सुरक्षा नीतियाँ",
    help: "सहायता व प्रश्नोत्तर",
  },
  mr: {
    badge: "त्रुटी 404 · पृष्ठ सापडले नाही",
    title: "जनमित्रवर हे पृष्ठ उपलब्ध नाही",
    desc: "कदाचित ही लिंक जुनी असेल, हलवली असेल किंवा चुकीची टाइप झाली असेल. तुमच्या तक्रारी व मसुदे पूर्णपणे सुरक्षित आहेत — खालीलपैकी योग्य पर्याय निवडा.",
    home: "मुख्य पृष्ठावर जा",
    guest: "लॉगिनशिवाय तक्रार नोंदवा",
    track: "Grievance ID ने तपासा",
    privacy: "गोपनीयता व सुरक्षा धोरणे",
    help: "मदत व प्रश्नोत्तरे",
  },
} as const;

/**
 * Custom Solid No-Glass 404 Page (4-Theme Aware + Ashoka Chakra Backdrop + EN/HI/MR).
 */
export default function NotFoundPage() {
  const { locale } = useAppUi();
  const c = NOT_FOUND_COPY[locale];

  return (
    <div
      className="relative flex min-h-screen flex-col"
      style={{ backgroundColor: "var(--jm-bg-cream)", color: "var(--jm-text-primary)" }}
    >
      <AshokaChakraBackdrop />
      <SiteHeader />

      <main
        id="main-content"
        className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6"
      >
        <section
          className="w-full rounded-3xl border-2 p-6 text-center shadow-sm sm:p-10"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <div className="mb-5 flex justify-center">
            <JanMitraLogo variant="crest" />
          </div>

          <div
            className="mx-auto inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider"
            style={{
              backgroundColor: "var(--jm-bg-ginger-cream)",
              borderColor: "var(--jm-border-strong)",
              color: "var(--jm-primary)",
            }}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span lang={locale}>{c.badge}</span>
          </div>

          <p
            aria-hidden="true"
            className="font-display mt-4 text-7xl font-extrabold leading-none tracking-tight tabular-nums sm:text-8xl"
            style={{ color: "var(--jm-primary)" }}
          >
            404
          </p>

          <h1
            lang={locale}
            className="font-display mt-3 text-2xl font-extrabold leading-snug sm:text-3xl"
            style={{ color: "var(--jm-text-primary)" }}
          >
            {c.title}
          </h1>

          <p
            lang={locale}
            className="mx-auto mt-3 max-w-xl text-sm leading-relaxed sm:text-base"
            style={{ color: "var(--jm-text-muted)" }}
          >
            {c.desc}
          </p>

          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--jm-primary)",
                color: "var(--jm-text-inverse)",
              }}
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span lang={locale}>{c.home}</span>
            </Link>

            <Link
              href="/submit/guest"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition-colors"
              style={{
                backgroundColor: "var(--jm-bg-ginger-cream)",
                borderColor: "var(--jm-primary)",
                color: "var(--jm-primary)",
              }}
            >
              <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span lang={locale}>{c.guest}</span>
            </Link>

            <Link
              href="/track"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-strong)",
                color: "var(--jm-text-primary)",
              }}
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span lang={locale}>{c.track}</span>
            </Link>
          </div>

          <div
            className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t pt-5 text-xs font-bold"
            style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-primary)" }}
          >
            <Link
              href="/privacy"
              className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span lang={locale}>{c.privacy}</span>
            </Link>
            <Link href="/help" className="underline-offset-4 hover:underline">
              <span lang={locale}>{c.help}</span>
            </Link>
          </div>
        </section>
      </main>

      <FooterBar />
    </div>
  );
}
