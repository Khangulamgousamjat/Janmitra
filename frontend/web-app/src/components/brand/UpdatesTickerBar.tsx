"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { sanitizeInternalRedirect } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";

export interface TickerAnnouncement {
  id: string;
  messageEn: string;
  messageHi?: string | null;
  messageMr?: string | null;
  linkUrl?: string | null;
}

/** Allow only safe internal paths or https:// URLs (blocks javascript:/data:/http:). */
function toSafeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("https://")) return trimmed;
  const internal = sanitizeInternalRedirect(trimmed, "");
  return internal || null;
}

/**
 * MahaDBT-style scrolling updates ticker bar (APR-050):
 * - Fixed left badge ("Latest Updates" / "ताज़ा अपडेट" / "ताज्या घडामोडी")
 * - Pause/Play toggle, hover/focus pause, and prefers-reduced-motion static fallback
 * - Editable ONLY by state_admin & developer_main_admin via backend API
 */
export function UpdatesTickerBar({ items }: { items: TickerAnnouncement[] }) {
  const { locale, t } = useAppUi();
  const [paused, setPaused] = useState(false);

  if (items.length === 0) return null;

  const resolveText = (item: TickerAnnouncement): string => {
    if (locale === "hi" && item.messageHi) return item.messageHi;
    if (locale === "mr" && item.messageMr) return item.messageMr;
    return item.messageEn;
  };

  // Duplicate list once for seamless continuous marquee loop
  const looped = [...items, ...items];

  return (
    <div
      className={`jm-ticker-wrapper flex w-full items-center border-y ${paused ? "jm-ticker-paused" : ""}`}
      style={{
        backgroundColor: "var(--jm-primary)",
        borderColor: "var(--jm-primary-active)",
        color: "var(--jm-text-inverse)",
      }}
      role="region"
      aria-label={t.latestUpdates}
    >
      <div
        className="z-10 flex shrink-0 items-center px-3 py-2 text-xs font-bold uppercase tracking-wider sm:px-4 sm:text-[13px]"
        style={{
          backgroundColor: "var(--jm-bg-almond)",
          color: "var(--jm-text-primary)",
        }}
      >
        <span lang={locale}>{t.latestUpdates}</span>
      </div>

      <div className="min-w-0 flex-1 overflow-hidden py-2">
        <div className="jm-ticker-track items-center gap-10 px-4 text-sm font-medium">
          {looped.map((item, idx) => {
            const safeHref = toSafeHref(item.linkUrl);
            const text = resolveText(item);
            return (
              <span
                key={`${item.id}-${idx}`}
                lang={locale}
                aria-hidden={idx >= items.length}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white/80" aria-hidden="true" />
                {safeHref ? (
                  <a
                    href={safeHref}
                    tabIndex={idx >= items.length ? -1 : undefined}
                    className="underline underline-offset-4 hover:no-underline"
                  >
                    {text}
                  </a>
                ) : (
                  <span>{text}</span>
                )}
              </span>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaused((prev) => !prev)}
        aria-pressed={paused}
        aria-label={paused ? t.playTicker : t.pauseTicker}
        className="flex h-10 w-10 shrink-0 items-center justify-center border-l border-white/20 text-white transition-colors hover:bg-white/10"
      >
        {paused ? (
          <Play className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Pause className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
