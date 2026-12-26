"use client";

import Link from "next/link";
import { JANMITRA_POLICIES, POLICY_ORDER, type PolicyKey } from "@janmitra/shared";
import { ShieldCheck } from "lucide-react";
import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { COMMON_COPY } from "@/lib/i18nCopy";

interface PolicyDocumentViewProps {
  policyKey: PolicyKey;
}

/**
 * Shared legal/policy renderer powered directly by @janmitra/shared JANMITRA_POLICIES.
 * Keeps Web & Mobile policies 100% consistent with zero drift and zero glassmorphism.
 */
export function PolicyDocumentView({ policyKey }: PolicyDocumentViewProps) {
  const { locale } = useAppUi();
  const c = COMMON_COPY[locale];
  const doc = JANMITRA_POLICIES[policyKey];

  return (
    <PublicPageShell eyebrow={doc.eyebrow} title={doc.title} subtitle={doc.subtitle}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
        style={{
          backgroundColor: "var(--jm-bg-ginger-cream)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        <div className="inline-flex items-center gap-2 text-xs font-bold" style={{ color: "var(--jm-primary)" }}>
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span lang={locale}>
            {c.lastUpdated}: {doc.lastUpdated}
          </span>
        </div>
        <span lang={locale} className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
          {c.appliesBoth}
        </span>
      </div>

      {/* Quick switch across all policies */}
      <nav aria-label="Legal & policy pages" className="flex flex-wrap gap-2">
        {POLICY_ORDER.map((key) => {
          const item = JANMITRA_POLICIES[key];
          const active = key === policyKey;
          return (
            <Link
              key={key}
              href={item.webPath}
              className="rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors"
              style={{
                backgroundColor: active ? "var(--jm-primary)" : "var(--jm-surface)",
                borderColor: active ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                color: active ? "var(--jm-text-inverse)" : "var(--jm-text-primary)",
              }}
            >
              {c.policyNavLabels[key]}
            </Link>
          );
        })}
      </nav>

      {doc.sections.map((section) => (
        <InfoSection key={section.heading} heading={section.heading}>
          {section.paragraphs?.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {section.bullets && (
            <ul className="list-disc space-y-1.5 pl-5">
              {section.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {section.ordered && (
            <ol className="list-decimal space-y-1.5 pl-5">
              {section.ordered.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          )}
        </InfoSection>
      ))}
    </PublicPageShell>
  );
}
