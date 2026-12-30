"use client";

import Link from "next/link";
import { ArrowUpRight, ImagePlus, MessageSquare, Search, ShieldCheck, UserCheck } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";

const ENTRY_COPY = {
  en: {
    eyebrow: "Choose how to continue",
    heading: "Sign in, or file your complaint without logging in.",
    citizenTitle: "Citizen Login / Register",
    citizenBody:
      "Email/mobile + password or Google sign-in. Save drafts, track all complaints, edit or withdraw within 30 minutes, and download combined PDF reports.",
    citizenBtn: "Login / Register",
    guestBadge: "No login required",
    guestTitle: "Submit Without Login (Guest)",
    guestLead: "Submit immediately with mobile & email — no account or OTP. Upload ",
    guestStrong: "full media evidence with zero blockage",
    guestLimits: ": up to 10 photos (JPG/PNG), 3 videos (MP4), and 3 PDFs.",
    guestScan: "Files are security & malware scanned server-side.",
    guestBtn: "Submit as Guest",
    trackTitle: "Track by Grievance ID",
    trackBody:
      "Check public-safe progress and promised SLA date anytime using your unique Grievance ID. No login, no OTP, and no mobile-number lookup.",
    trackBtn: "Track Status",
    staffPrefix: "Government Officials:",
    staffBody:
      " One secure login for District / Municipal Admin, State Admin & Developer Main Admin (no public signup · mandatory Email OTP MFA).",
    staffBtn: "Staff / Admin Login",
    chatBannerTitle: "Talking AI Voice Assistant · EN, हिंदी, मराठी & Hinglish",
    chatBannerDesc:
      "Speak or type — JanMitra talks back aloud, asks simple follow-up questions, prepares your grievance, or tracks status live.",
    chatBannerCta: "Talk to AI Chat",
  },
  hi: {
    eyebrow: "आगे बढ़ने का तरीका चुनें",
    heading: "साइन इन करें, या बिना लॉगिन के शिकायत दर्ज करें।",
    citizenTitle: "नागरिक लॉगिन / पंजीकरण",
    citizenBody:
      "ईमेल/मोबाइल + पासवर्ड या Google साइन-इन। ड्राफ्ट सहेजें, सभी शिकायतें देखें, 30 मिनट के भीतर संपादित/वापस लें और PDF रिपोर्ट डाउनलोड करें।",
    citizenBtn: "लॉगिन / पंजीकरण",
    guestBadge: "लॉगिन आवश्यक नहीं",
    guestTitle: "बिना लॉगिन शिकायत दर्ज करें (अतिथि)",
    guestLead: "मोबाइल और ईमेल से तुरंत शिकायत भेजें — कोई खाता या OTP नहीं। ",
    guestStrong: "बिना किसी रुकावट के पूरा मीडिया साक्ष्य",
    guestLimits: " अपलोड करें: 10 फ़ोटो (JPG/PNG), 3 वीडियो (MP4), और 3 PDF।",
    guestScan: "फ़ाइलें सर्वर पर सुरक्षा और मैलवेयर जाँच से गुज़रती हैं।",
    guestBtn: "अतिथि के रूप में दर्ज करें",
    trackTitle: "शिकायत आईडी से ट्रैक करें",
    trackBody:
      "अपनी यूनिक शिकायत आईडी से किसी भी समय प्रगति और SLA तिथि देखें। कोई लॉगिन, OTP या मोबाइल नंबर खोज नहीं।",
    trackBtn: "स्थिति देखें",
    staffPrefix: "सरकारी अधिकारी:",
    staffBody:
      " जिला/नगर प्रशासन, राज्य एडमिन और डेवलपर मेन एडमिन के लिए एक सुरक्षित लॉगिन (सार्वजनिक साइनअप नहीं · अनिवार्य ईमेल OTP MFA)।",
    staffBtn: "स्टाफ / एडमिन लॉगिन",
    chatBannerTitle: "बोलने वाला AI सहायक · अंग्रेज़ी, हिंदी, मराठी व Hinglish",
    chatBannerDesc:
      "बोलकर या लिखकर बात करें — जनमित्र आवाज़ में जवाब देगा, सवाल पूछेगा और शिकायत तैयार या ट्रैक करेगा।",
    chatBannerCta: "AI चैट से बात करें",
  },
  mr: {
    eyebrow: "पुढे जाण्याचा मार्ग निवडा",
    heading: "साइन इन करा, किंवा लॉगिन न करता तक्रार नोंदवा.",
    citizenTitle: "नागरिक लॉगिन / नोंदणी",
    citizenBody:
      "ईमेल/मोबाइल + पासवर्ड किंवा Google साइन-इन. मसुदे जतन करा, सर्व तक्रारी पहा, 30 मिनिटांत दुरुस्त/मागे घ्या आणि PDF अहवाल डाउनलोड करा.",
    citizenBtn: "लॉगिन / नोंदणी",
    guestBadge: "लॉगिन आवश्यक नाही",
    guestTitle: "लॉगिन न करता तक्रार नोंदवा (अतिथी)",
    guestLead: "मोबाइल आणि ईमेलने लगेच तक्रार पाठवा — खाते किंवा OTP नाही. ",
    guestStrong: "कोणत्याही अडथळ्याशिवाय पूर्ण मीडिया पुरावे",
    guestLimits: " जोडा: 10 फोटो (JPG/PNG), 3 व्हिडिओ (MP4), आणि 3 PDF.",
    guestScan: "सर्व फाइल्सची सर्व्हरवर सुरक्षा व मालवेअर तपासणी होते.",
    guestBtn: "अतिथी म्हणून नोंदवा",
    trackTitle: "तक्रार आयडीद्वारे ट्रॅक करा",
    trackBody:
      "तुमच्या युनिक तक्रार आयडीद्वारे कधीही प्रगती व SLA तारीख तपासा. लॉगिन, OTP किंवा मोबाइल नंबर शोध नाही.",
    trackBtn: "स्थिती तपासा",
    staffPrefix: "शासकीय अधिकारी:",
    staffBody:
      " जिल्हा/महापालिका प्रशासन, राज्य अॅडमिन आणि डेव्हलपर मेन अॅडमिनसाठी एकच सुरक्षित लॉगिन (सार्वजनिक नोंदणी नाही · अनिवार्य ईमेल OTP MFA).",
    staffBtn: "स्टाफ / अॅडमिन लॉगिन",
    chatBannerTitle: "बोलणारा AI सहाय्यक · इंग्रजी, हिंदी, मराठी व Hinglish",
    chatBannerDesc:
      "बोलून किंवा लिहून संवाद साधा — जनमित्र आवाजात उत्तर देईल, प्रश्न विचारेल आणि तक्रार तयार किंवा ट्रॅक करेल.",
    chatBannerCta: "AI चॅटशी बोला",
  },
} as const;

