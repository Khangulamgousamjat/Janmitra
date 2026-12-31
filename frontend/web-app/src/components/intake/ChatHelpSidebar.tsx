"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  FilePlus2,
  HelpCircle,
  MessageSquare,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { ChatLanguage } from "@/components/intake/CitizenChatPortal";

interface HelpCopy {
  heading: string;
  sub: string;
  guestTitle: string;
  guestBadge: string;
  guestSteps: string[];
  guestBtn: string;
  loginTitle: string;
  loginSteps: string[];
  loginBtn: string;
  chatTitle: string;
  chatSteps: string[];
  trackTitle: string;
  trackDesc: string;
  trackBtn: string;
  safetyTitle: string;
  safetyPoints: string[];
}

const HELP_COPY: Record<ChatLanguage, HelpCopy> = {
  en: {
    heading: "How to File a Grievance",
    sub: "Choose the easiest way — with login, without login, or by talking to AI.",
    guestTitle: "Guest Filing (Without Login)",
    guestBadge: "No OTP Needed",
    guestSteps: [
      "Open the Guest Form or stay in this chat.",
      "Share your issue, ward/taluka & optional voice note or photos.",
      "Enter email & 10-digit mobile just to receive your receipt.",
      "Tick all 3 declarations and get your Grievance ID instantly.",
    ],
    guestBtn: "Open Guest Full Form",
    loginTitle: "Citizen Login Filing",
    loginSteps: [
      "Sign in with email/mobile + password or Google account.",
      "Save unfinished drafts and submit anytime with weak internet.",
      "Track all your complaints in one dashboard & download PDF reports.",
      "Edit/withdraw within 30 minutes or dispute resolved cases.",
    ],
    loginBtn: "Citizen Login / Register",
    chatTitle: "Talking AI Voice Chat Tips",
    chatSteps: [
      "Pick EN, हिंदी, मराठी, or Hinglish at the top.",
      "Tap 'Hear AI Greeting' so JanMitra speaks to you.",
      "Click the Voice button and speak — AI asks short follow-ups.",
      "Review the ready draft card before clicking Submit.",
    ],
    trackTitle: "Track Complaint Anytime",
    trackDesc:
      "Paste any Grievance ID (e.g. GRV-2026-...) right inside this chat, or open the Track page. No login or OTP required.",
    trackBtn: "Track by Grievance ID",
    safetyTitle: "Evidence & Safety",
    safetyPoints: [
      "Up to 10 photos, 3 MP4 videos & 3 PDFs (guest & citizen).",
      "Recorded voice notes are sent directly to the officer.",
      "All files are malware-scanned on the server.",
      "AI never submits a complaint without your confirmation.",
    ],
  },
  hi: {
    heading: "शिकायत कैसे दर्ज करें",
    sub: "सबसे आसान तरीका चुनें — लॉगिन के साथ, बिना लॉगिन के, या AI से बोलकर।",
    guestTitle: "बिना लॉगिन शिकायत (अतिथि / Guest)",
    guestBadge: "OTP की ज़रूरत नहीं",
    guestSteps: [
      "अतिथि फ़ॉर्म खोलें या इसी चैट में अपनी समस्या बताएँ।",
      "समस्या, वार्ड/तालुका और चाहें तो वॉइस नोट या फ़ोटो जोड़ें।",
      "रसीद पाने के लिए केवल ईमेल और 10 अंकों का मोबाइल नंबर लिखें।",
      "तीनों घोषणा बॉक्स टिक करें और तुरंत शिकायत आईडी पाएँ।",
    ],
    guestBtn: "अतिथि पूरा फ़ॉर्म खोलें",
    loginTitle: "नागरिक लॉगिन के साथ शिकायत",
    loginSteps: [
      "ईमेल/मोबाइल + पासवर्ड या Google खाते से लॉगिन करें।",
      "अधूरा ड्राफ्ट सुरक्षित रखें और कम नेटवर्क में भी कभी भी भेजें।",
      "एक ही डैशबोर्ड में सभी शिकायतें देखें और PDF रिपोर्ट डाउनलोड करें।",
      "30 मिनट में संपादित/वापस लें या बंद केस पर आपत्ति (Dispute) दर्ज करें।",
    ],
    loginBtn: "नागरिक लॉगिन / पंजीकरण",
    chatTitle: "बोलने वाले AI चैट के टिप्स",
    chatSteps: [
      "ऊपर से EN, हिंदी, मराठी या Hinglish भाषा चुनें।",
      "'AI से बात सुनें' दबाएँ — जनमित्र आपसे आवाज़ में बात करेगा।",
      "आवाज़ बटन दबाकर बोलें — AI ज़रूरी सवाल खुद पूछेगा।",
      "तैयार कार्ड जाँचें और पुष्टि करके शिकायत सबमिट करें।",
    ],
    trackTitle: "कभी भी शिकायत ट्रैक करें",
    trackDesc:
      "अपनी शिकायत आईडी (जैसे GRV-2026-...) सीधे इस चैट में भेजें या ट्रैक पेज खोलें। लॉगिन या OTP की आवश्यकता नहीं।",
    trackBtn: "शिकायत आईडी से ट्रैक करें",
    safetyTitle: "साक्ष्य और सुरक्षा",
    safetyPoints: [
      "10 फ़ोटो, 3 MP4 वीडियो और 3 PDF तक अपलोड करें (गेस्ट व नागरिक)।",
      "आपका वॉइस नोट सीधे संबंधित अधिकारी को भेजा जाता है।",
      "सभी फ़ाइलों की सर्वर पर मैलवेयर जाँच होती है।",
      "आपकी पुष्टि के बिना AI कभी भी शिकायत दर्ज नहीं करता।",
    ],
  },
  mr: {
    heading: "तक्रार कशी नोंदवायची",
    sub: "सर्वात सोपा मार्ग निवडा — लॉगिनसह, लॉगिनशिवाय किंवा AI शी बोलून.",
    guestTitle: "लॉगिनशिवाय तक्रार (अतिथी / Guest)",
    guestBadge: "OTP गरज नाही",
    guestSteps: [
      "अतिथी फॉर्म उघडा किंवा याच चॅटमध्ये तुमची समस्या सांगा.",
      "समस्या, प्रभाग/तालुका आणि हवे असल्यास व्हॉइस नोट किंवा फोटो जोडा.",
      "पावतीसाठी फक्त ईमेल आणि 10 अंकी मोबाइल नंबर टाका.",
      "तिन्ही घोषणा टिक करा आणि लगेच तक्रार आयडी मिळवा.",
    ],
    guestBtn: "अतिथी पूर्ण फॉर्म उघडा",
    loginTitle: "नागरिक लॉगिनसह तक्रार",
    loginSteps: [
      "ईमेल/मोबाइल + पासवर्ड किंवा Google खात्याने लॉगिन करा.",
      "अपूर्ण मसुदा जतन करा आणि कमजोर नेटवर्कमध्येही पाठवा.",
      "सर्व तक्रारी एकाच डॅशबोर्डवर पहा आणि PDF अहवाल डाउनलोड करा.",
      "30 मिनिटांत दुरुस्त/मागे घ्या किंवा बंद केसवर हरकत नोंदवा.",
    ],
    loginBtn: "नागरिक लॉगिन / नोंदणी",
    chatTitle: "बोलणाऱ्या AI चॅटच्या टिप्स",
    chatSteps: [
      "वरतून EN, हिंदी, मराठी किंवा Hinglish भाषा निवडा.",
      "'AI चे स्वागत ऐका' दाबा — जनमित्र तुमच्याशी आवाजात बोलेल.",
      "आवाज बटण दाबून बोला — AI आवश्यक प्रश्न स्वतः विचारेल.",
      "तयार मसुदा तपासून खात्री करा आणि सबमिट करा.",
    ],
    trackTitle: "कधीही तक्रार ट्रॅक करा",
    trackDesc:
      "तुमचा तक्रार आयडी (उदा. GRV-2026-...) थेट या चॅटमध्ये टाका किंवा ट्रॅक पेज उघडा. लॉगिन किंवा OTP आवश्यक नाही.",
    trackBtn: "तक्रार आयडीने ट्रॅक करा",
    safetyTitle: "पुरावे व सुरक्षा",
    safetyPoints: [
      "10 फोटो, 3 MP4 व्हिडिओ आणि 3 PDF पर्यंत अपलोड करा.",
      "तुमची व्हॉइस नोट थेट संबंधित अधिकाऱ्यांना पाठवली जाते.",
      "सर्व फाइल्सची सर्व्हरवर मालवेअर तपासणी होते.",
      "तुमच्या खात्रीशिवाय AI कधीही तक्रार नोंदवत नाही.",
    ],
  },
  hinglish: {
    heading: "Grievance Kaise File Karein",
    sub: "Sabse aasan tarika chuno — bina login, login ke saath, ya AI se bolkar.",
    guestTitle: "Guest Filing (Bina Login)",
    guestBadge: "No OTP Needed",
    guestSteps: [
      "Guest Form kholo ya seedha isi chat mein apni problem batao.",
      "Problem, ward/taluka aur chahein to voice note ya photo attach karo.",
      "Receipt ke liye sirf email aur 10-digit mobile number daalo.",
      "Teeno declaration tick karo aur turant Grievance ID paao.",
    ],
    guestBtn: "Guest Full Form Kholo",
    loginTitle: "Citizen Login Filing",
    loginSteps: [
      "Email/mobile + password ya Google account se login karo.",
      "Adhura draft save rahega — weak network mein bhi safe retry.",
      "Ek hi dashboard par saari complaints dekho aur PDF download karo.",
      "30 minute mein edit/withdraw karo ya resolved case dispute karo.",
    ],
    loginBtn: "Citizen Login / Register",
    chatTitle: "Talking AI Voice Chat Tips",
    chatSteps: [
      "Upar se EN, हिंदी, मराठी ya Hinglish select karo.",
      "'AI Greeting Suno' dabao — JanMitra aawaz mein baat karega.",
      "Voice button dabakar bolo — AI chhote follow-up sawaal poochega.",
      "Ready draft card check karke Confirm & Submit karo.",
    ],
    trackTitle: "Complaint Kabhi Bhi Track Karo",
    trackDesc:
      "Apna Grievance ID (jaise GRV-2026-...) seedha is chat mein paste karo ya Track page kholo. Bina login ya OTP ke!",
    trackBtn: "Grievance ID Track Karo",
    safetyTitle: "Evidence & Safety",
    safetyPoints: [
      "10 photos, 3 MP4 videos aur 3 PDFs tak upload karo.",
      "Voice notes seedha assigned officer ko sunne ke liye jaate hain.",
      "Sabhi files server par malware-scan hoti hain.",
      "Aapke confirmation ke bina AI kabhi complaint submit nahi karta.",
    ],
  },
};

