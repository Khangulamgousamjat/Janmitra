"use client";

import { UI_THEMES } from "@janmitra/shared";
import { useAppUi } from "@/components/providers/AppUiProvider";

/**
 * 4-Color Circular Theme Switcher (APR-051):
 * - STRICTLY colors only — ZERO visible text names!
 * - Order: 1. #14475A (Peacock Blue DEFAULT), 2. #6E1F2E (Maroon), 3. #1A1A1A (Black), 4. #14233F (Navy).
 * - Large solid circles: 28px desktop / 32px mobile (44x44px hit area), crisp outer ring when active.
 */
export function ThemeSwatchPicker() {
  const { theme, setTheme, t } = useAppUi();

  return (
    <div
      role="group"
      aria-label={t.themeGroupLabel}
      className="flex items-center gap-1 sm:gap-1.5"
    >
      {UI_THEMES.map((item) => {
        const isActive = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.isDefault ? `${item.label} (Default)` : item.label}
            aria-pressed={isActive}
            onClick={() => setTheme(item.id)}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-9 sm:w-9"
            style={{
              outlineColor: item.hex,
            }}
          >
            <span
              className="flex items-center justify-center rounded-full transition-shadow duration-150"
              style={{
                width: 32,
                height: 32,
                padding: isActive ? 2 : 0,
                boxShadow: isActive ? `0 0 0 2.5px ${item.hex}` : "none",
              }}
            >
              <span
                className="block rounded-full"
                style={{
                  width: isActive ? 24 : 28,
                  height: isActive ? 24 : 28,
                  backgroundColor: item.hex,
                  border: "1px solid rgba(255,255,255,0.85)",
                }}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
