"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Link2, ShieldCheck } from "lucide-react";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import {
  fetchProfileMe,
  linkGuestGrievance,
  updateProfileMe,
} from "@/lib/citizenApi";

const PROFILE_COPY = {
  en: {
    eyebrow: "Citizen Profile",
    title: "Profile & Preferences",
    subtitle: "Verified email/mobile changes require re-verification in Account Security.",
    loadingSub: "Manage your display details and link prior guest grievances.",
    unauthTitle: "Sign in required",
    unauthSub: "Sign in to view or edit your profile.",
    loginBtn: "Citizen Login",
    detailsHeading: "Personal Details",
    nameLabel: "Full Name",
    langLabel: "Preferred Language",
    verifiedEmail: "Verified email",
    mobileLabel: "Mobile",
    securityLink: "Password, Sessions & Delete Account",
    saveBtn: "Save Profile",
    savedToast: "Profile updated.",
    linkHeading: "Link a Prior Guest Grievance",
    linkDesc:
      "If you previously submitted as a Guest using the same verified email address, enter your Grievance ID below to bring it into your dashboard.",
    linkBtn: "Link Grievance",
    linkedToast: "Guest grievance linked to your account.",
  },
  hi: {
    eyebrow: "नागरिक प्रोफ़ाइल",
    title: "प्रोफ़ाइल और प्राथमिकताएँ",
    subtitle: "सत्यापित ईमेल/मोबाइल बदलने के लिए खाता सुरक्षा में पुनः सत्यापन आवश्यक है।",
    loadingSub: "अपना नाम, भाषा और पूर्व अतिथि शिकायतें प्रबंधित करें।",
    unauthTitle: "साइन इन आवश्यक है",
    unauthSub: "अपनी प्रोफ़ाइल देखने या बदलने के लिए साइन इन करें।",
    loginBtn: "नागरिक लॉगिन",
    detailsHeading: "व्यक्तिगत विवरण",
    nameLabel: "पूरा नाम",
    langLabel: "पसंदीदा भाषा",
    verifiedEmail: "सत्यापित ईमेल",
    mobileLabel: "मोबाइल",
    securityLink: "पासवर्ड, सत्र और खाता हटाएँ",
    saveBtn: "प्रोफ़ाइल सहेजें",
    savedToast: "प्रोफ़ाइल अपडेट की गई।",
    linkHeading: "पुरानी अतिथि शिकायत जोड़ें",
    linkDesc:
      "यदि आपने पहले इसी सत्यापित ईमेल से बिना लॉगिन के शिकायत दर्ज की थी, तो नीचे अपनी शिकायत आईडी दर्ज करें।",
    linkBtn: "शिकायत जोड़ें",
    linkedToast: "अतिथि शिकायत आपके खाते से जुड़ गई।",
  },
  mr: {
    eyebrow: "नागरिक प्रोफाइल",
    title: "प्रोफाइल आणि पसंती",
    subtitle: "पडताळलेला ईमेल/मोबाइल बदलण्यासाठी खाते सुरक्षा मध्ये पुन्हा पडताळणी आवश्यक आहे.",
    loadingSub: "तुमचे नाव, भाषा आणि पूर्वीच्या अतिथी तक्रारी व्यवस्थापित करा.",
    unauthTitle: "साइन इन आवश्यक आहे",
    unauthSub: "तुमची प्रोफाइल पाहण्यासाठी किंवा बदलण्यासाठी साइन इन करा.",
    loginBtn: "नागरिक लॉगिन",
    detailsHeading: "वैयक्तिक तपशील",
    nameLabel: "पूर्ण नाव",
    langLabel: "पसंतीची भाषा",
    verifiedEmail: "पडताळलेला ईमेल",
    mobileLabel: "मोबाइल",
    securityLink: "पासवर्ड, सत्रे आणि खाते हटवा",
    saveBtn: "प्रोफाइल जतन करा",
    savedToast: "प्रोफाइल अद्ययावत झाली.",
    linkHeading: "पूर्वीची अतिथी तक्रार जोडा",
    linkDesc:
      "तुम्ही पूर्वी याच पडताळलेल्या ईमेलवरून लॉगिनशिवाय तक्रार नोंदवली असल्यास, खाली तक्रार आयडी टाकून खात्याशी जोडा.",
    linkBtn: "तक्रार जोडा",
    linkedToast: "अतिथी तक्रार तुमच्या खात्याशी जोडली गेली.",
  },
} as const;