export function ChatHelpSidebar({
  chatLang,
  isLoggedIn = false,
  userDisplayName,
}: {
  chatLang: ChatLanguage;
  isLoggedIn?: boolean;
  userDisplayName?: string;
}) {
  const h = HELP_COPY[chatLang];

  return (
    <aside
      data-no-translate="true"
      aria-label={h.heading}
      className="space-y-4 lg:sticky lg:top-24"
    >
      {/* Header Card */}
      <div
        className="rounded-3xl border p-5"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-border-subtle)",
          boxShadow: "var(--jm-shadow-sm)",
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight">
              {h.heading}
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
              {h.sub}
            </p>
          </div>
        </div>
      </div>

      {/* 1. Primary Mode Card — flips to Auto-Linked Citizen Card when signed in! */}
      {isLoggedIn ? (
        <div
          className="rounded-2xl border-2 p-4"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "#0f7a53",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 shrink-0" style={{ color: "#0f7a53" }} aria-hidden="true" />
              <h3 className="text-sm font-extrabold">
                {userDisplayName ? `Signed In: ${userDisplayName}` : "Citizen Account Active"}
              </h3>
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
              style={{ backgroundColor: "#0f7a53" }}
            >
              Auto-Linked
            </span>
          </div>
          <ol className="mt-3 space-y-1.5 text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
            <li className="flex gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: "#0f7a53" }}>1</span>
              <span>Speak or type your issue — email &amp; mobile are skipped automatically.</span>
            </li>
            <li className="flex gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: "#0f7a53" }}>2</span>
              <span>Submitted complaints save straight into My Grievances with PNG &amp; PDF receipt.</span>
            </li>
            <li className="flex gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: "#0f7a53" }}>3</span>
              <span>Need to attach photos, videos, or PDFs? Switch to your Citizen Full Form below.</span>
            </li>
          </ol>
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <Link
              href="/submit"
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-3 text-xs font-bold text-white transition-opacity hover:opacity-95"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              <span>Full Form</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/citizen/grievances"
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full border border-[var(--jm-border-strong)] px-3 text-xs font-bold transition-colors hover:bg-[#f4e9dc]"
              style={{ color: "var(--jm-text-primary)" }}
            >
              <span>My Cases</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div
          className="rounded-2xl border-2 p-4"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FilePlus2 className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
              <h3 className="text-sm font-extrabold">{h.guestTitle}</h3>
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
            >
              {h.guestBadge}
            </span>
          </div>
          <ol className="mt-3 space-y-1.5 text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
            {h.guestSteps.map((step, idx) => (
              <li key={step} className="flex gap-2">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: "var(--jm-primary)" }}
                >
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <Link
            href="/submit/guest"
            className="mt-3.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-white transition-opacity hover:opacity-95"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <span>{h.guestBtn}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* 2. Citizen Login Mode (shown only when guest) */}
      {!isLoggedIn && (
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <h3 className="text-sm font-extrabold">{h.loginTitle}</h3>
          </div>
          <ol className="mt-3 space-y-1.5 text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
            {h.loginSteps.map((step, idx) => (
              <li key={step} className="flex gap-2">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold"
                  style={{
                    backgroundColor: "var(--jm-bg-ginger-cream)",
                    borderColor: "var(--jm-border-strong)",
                    color: "var(--jm-primary)",
                  }}
                >
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <Link
            href="/login"
            className="mt-3.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--jm-border-strong)] bg-[var(--jm-surface)] px-4 text-xs font-bold text-[var(--jm-text-primary)] transition-colors hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]"
          >
            <span>{h.loginBtn}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* 3. Talking AI Tips */}
      <div
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: "var(--jm-bg-cream)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
          <h3 className="text-sm font-extrabold">{h.chatTitle}</h3>
        </div>
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
          {h.chatSteps.map((tip) => (
            <li key={tip} className="flex items-start gap-2">
              <span style={{ color: "var(--jm-primary)" }}>•</span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 4. Track & Safety */}
      <div
        className="space-y-3 rounded-2xl border p-4"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-border-subtle)",
          boxShadow: "var(--jm-shadow-sm)",
        }}
      >
        <div>
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <h3 className="text-sm font-extrabold">{h.trackTitle}</h3>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
            {h.trackDesc}
          </p>
          <Link
            href="/track"
            className="mt-2.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-opacity hover:opacity-95"
            style={{
              backgroundColor: "var(--jm-bg-almond)",
              borderColor: "var(--jm-border-subtle)",
              color: "var(--jm-text-primary)",
            }}
          >
            <span>{h.trackBtn}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="border-t pt-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--jm-status-ok)" }}>
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{h.safetyTitle}</span>
          </div>
          <ul className="mt-2 space-y-1 text-[11px] leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
            {h.safetyPoints.map((pt) => (
              <li key={pt}>✓ {pt}</li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}
