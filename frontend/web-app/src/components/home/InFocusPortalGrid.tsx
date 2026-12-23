"use client";

import { Building2, Globe, ShieldCheck, Sparkles, Timer } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ErrorState, SkeletonCard } from "@/components/state/DefensiveStates";
import type { PublicDepartment } from "@/lib/publicApi";

const GRID_COPY = {
  en: {
    eyebrow: "How it works",
    heading: "Three clear steps from complaint to resolution",
    steps: [
      {
        step: "1",
        title: "Speak, type & attach proof",
        text: "Describe your issue in Marathi, Hindi, or English and attach up to 10 photos, 3 videos & 3 PDFs — even without logging in.",
      },
      {
        step: "2",
        title: "Review AI draft & confirm",
        text: "Check the AI-suggested category & summary, edit anything you want, tick 3 mandatory declarations, and submit.",
      },
      {
        step: "3",
        title: "Track until resolved",
        text: "Receive a unique backend-confirmed Grievance ID and follow official progress & SLA deadline.",
      },
    ],
    deptTitle: "Supported Departments",
    deptMeta: "Live from backend API · Nanded demo directory",
    inFocusEyebrow: "In Focus",
    inFocusTitle: "Citizen Highlights",
    highlights: [
      {
        title: "3 Supported Languages",
        text: "File & track in English, हिंदी, or मराठी via text or voice.",
      },
      {
        title: "Sensitive Cases Protected",
        text: "Women/child safety, electrical hazards & threats always go to human review — never auto-closed.",
      },
      {
        title: "Official SLA Tracking",
        text: "Clarifications never pause SLA. Inaction automatically escalates to oversight.",
      },
      {
        title: "AI Assists, Humans Decide",
        text: "Every recommendation is advisory, policy-grounded, and auditable.",
      },
    ],
  },
  hi: {
    eyebrow: "यह कैसे काम करता है",
    heading: "शिकायत से समाधान तक तीन स्पष्ट चरण",
    steps: [
      {
        step: "1",
        title: "बोलें, लिखें और साक्ष्य जोड़ें",
        text: "मराठी, हिंदी या अंग्रेज़ी में समस्या बताएँ और बिना लॉगिन के 10 फ़ोटो, 3 वीडियो व 3 PDF संलग्न करें।",
      },
      {
        step: "2",
        title: "AI ड्राफ्ट जाँचें और पुष्टि करें",
        text: "AI द्वारा सुझाई गई श्रेणी व सारांश देखें, आवश्यकता हो तो सुधारें, 3 अनिवार्य घोषणाएँ टिक करें और भेजें।",
      },
      {
        step: "3",
        title: "समाधान तक ट्रैक करें",
        text: "यूनिक शिकायत आईडी प्राप्त करें और आधिकारिक प्रगति तथा SLA समय-सीमा देखें।",
      },
    ],
    deptTitle: "संबद्ध विभाग",
    deptMeta: "बैकएंड API से लाइव · नांदेड़ डेमो निर्देशिका",
    inFocusEyebrow: "प्रमुख बातें",
    inFocusTitle: "नागरिक सुविधाएँ",
    highlights: [
      {
        title: "3 समर्थित भाषाएँ",
        text: "अंग्रेज़ी, हिंदी या मराठी में लिखकर या बोलकर शिकायत दर्ज करें।",
      },
      {
        title: "संवेदनशील मामलों की सुरक्षा",
        text: "महिला/बाल सुरक्षा, बिजली खतरे व धमकियों की हमेशा मानवीय समीक्षा होती है।",
      },
      {
        title: "आधिकारिक SLA ट्रैकिंग",
        text: "स्पष्टीकरण से SLA कभी नहीं रुकता। देरी पर स्वतः उच्च स्तर को भेजा जाता है।",
      },
      {
        title: "AI सहायक, निर्णय मानव का",
        text: "हर सुझाव केवल परामर्श हेतु, नीति-आधारित और ऑडिट योग्य है।",
      },
    ],
  },
  mr: {
    eyebrow: "हे कसे कार्य करते",
    heading: "तक्रारीपासून निवारणापर्यंत तीन सोपे टप्पे",
    steps: [
      {
        step: "1",
        title: "बोला, लिहा आणि पुरावे जोडा",
        text: "मराठी, हिंदी किंवा इंग्रजीमध्ये समस्या सांगा आणि लॉगिनशिवाय 10 फोटो, 3 व्हिडिओ व 3 PDF जोडा.",
      },
      {
        step: "2",
        title: "AI मसुदा तपासा व खात्री करा",
        text: "AI ने सुचवलेली श्रेणी व सारांश पहा, हवा असल्यास बदला, 3 अनिवार्य प्रतिज्ञा टिक करा आणि पाठवा.",
      },
      {
        step: "3",
        title: "निवारण होईपर्यंत ट्रॅक करा",
        text: "युनिक तक्रार आयडी मिळवा आणि अधिकृत प्रगती व SLA मुदत पहा.",
      },
    ],
    deptTitle: "संबद्ध विभाग",
    deptMeta: "बॅकएंड API कडून थेट · नांदेड डेमो निर्देशिका",
    inFocusEyebrow: "विशेष माहिती",
    inFocusTitle: "नागरिक वैशिष्ट्ये",
    highlights: [
      {
        title: "3 समर्थित भाषा",
        text: "इंग्रजी, हिंदी किंवा मराठीत लिहून अथवा बोलून तक्रार नोंदवा.",
      },
      {
        title: "संवेदनशील प्रकरणांचे संरक्षण",
        text: "महिला/बाल सुरक्षा, वीज धोके व धमक्यांची नेहमी मानवी तपासणी होते.",
      },
      {
        title: "अधिकृत SLA ट्रॅकिंग",
        text: "स्पष्टीकरणामुळे SLA कधीही थांबत नाही. विलंबावर आपोआप वरिष्ठांकडे पाठवले जाते.",
      },
      {
        title: "AI मदतनीस, निर्णय मानवाचा",
        text: "प्रत्येक सूचना केवळ सल्ल्यासाठी, धोरणाधारित आणि ऑडिटयोग्य आहे.",
      },
    ],
  },
} as const;

