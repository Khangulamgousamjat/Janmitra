"use client";

import { useState } from "react";
import Link from "next/link";
import { JANMITRA_POLICIES, type PolicyKey } from "@janmitra/shared";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ModalPortal } from "@/components/ui/ModalPortal";

const FOOTER_COPY = {
  en: {
    tagline: "Public Grievance Redressal Ecosystem",
    disclaimer:
      "HackFusion 4 prototype — official government emblems, seals & portraits require authority approval before live public deployment.",
    openPage: "Open full page",
    updated: "Last updated",
    links: [
      { key: "privacy" as PolicyKey, label: "Privacy" },
      { key: "terms" as PolicyKey, label: "Terms" },
      { key: "cookies" as PolicyKey, label: "Cookies" },
      { key: "rti" as PolicyKey, label: "RTI" },
      { key: "help" as PolicyKey, label: "Help" },
    ],
  },
  hi: {
    tagline: "लोक शिकायत निवारण प्रणाली",
    disclaimer:
      "हैकफ्यूज़न 4 प्रोटोटाइप — सार्वजनिक उपयोग से पूर्व आधिकारिक शासकीय चिह्नों, मुहरों और चित्रों की अनुमति आवश्यक है।",
    openPage: "पूरा पृष्ठ खोलें",
    updated: "अंतिम अपडेट",
    links: [
      { key: "privacy" as PolicyKey, label: "गोपनीयता" },
      { key: "terms" as PolicyKey, label: "नियम" },
      { key: "cookies" as PolicyKey, label: "कुकीज़" },
      { key: "rti" as PolicyKey, label: "आरटीआई" },
      { key: "help" as PolicyKey, label: "सहायता" },
    ],
  },
  mr: {
    tagline: "सार्वजनिक तक्रार निवारण प्रणाली",
    disclaimer:
      "हॅकफ्यूजन 4 प्रोटोटाइप — सार्वजनिक वापरापूर्वी अधिकृत शासकीय चिन्हे, मुद्रा व छायाचित्रांना मंजुरी आवश्यक आहे.",
    openPage: "पूर्ण पृष्ठ उघडा",
    updated: "शेवटचे अद्यतन",
    links: [
      { key: "privacy" as PolicyKey, label: "गोपनीयता" },
      { key: "terms" as PolicyKey, label: "अटी" },
      { key: "cookies" as PolicyKey, label: "कुकीज" },
      { key: "rti" as PolicyKey, label: "माहितीचा अधिकार" },
      { key: "help" as PolicyKey, label: "मदत" },
    ],
  },
} as const;

export function FooterBar() {
  const { locale } = useAppUi();
  const c = FOOTER_COPY[locale];
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const policyDoc = activePolicy ? JANMITRA_POLICIES[activePolicy] : null;

  return (
    <>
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
              <button
                key={link.key}
                type="button"
                lang={locale}
                onClick={() => setActivePolicy(link.key)}
                className="font-medium opacity-90 underline-offset-4 hover:underline hover:opacity-100"
              >
                {link.label}
              </button>
            ))}
          </nav>
        </div>
      </footer>

      <ModalPortal
        open={policyDoc !== null}
        title={policyDoc?.title ?? ""}
        onClose={() => setActivePolicy(null)}
        maxWidthClass="max-w-2xl"
      >
        {policyDoc && (
          <div className="space-y-4 overflow-y-auto pr-1 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
              <span>
                {policyDoc.eyebrow} · {c.updated}: {policyDoc.lastUpdated}
              </span>
              <Link
                href={policyDoc.webPath}
                onClick={() => setActivePolicy(null)}
                className="font-bold underline"
                style={{ color: "var(--jm-primary)" }}
              >
                {c.openPage}
              </Link>
            </div>

            <p style={{ color: "var(--jm-text-secondary)" }}>{policyDoc.subtitle}</p>

            {policyDoc.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h3 className="font-display text-base font-bold" style={{ color: "var(--jm-text-primary)" }}>
                  {section.heading}
                </h3>
                {section.paragraphs?.map((para) => (
                  <p key={para} className="leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
                    {para}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-1 pl-5" style={{ color: "var(--jm-text-secondary)" }}>
                    {section.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
                {section.ordered && (
                  <ol className="list-decimal space-y-1 pl-5" style={{ color: "var(--jm-text-secondary)" }}>
                    {section.ordered.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
          </div>
        )}
      </ModalPortal>
    </>
  );
}
