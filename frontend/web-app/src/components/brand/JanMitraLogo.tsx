"use client";

import { useAppUi } from "@/components/providers/AppUiProvider";

interface JanMitraLogoProps {
  compact?: boolean;
  scrolled?: boolean;
}

/**
 * Sticky upper-bar horizontal JanMitra logo lockup:
 * - Desktop: 205×51px -> 180×45px on scroll
 * - Mobile: 114×28px compact sizing
 */
export function JanMitraLogo({ compact = false, scrolled = false }: JanMitraLogoProps) {
  const { t, locale } = useAppUi();
  const markSize = compact ? 28 : scrolled ? 36 : 42;

  return (
    <span className="inline-flex min-w-0 items-center gap-2.5 select-none">
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="shrink-0 transition-all duration-150"
      >
        <rect width="64" height="64" rx="18" style={{ fill: "var(--jm-primary)" }} />
        <circle cx="32" cy="32" r="9" style={{ fill: "var(--jm-bg-almond)" }} />
        <path
          d="M16 22a19 19 0 0 0 0 20M48 22a19 19 0 0 1 0 20"
          fill="none"
          stroke="#fcf8f3"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
      <span className="min-w-0">
        <span
          lang={locale}
          className={`font-display block truncate font-extrabold leading-tight tracking-tight ${
            compact ? "text-sm" : scrolled ? "text-base" : "text-lg"
          }`}
          style={{ color: "var(--jm-text-primary)" }}
        >
          {t.brandTitle}
        </span>
        {!compact && (
          <span
            lang={locale}
            className="block truncate text-[11px] font-medium"
            style={{ color: "var(--jm-text-muted)" }}
          >
            {t.brandSubtitle}
          </span>
        )}
      </span>
    </span>
  );
}
