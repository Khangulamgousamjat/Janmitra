"use client";

import { useState } from "react";
import { Landmark, UserRound } from "lucide-react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import type { PublicLeadershipItem } from "@/lib/publicApi";

const FALLBACK_LEADERS: PublicLeadershipItem[] = [
  {
    slot_key: "pm_india",
    office_en: "Hon'ble Prime Minister of India",
    leader_name: "Shri Narendra Modi",
    organization_en: "Government of India",
    portrait_asset_path: "/assets/brand/leader-pm-india.jpg",
    display_order: 1,
    authorised_for_prod: false,
  },
  {
    slot_key: "cm_maharashtra",
    office_en: "Hon'ble Chief Minister of Maharashtra",
    leader_name: "Shri Devendra Fadnavis",
    organization_en: "Government of Maharashtra",
    portrait_asset_path: "/assets/brand/leader-cm-maharashtra.jpg",
    display_order: 2,
    authorised_for_prod: false,
  },
];

const LOCALIZED_LEADER_LABELS: Record<
  "en" | "hi" | "mr",
  {
    section: string;
    demoNote: string;
    portrait: string;
    pmOffice: string;
    cmOffice: string;
    goi: string;
    gom: string;
  }
> = {
  en: {
    section: "Leadership",
    demoNote: "Authorised portrait slots (demo preview)",
    portrait: "Portrait",
    pmOffice: "Hon'ble Prime Minister of India",
    cmOffice: "Hon'ble Chief Minister of Maharashtra",
    goi: "Government of India",
    gom: "Government of Maharashtra",
  },
  hi: {
    section: "नेतृत्व",
    demoNote: "अधिकृत चित्र स्थान (डेमो पूर्वावलोकन)",
    portrait: "चित्र",
    pmOffice: "माननीय प्रधानमंत्री, भारत सरकार",
    cmOffice: "माननीय मुख्यमंत्री, महाराष्ट्र शासन",
    goi: "भारत सरकार",
    gom: "महाराष्ट्र शासन",
  },
  mr: {
    section: "नेतृत्व",
    demoNote: "अधिकृत छायाचित्र जागा (डेमो पूर्वावलोकन)",
    portrait: "छायाचित्र",
    pmOffice: "माननीय पंतप्रधान, भारत सरकार",
    cmOffice: "माननीय मुख्यमंत्री, महाराष्ट्र शासन",
    goi: "भारत सरकार",
    gom: "महाराष्ट्र शासन",
  },
};

/**
 * Official Leadership Strip (APR-048, APR-052):
 * - Displays Hon'ble PM of India & Hon'ble CM of Maharashtra in balanced 2-column strip
 * - Uses honest placeholder portrait frames until authorised official portraits are supplied
 */
export function LeadershipBanner({ items }: { items?: PublicLeadershipItem[] }) {
  const { locale } = useAppUi();
  const [brokenSlots, setBrokenSlots] = useState<Record<string, boolean>>({});
  const labels = LOCALIZED_LEADER_LABELS[locale];
  const list = items && items.length > 0 ? items : FALLBACK_LEADERS;
  const anyUnauthorised = list.some((item) => !item.authorised_for_prod);

  const resolveOrg = (leader: PublicLeadershipItem) => {
    if (leader.slot_key === "pm_india") return labels.goi;
    if (leader.slot_key === "cm_maharashtra") return labels.gom;
    return leader.organization_en;
  };

  const resolveOffice = (leader: PublicLeadershipItem) => {
    if (leader.slot_key === "pm_india") return labels.pmOffice;
    if (leader.slot_key === "cm_maharashtra") return labels.cmOffice;
    return leader.office_en;
  };

  return (
    <section
      aria-label={labels.section}
      className="border-b py-8"
      style={{
        backgroundColor: "var(--jm-bg-ginger-cream)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p
            lang={locale}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--jm-primary)" }}
          >
            <Landmark className="h-4 w-4" aria-hidden="true" />
            <span>{labels.section}</span>
          </p>
          {anyUnauthorised && (
            <span
              lang={locale}
              className="rounded-full border px-3 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
                color: "var(--jm-text-muted)",
              }}
            >
              {labels.demoNote}
            </span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {list.map((leader) => (
            <article
              key={leader.slot_key}
              className="flex items-center gap-4 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
                boxShadow: "var(--jm-shadow-xs)",
              }}
            >
              {leader.authorised_for_prod &&
              leader.portrait_asset_path &&
              !brokenSlots[leader.slot_key] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={leader.portrait_asset_path}
                  alt={leader.leader_name}
                  onError={() =>
                    setBrokenSlots((prev) => ({ ...prev, [leader.slot_key]: true }))
                  }
                  className="h-20 w-20 shrink-0 rounded-2xl border object-cover object-top sm:h-24 sm:w-24"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
              ) : (
                <div
                  role="img"
                  aria-label={`${leader.leader_name} — official portrait slot`}
                  className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border sm:h-24 sm:w-24"
                  style={{
                    backgroundColor: "var(--jm-bg-almond)",
                    borderColor: "var(--jm-border-strong)",
                    color: "var(--jm-primary)",
                  }}
                >
                  <UserRound className="h-9 w-9 sm:h-10 sm:w-10" aria-hidden="true" />
                  <span
                    lang={locale}
                    className="mt-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: "var(--jm-text-muted)" }}
                  >
                    {labels.portrait}
                  </span>
                </div>
              )}
              <div className="min-w-0">
                <p
                  lang={locale}
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--jm-primary)" }}
                >
                  {resolveOrg(leader)}
                </p>
                <h2 className="font-display mt-1 truncate text-lg font-bold tracking-tight sm:text-xl">
                  {leader.leader_name}
                </h2>
                <p lang={locale} className="mt-0.5 text-sm" style={{ color: "var(--jm-text-muted)" }}>
                  {resolveOffice(leader)}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
