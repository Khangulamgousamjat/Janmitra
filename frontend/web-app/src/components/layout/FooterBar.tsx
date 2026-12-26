"use client";

import Link from "next/link";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { useAppUi } from "@/components/providers/AppUiProvider";

const FOOTER_COPY = {
  en: {
    tagline: "Public Grievance Redressal Ecosystem",
    disclaimer:
      "HackFusion 4 prototype — official government emblems, seals & portraits require authority approval before live public deployment.",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: "/security", label: "Security" },
      { href: "/cookies", label: "Cookies" },
      { href: "/rti", label: "RTI" },
      { href: "/accessibility", label: "Accessibility" },
      { href: "/help", label: "Help" },
    ],
  },
  hi: {
    tagline: "लोक शिकायत निवारण प्रणाली",
    disclaimer:
      "हैकफ्यूज़न 4 प्रोटोटाइप — सार्वजनिक उपयोग से पूर्व आधिकारिक शासकीय चिह्नों, मुहरों और चित्रों की अनुमति आवश्यक है।",
    links: [
      { href: "/privacy", label: "गोपनीयता" },
      { href: "/terms", label: "नियम" },
      { href: "/security", label: "सुरक्षा" },
      { href: "/cookies", label: "कुकीज़" },
      { href: "/rti", label: "आरटीआई" },
      { href: "/accessibility", label: "सुगम्यता" },
      { href: "/help", label: "सहायता" },
    ],
  },
  mr: {
    tagline: "सार्वजनिक तक्रार निवारण प्रणाली",
    disclaimer:
      "हॅकफ्यूजन 4 प्रोटोटाइप — सार्वजनिक वापरापूर्वी अधिकृत शासकीय चिन्हे, मुद्रा व छायाचित्रांना मंजुरी आवश्यक आहे.",
    links: [
      { href: "/privacy", label: "गोपनीयता" },
      { href: "/terms", label: "अटी" },
      { href: "/security", label: "सुरक्षा" },
      { href: "/cookies", label: "कुकीज" },
      { href: "/rti", label: "माहितीचा अधिकार" },
      { href: "/accessibility", label: "सुगम्यता" },
      { href: "/help", label: "मदत" },
    ],
  },
} as const;

export function FooterBar() {
  const { locale } = useAppUi();
  const c = FOOTER_COPY[locale];

  return (
    <footer
      id="footer"
      className="relative z-10 mt-12 border-t"
      style={{
        backgroundColor: "var(--jm-primary)",
        borderColor: "var(--jm-primary-active)",
        color: "var(--jm-text-inverse)",
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3.5">
          <JanMitraLogo variant="seal" />
          <div>
            <p lang={locale} className="font-display font-bold tracking-tight">
              JanMitra <span className="font-normal opacity-80">· {c.tagline}</span>
            </p>
            <p lang={locale} className="mt-1 text-xs opacity-75">
              {c.disclaimer}
            </p>
          </div>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap gap-x-5 gap-y-2">
          {c.links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              lang={locale}
              className="font-medium opacity-90 underline-offset-4 hover:underline hover:opacity-100"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