/**
 * Portal Entry Options Hub (APR-047, APR-048):
 * 1. Citizen Login / Register (Door 1 -> /login)
 * 2. Submit Without Login (Guest — FULL 10/3/3 media evidence upload, ZERO login blockage!)
 * 3. Track by Grievance ID (public-safe, no OTP, no mobile-number lookup)
 * + Quiet Staff / Admin Login strip (Door 2 -> /staff/login)
 */
export function PortalEntryHub() {
  const { locale } = useAppUi();
  const c = ENTRY_COPY[locale];

  return (
    <section id="choose-access" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p
        lang={locale}
        className="text-xs font-bold uppercase tracking-widest"
        style={{ color: "var(--jm-primary)" }}
      >
        {c.eyebrow}
      </p>
      <h2 lang={locale} className="font-display mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {c.heading}
      </h2>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {/* Card 1: Citizen Login / Register */}
        <div
          className="flex flex-col justify-between rounded-2xl border p-6"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <div>
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
            >
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 lang={locale} className="font-display mt-4 text-xl font-bold tracking-tight">
              {c.citizenTitle}
            </h3>
            <p lang={locale} className="mt-2 text-sm leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
              {c.citizenBody}
            </p>
          </div>
          <Link
            href="/login"
            lang={locale}
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors hover:bg-[#f4e9dc]"
            style={{
              backgroundColor: "var(--jm-surface)",
              borderColor: "var(--jm-border-strong)",
              color: "var(--jm-text-primary)",
            }}
          >
            <span>{c.citizenBtn}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Card 2: Guest — Full Media Evidence Allowed (APR-047) */}
        <div
          className="flex flex-col justify-between rounded-2xl border-2 p-6"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                lang={locale}
                className="rounded-full px-3 py-1 text-[11px] font-bold"
                style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
              >
                {c.guestBadge}
              </span>
            </div>
            <h3 lang={locale} className="font-display mt-4 text-xl font-bold tracking-tight">
              {c.guestTitle}
            </h3>
            <p lang={locale} className="mt-2 text-sm leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
              {c.guestLead}
              <strong style={{ color: "var(--jm-text-primary)" }}>{c.guestStrong}</strong>
              {c.guestLimits}
            </p>
            <p
              lang={locale}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: "var(--jm-status-ok)" }}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{c.guestScan}</span>
            </p>
          </div>
          <Link
            href="/submit/guest"
            lang={locale}
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <span>{c.guestBtn}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Card 3: Track by Grievance ID */}
        <div
          className="flex flex-col justify-between rounded-2xl border p-6"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <div>
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
            >
              <Search className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 lang={locale} className="font-display mt-4 text-xl font-bold tracking-tight">
              {c.trackTitle}
            </h3>
            <p lang={locale} className="mt-2 text-sm leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
              {c.trackBody}
            </p>
          </div>
          <Link
            href="/track"
            lang={locale}
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-opacity hover:opacity-95"
            style={{
              backgroundColor: "var(--jm-bg-almond)",
              borderColor: "var(--jm-border-subtle)",
              color: "var(--jm-text-primary)",
            }}
          >
            <span>{c.trackBtn}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Talking AI Voice Chat Banner (Voice + EN / Hindi / Marathi / Hinglish) */}
      <div
        className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5 sm:p-6"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-primary)",
          boxShadow: "var(--jm-shadow-md)",
        }}
      >
        <div className="flex min-w-0 items-center gap-4">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <MessageSquare className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 lang={locale} className="font-display flex flex-wrap items-baseline gap-x-2 text-lg font-extrabold">
              {c.chatBannerTitle.includes("·") ? (
                <>
                  <span>{c.chatBannerTitle.split("·")[0]?.trim()}</span>
                  <span className="text-xs font-bold" style={{ color: "var(--jm-primary)" }}>
                    {c.chatBannerTitle.split("·")[1]?.trim()}
                  </span>
                </>
              ) : (
                c.chatBannerTitle
              )}
            </h3>
            <p lang={locale} className="mt-0.5 text-sm" style={{ color: "var(--jm-text-muted)" }}>
              {c.chatBannerDesc}
            </p>
          </div>
        </div>
        <Link
          href="/chat"
          lang={locale}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-6 text-sm font-bold text-white transition-opacity hover:opacity-95"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          <span>{c.chatBannerCta}</span>
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
