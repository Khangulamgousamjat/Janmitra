"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { SUPPORTED_LOCALES } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * Single compact Language Shutter Dropdown (APR-051):
 * Replaces 3 side-by-side inline pills — clicks open smoothly for English / हिंदी / मराठी.
 * Closes on selection, outside click, or Escape key.
 */
export function LanguageShutterDropdown() {
  const { locale, setLocale, t } = useAppUi();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];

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

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.languageMenuLabel}: ${current.label}`}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors duration-150 sm:min-h-10"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: open ? "var(--jm-primary)" : "var(--jm-border-strong)",
          color: "var(--jm-text-primary)",
        }}
      >
        <Globe className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
        <span className="tabular-nums">{current.shortLabel}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t.languageMenuLabel}
          className="jm-shutter-open absolute right-0 mt-2 min-w-[152px] overflow-hidden rounded-xl border p-1"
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
                  <span>{item.label}</span>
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
