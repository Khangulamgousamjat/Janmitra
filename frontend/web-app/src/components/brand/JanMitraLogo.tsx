"use client";

import { useAppUi } from "@/components/providers/AppUiProvider";

interface JanMitraLogoProps {
  compact?: boolean;
  scrolled?: boolean;
  variant?: "header" | "crest" | "seal";
}

/**
 * Approved JanMitra 4-Theme Brand Identity (NO "AI" text):
 * - header: Upper-Bar Sovereign Lotus Crest horizontal lockup (matches active theme!)
 * - crest:  Main Stacked Sovereign Lotus Crest with wheat laurels & जनमित्र
 * - seal:   Official Circular Civic Seal (receipts, footer stamp, splash/app icon)
 */
export function JanMitraLogo({
  compact = false,
  scrolled = false,
  variant = "header",
}: JanMitraLogoProps) {
  const { theme } = useAppUi();

  if (variant === "crest") {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={`/assets/brand/logo/crest-${theme}.png`}
        alt="JanMitra — Public Grievance Portal"
        className="h-36 w-auto select-none object-contain transition-opacity duration-150 sm:h-44"
      />
    );
  }

  if (variant === "seal") {
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-white p-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/assets/brand/logo/seal-${theme}.png`}
          alt="JanMitra Official Seal"
          className="h-12 w-12 select-none object-contain"
        />
      </span>
    );
  }

  const heightClass = compact
    ? "h-8"
    : scrolled
      ? "h-10"
      : "h-11 sm:h-12";

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={`/assets/brand/logo/header-${theme}.png`}
      alt="JanMitra — Public Grievance Portal"
      className={`${heightClass} w-auto shrink-0 select-none object-contain transition-all duration-150`}
    />
  );
}