/** CIT-15 Citizen Profile — edit name/language, link guest grievance, jump to /profile/security. */
export default function CitizenProfilePage() {
  const { locale, setLocale, showToast } = useAppUi();
  const c = PROFILE_COPY[locale];

  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const [name, setName] = useState("");
  const [lang, setLang] = useState<"en" | "hi" | "mr">("en");
  const [email, setEmail] = useState<string | null>(null);
  const [mobile, setMobile] = useState<string | null>(null);
  const [guestRef, setGuestRef] = useState("");

  useEffect(() => {
    fetchProfileMe()
      .then((res) => {
        const d = res.data;
        if (!d) return;
        setName(d.display_name);
        setLang(d.preferred_language);
        setEmail(d.email);
        setMobile(d.mobile_e164);
      })
      .catch(() => setUnauth(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <PublicPageShell eyebrow={c.eyebrow} title={c.title} subtitle={c.loadingSub}>
        <SkeletonCard />
      </PublicPageShell>
    );
  }

  if (unauth) {
    return (
      <PublicPageShell eyebrow={c.eyebrow} title={c.unauthTitle} subtitle={c.unauthSub}>
        <Link
          href="/login?redirect=/citizen/profile"
          lang={locale}
          className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          {c.loginBtn}
        </Link>
      </PublicPageShell>
    );
  }

  return (
    <CitizenWorkspaceShell title={c.title} subtitle={c.subtitle}>
      <section
        className="space-y-4 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <h2 lang={locale} className="font-display text-lg font-bold">
          {c.detailsHeading}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="prof-name" lang={locale} className="block text-sm font-semibold">
              {c.nameLabel}
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-11 w-full rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-lang" lang={locale} className="block text-sm font-semibold">
              {c.langLabel}
            </label>
            <ShutterSelect
              id="prof-lang"
              fullWidth
              size="lg"
              value={lang}
              onChange={(v) => setLang(v as "en" | "hi" | "mr")}
              ariaLabel={c.langLabel}
              options={[
                { value: "en", label: "English" },
                { value: "hi", label: "हिंदी (Hindi)" },
                { value: "mr", label: "मराठी (Marathi)" },
              ]}
            />
          </div>
        </div>
        <p lang={locale} className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          {c.verifiedEmail}: <strong>{email ?? "—"}</strong> · {c.mobileLabel}:{" "}
          <strong>{mobile ?? "—"}</strong>
        </p>
        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <Link
            href="/profile/security"
            lang={locale}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold underline"
            style={{ color: "var(--jm-primary)" }}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{c.securityLink}</span>
          </Link>
          <ActionButton
            onAction={async () => {
              try {
                await updateProfileMe({ display_name: name, preferred_language: lang });
                setLocale(lang);
                showToast("success", c.savedToast);
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Could not save profile.");
                throw err;
              }
            }}
          >
            <span lang={locale}>{c.saveBtn}</span>
          </ActionButton>
        </div>
      </section>

      <section
        className="space-y-3 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <h2 lang={locale} className="font-display inline-flex items-center gap-2 text-lg font-bold">
          <Link2 className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
          <span>{c.linkHeading}</span>
        </h2>
        <p lang={locale} className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          {c.linkDesc}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={guestRef}
            onChange={(e) => setGuestRef(e.target.value)}
            placeholder="GRV-2026-A1B2C3D4"
            className="tabular-nums min-h-11 flex-1 rounded-xl border px-3 text-sm uppercase"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <ActionButton
            onAction={async () => {
              try {
                await linkGuestGrievance(guestRef);
                showToast("success", c.linkedToast);
                setGuestRef("");
              } catch (err) {
                showToast(
                  "error",
                  err instanceof Error ? err.message : "Could not link guest grievance.",
                );
                throw err;
              }
            }}
          >
            <span lang={locale}>{c.linkBtn}</span>
          </ActionButton>
        </div>
      </section>
    </CitizenWorkspaceShell>
  );
}