interface InFocusPortalGridProps {
  departments: PublicDepartment[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * IGOD-inspired 2-column portal section (APR-048):
 * - Left: How It Works (3 steps) + Live Supported Departments Directory (20 rows from FastAPI)
 * - Right: IN FOCUS sidebar card (Languages, SLA & Policy, Evidence Limits, Support Note)
 */
export function InFocusPortalGrid({
  departments,
  loading,
  error,
  onRetry,
}: InFocusPortalGridProps) {
  const { locale } = useAppUi();
  const c = GRID_COPY[locale];

  const icons = [
    <Globe key="g" className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />,
    <ShieldCheck key="s" className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--jm-status-ok)" }} aria-hidden="true" />,
    <Timer key="t" className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--jm-status-warn)" }} aria-hidden="true" />,
    <Sparkles key="k" className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />,
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 pb-6 pt-4 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Left column */}
        <div className="space-y-6">
          <div>
            <p
              lang={locale}
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: "var(--jm-primary)" }}
            >
              {c.eyebrow}
            </p>
            <h2 lang={locale} className="font-display mt-1 text-2xl font-bold tracking-tight">
              {c.heading}
            </h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {c.steps.map((item) => (
                <li
                  key={item.step}
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: "var(--jm-surface)",
                    borderColor: "var(--jm-border-subtle)",
                  }}
                >
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full tabular-nums text-sm font-bold text-white"
                    style={{ backgroundColor: "var(--jm-primary)" }}
                  >
                    {item.step}
                  </span>
                  <h3 lang={locale} className="font-display mt-3 text-base font-bold">
                    {item.title}
                  </h3>
                  <p lang={locale} className="mt-1 text-xs leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
                    {item.text}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 lang={locale} className="font-display inline-flex items-center gap-2 text-xl font-bold">
                <Building2 className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                <span>
                  {c.deptTitle} ({departments.length})
                </span>
              </h2>
              <span lang={locale} className="text-xs font-medium" style={{ color: "var(--jm-text-muted)" }}>
                {c.deptMeta}
              </span>
            </div>

            {loading && (
              <div className="grid gap-3 sm:grid-cols-2">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            )}

            {!loading && error && <ErrorState message={error} onRetry={onRetry} />}

            {!loading && !error && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {departments.map((dept) => (
                  <div
                    key={dept.department_id}
                    className="rounded-xl border px-4 py-3"
                    style={{
                      backgroundColor: "var(--jm-surface)",
                      borderColor: "var(--jm-border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold">{dept.name}</h3>
                      <span
                        className="tabular-nums shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                      >
                        {dept.department_id}
                      </span>
                    </div>
                    <p className="mt-1 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                      {dept.service_scope}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: IN FOCUS card */}
        <aside
          className="h-fit rounded-2xl border p-6"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-sm)",
          }}
        >
          <p
            lang={locale}
            className="text-xs font-extrabold uppercase tracking-widest"
            style={{ color: "var(--jm-primary)" }}
          >
            {c.inFocusEyebrow}
          </p>
          <h2 lang={locale} className="font-display mt-1 text-xl font-bold">
            {c.inFocusTitle}
          </h2>

          <ul className="mt-5 space-y-4 text-sm">
            {c.highlights.map((hl, idx) => (
              <li key={hl.title} className="flex items-start gap-3">
                {icons[idx]}
                <div>
                  <p lang={locale} className="font-bold">
                    {hl.title}
                  </p>
                  <p lang={locale} className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    {hl.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
