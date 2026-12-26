"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { JANMITRA_POLICIES, POLICY_ORDER, type PolicyDocument, type PolicyKey } from "@janmitra/shared";
import { Languages, Loader2, ShieldCheck } from "lucide-react";
import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { COMMON_COPY } from "@/lib/i18nCopy";
import { translateTexts } from "@/lib/translateApi";

interface PolicyDocumentViewProps {
  policyKey: PolicyKey;
}

function flattenPolicy(doc: PolicyDocument): string[] {
  const flat: string[] = [doc.eyebrow, doc.title, doc.subtitle];
  for (const s of doc.sections) {
    flat.push(s.heading);
    for (const p of s.paragraphs ?? []) flat.push(p);
    for (const b of s.bullets ?? []) flat.push(b);
    for (const o of s.ordered ?? []) flat.push(o);
  }
  return flat;
}

function unflattenPolicy(doc: PolicyDocument, translated: string[]): PolicyDocument {
  let cursor = 0;
  const next = () => translated[cursor++] ?? "";
  return {
    ...doc,
    eyebrow: next(),
    title: next(),
    subtitle: next(),
    sections: doc.sections.map((s) => ({
      heading: next(),
      paragraphs: s.paragraphs?.map(() => next()),
      bullets: s.bullets?.map(() => next()),
      ordered: s.ordered?.map(() => next()),
    })),
  };
}

/**
 * Shared legal/policy renderer powered by @janmitra/shared JANMITRA_POLICIES
 * with free on-demand Groq/Gemini translation into Hindi & Marathi!
 */
export function PolicyDocumentView({ policyKey }: PolicyDocumentViewProps) {
  const { locale, showToast } = useAppUi();
  const c = COMMON_COPY[locale];
  const baseDoc = JANMITRA_POLICIES[policyKey];

  const [translatedDoc, setTranslatedDoc] = useState<PolicyDocument | null>(null);
  const [translatedFor, setTranslatedFor] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);

  // Reset to original English cleanly whenever language switches back to EN or policy changes
  useEffect(() => {
    setTranslatedDoc(null);
    setTranslatedFor(null);
  }, [policyKey, locale]);

  const isTranslated = translatedDoc !== null && translatedFor === locale;
  const doc = isTranslated ? translatedDoc : baseDoc;

  const handleTranslate = async () => {
    if (locale === "en" || translating) return;
    if (isTranslated) {
      setTranslatedDoc(null);
      setTranslatedFor(null);
      return;
    }
    setTranslating(true);
    try {
      const flat = flattenPolicy(baseDoc);
      const out = await translateTexts(flat, locale);
      setTranslatedDoc(unflattenPolicy(baseDoc, out));
      setTranslatedFor(locale);
    } catch (err) {
      showToast(
        "warning",
        err instanceof Error ? err.message : "Could not translate right now. Showing English.",
      );
    } finally {
      setTranslating(false);
    }
  };

  return (
    <PublicPageShell eyebrow={doc.eyebrow} title={doc.title} subtitle={doc.subtitle}>
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
        style={{
          backgroundColor: "var(--jm-bg-ginger-cream)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        <div
          className="inline-flex items-center gap-2 text-xs font-bold"
          style={{ color: "var(--jm-primary)" }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span lang={locale}>
            {c.lastUpdated}: {doc.lastUpdated}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            lang={locale}
            className="text-xs font-semibold"
            style={{ color: "var(--jm-text-muted)" }}
          >
            {c.appliesBoth}
          </span>
          {locale !== "en" && (
            <button
              type="button"
              onClick={() => void handleTranslate()}
              disabled={translating}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors disabled:opacity-60"
              style={{
                backgroundColor: isTranslated ? "var(--jm-surface)" : "var(--jm-primary)",
                borderColor: "var(--jm-primary)",
                color: isTranslated ? "var(--jm-primary)" : "#ffffff",
              }}
            >
              {translating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {translating
                  ? locale === "hi"
                    ? "अनुवाद हो रहा है…"
                    : "भाषांतर सुरू आहे…"
                  : isTranslated
                    ? "Show Original English"
                    : locale === "hi"
                      ? "हिंदी में अनुवाद करें"
                      : "मराठीत भाषांतर करा"}
              </span>
            </button>
          )}
        </div>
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
              lang={locale}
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
