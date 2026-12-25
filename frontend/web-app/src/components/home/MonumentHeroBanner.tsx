"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Mic, Search } from "lucide-react";
import { sanitizeGrievanceId } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * IGOD-inspired full-width Red Fort (Lal Qila) hero banner (APR-048):
 * - Warm sandstone monument backdrop with subtle cream readability gradient wash (NO blur!)
 * - Centered solid #FFFFFF pill search/intake bar with 2px primary border
 */
export function MonumentHeroBanner() {
  const router = useRouter();
  const { locale, showToast } = useAppUi();
  const [query, setQuery] = useState("");

  const copy =
    locale === "mr"
      ? {
          eyebrow: "बोला · लिहा · स्थिती तपासा",
          heading: "एकदा सांगा. आम्ही योग्य विभागापर्यंत पोहोचवतो.",
          placeholder: "तक्रार आयडी (उदा. GRV-...) किंवा तुमची समस्या लिहा…",
          action: "शोध / पुढे जा",
          micLabel: "आवाजाने तक्रार सांगा",
        }
      : locale === "hi"
        ? {
            eyebrow: "बोलें · लिखें · ट्रैक करें",
            heading: "एक बार बताइए। हम सही विभाग तक पहुँचाते हैं।",
            placeholder: "शिकायत आईडी (जैसे GRV-...) या अपनी समस्या लिखें…",
            action: "खोजें / आगे बढ़ें",
            micLabel: "आवाज़ में शिकायत बोलें",
          }
        : {
            eyebrow: "Speak · Type · Track",
            heading: "Say it once. We take it to the right office.",
            placeholder: "Track Grievance ID (e.g. GRV-...) or describe your issue…",
            action: "Search / Continue",
            micLabel: "Speak your complaint",
          };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) {
      showToast("warning", "Enter a Grievance ID to track or briefly describe your issue.");
      return;
    }
    const maybeId = sanitizeGrievanceId(cleaned);
    if (maybeId.startsWith("GRV-")) {
      router.push(`/track?id=${encodeURIComponent(maybeId)}`);
      return;
    }
    router.push("/submit/guest");
  };

  return (
    <section
      aria-label="JanMitra Hero Banner"
      className="relative w-full overflow-hidden border-b"
      style={{ borderColor: "var(--jm-border-subtle)" }}
    >
      {/* Full-width Red Fort (Lal Qila) background image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/brand/red-fort-banner.jpg"
        alt="Red Fort (Lal Qila), New Delhi with Indian Tricolour"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Warm cream readability gradient wash (solid linear gradient, ZERO blur!) */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(252,248,243,0.82) 0%, rgba(252,248,243,0.62) 48%, rgba(252,248,243,0.88) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl px-4 py-14 text-center sm:px-6 sm:py-20">
        <p
          lang={locale}
          className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-widest"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-primary)",
          }}
        >
          {copy.eyebrow}
        </p>

        <h1
          lang={locale}
          className="font-display mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl"
          style={{ color: "var(--jm-text-primary)" }}
        >
          {copy.heading}
        </h1>

        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-8 flex max-w-2xl items-center gap-2 rounded-full border-2 p-1.5 pl-3"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-primary)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          <button
            type="button"
            aria-label={copy.micLabel}
            onClick={() => {
              const w =
                typeof window !== "undefined"
                  ? (window as unknown as {
                      SpeechRecognition?: new () => {
                        lang: string;
                        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
                        onerror: (() => void) | null;
                        start: () => void;
                      };
                      webkitSpeechRecognition?: new () => {
                        lang: string;
                        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
                        onerror: (() => void) | null;
                        start: () => void;
                      };
                    })
                  : null;
              const Ctor = w?.SpeechRecognition ?? w?.webkitSpeechRecognition;
              if (!Ctor) {
                router.push("/submit/guest");
                return;
              }
              try {
                const rec = new Ctor();
                rec.lang = locale === "mr" ? "mr-IN" : locale === "hi" ? "hi-IN" : "en-IN";
                rec.onresult = (e) => {
                  const text = e.results[0]?.[0]?.transcript?.trim();
                  if (text) setQuery(text);
                };
                rec.onerror = () => {
                  showToast("warning", "Microphone unavailable — use the complaint form.");
                  router.push("/submit/guest");
                };
                rec.start();
                showToast("info", copy.micLabel);
              } catch {
                router.push("/submit/guest");
              }
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "var(--jm-bg-ginger-cream)",
              color: "var(--jm-primary)",
            }}
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
          </button>

          <label htmlFor="hero-grievance-search" className="sr-only">
            {copy.placeholder}
          </label>
          <input
            id="hero-grievance-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.placeholder}
            className="min-w-0 flex-1 bg-transparent px-1 text-sm font-medium outline-none sm:text-base"
            style={{ color: "var(--jm-text-primary)" }}
          />

          <button
            type="submit"
            aria-label={copy.action}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-white transition-opacity hover:opacity-95 sm:px-5"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.action}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
