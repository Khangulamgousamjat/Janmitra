"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { SUPPORTED_LOCALES } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * Single compact Language Shutter Dropdown (APR-051):
 * - Auto-aligns left/right based on trigger position so it NEVER clips off-screen on mobile or desktop.
 * - Closes on selection, outside click, Escape key, or resize.
 */
export function LanguageShutterDropdown() {
  const { locale, setLocale, t } = useAppUi();
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];

  const computeAlignment = () => {
    if (!containerRef.current || typeof window === "undefined") return;
    const rect = containerRef.current.getBoundingClientRect();
    // If trigger sits close to the left edge of the viewport, open rightward (left-0) so menu never clips.
    const menuWidth = 172;
    setAlignLeft(rect.right < menuWidth + 16);
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const handleResize = () => computeAlignment();

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  return (
    <div ref={containerRef} data-no-translate="true" className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.languageMenuLabel}: ${current.label}`}
        onClick={() => {
          if (!open) computeAlignment();
          setOpen((prev) => !prev);
        }}
        className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold transition-colors duration-150 sm:px-3 sm:text-sm"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: open ? "var(--jm-primary)" : "var(--jm-border-strong)",
          color: "var(--jm-text-primary)",
        }}
      >
        <Globe className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
        <span className="tabular-nums">{current.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 sm:h-4 sm:w-4 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t.languageMenuLabel}
          className={`jm-shutter-open absolute ${alignLeft ? "left-0" : "right-0"} mt-2 min-w-[160px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border p-1`}
          style={{
            zIndex: "var(--jm-z-dropdown)",
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          {SUPPORTED_LOCALES.map((item) => {
            const selected = item.code === locale;
            return (
              <li key={item.code} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  lang={item.code}
                  onClick={() => {
                    setLocale(item.code);
                    setOpen(false);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors duration-150"
                  style={{
                    backgroundColor: selected ? "var(--jm-bg-ginger-cream)" : "transparent",
                    color: selected ? "var(--jm-primary)" : "var(--jm-text-primary)",
                  }}
                >
                  <span className="whitespace-nowrap">{item.label}</span>
                  {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
