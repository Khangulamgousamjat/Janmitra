"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface ShutterSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ShutterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ShutterSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  size?: "xs" | "sm" | "md" | "lg" | "pill";
  fullWidth?: boolean;
  className?: string;
  menuMinWidth?: number;
}

interface MenuCoords {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
  openUp: boolean;
}

const SIZE_CLASSES: Record<NonNullable<ShutterSelectProps["size"]>, string> = {
  xs: "min-h-8 rounded-lg px-2.5 text-xs",
  sm: "min-h-9 rounded-lg px-2.5 text-xs",
  md: "min-h-10 rounded-xl px-3 text-sm",
  lg: "min-h-11 rounded-xl px-3 text-sm",
  pill: "min-h-10 rounded-full px-3 text-xs font-bold",
};

/**
 * Unified JanMitra-themed Shutter Select Dropdown.
 * Matches LanguageShutterDropdown across the entire web app — replaces ugly raw browser <select> menus!
 * - Portal-rendered so it is never clipped by overflow-hidden cards or tables.
 * - Outer rounded-xl overflow-hidden panel + inner .jm-shutter-scroll so the scrollbar never pokes past corners.
 * - Full keyboard navigation (Arrows, Home, End, Enter, Space, Escape, type-ahead).
 */
export function ShutterSelect({
  value,
  onChange,
  options,
  placeholder = "Select…",
  ariaLabel,
  id,
  name,
  disabled = false,
  size = "md",
  fullWidth = false,
  className = "",
  menuMinWidth,
}: ShutterSelectProps) {
  const autoId = useId();
  const listboxId = `${id ?? autoId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeBufferRef = useRef("");
  const typeTimerRef = useRef<number | null>(null);

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selectedIndex = useMemo(
    () => options.findIndex((o) => o.value === value),
    [options, value],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const computeCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 6;

    const estimatedWidth = Math.max(rect.width, menuMinWidth ?? 176);
    const width = Math.min(estimatedWidth, vw - margin * 2);
    let left = rect.left;
    if (left + width > vw - margin) {
      left = vw - margin - width;
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxAvail = Math.max(96, openUp ? spaceAbove : spaceBelow);
    const maxHeight = Math.min(256, maxAvail);

    if (openUp) {
      setCoords({
        left,
        width,
        maxHeight,
        bottom: vh - rect.top + gap,
        openUp: true,
      });
    } else {
      setCoords({
        left,
        width,
        maxHeight,
        top: rect.bottom + gap,
        openUp: false,
      });
    }
  }, [menuMinWidth]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    computeCoords();
    const firstEnabled = options.findIndex((o) => !o.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : firstEnabled);
    setOpen(true);
  }, [computeCoords, disabled, options, selectedIndex]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const chooseIndex = useCallback(
    (idx: number) => {
      const opt = options[idx];
      if (!opt || opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [closeMenu, onChange, options],
  );

  // Close on outside click, Escape, or outer scroll/resize.
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleResize = () => computeCoords();
    const handleScroll = (ev: Event) => {
      const target = ev.target as Node | null;
      // Ignore scrolling INSIDE the shutter menu itself!
      if (target && menuRef.current?.contains(target)) return;
      computeCoords();
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [closeMenu, computeCoords, open]);

  // Keep highlighted option visible inside inner scroll area.
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const item = listRef.current?.querySelector<HTMLElement>(`[data-opt-index="${activeIndex}"]`);
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  useEffect(() => {
    return () => {
      if (typeTimerRef.current !== null) window.clearTimeout(typeTimerRef.current);
    };
  }, []);

  const moveHighlight = (dir: 1 | -1) => {
    if (options.length === 0) return;
    let next = activeIndex;
    for (let step = 0; step < options.length; step++) {
      next = (next + dir + options.length) % options.length;
      if (!options[next]?.disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (ev: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      if (!open) openMenu();
      else moveHighlight(1);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      if (!open) openMenu();
      else moveHighlight(-1);
    } else if (ev.key === "Home" && open) {
      ev.preventDefault();
      const idx = options.findIndex((o) => !o.disabled);
      if (idx >= 0) setActiveIndex(idx);
    } else if (ev.key === "End" && open) {
      ev.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i]?.disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      if (!open) {
        openMenu();
      } else if (activeIndex >= 0) {
        chooseIndex(activeIndex);
      }
    } else if (ev.key === "Tab" && open) {
      setOpen(false);
    } else if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      // Quick type-ahead search
      typeBufferRef.current += ev.key.toLowerCase();
      if (typeTimerRef.current !== null) window.clearTimeout(typeTimerRef.current);
      typeTimerRef.current = window.setTimeout(() => {
        typeBufferRef.current = "";
      }, 650);
      const q = typeBufferRef.current;
      const matchIdx = options.findIndex(
        (o) => !o.disabled && o.label.toLowerCase().startsWith(q),
      );
      if (matchIdx >= 0) {
        if (open) setActiveIndex(matchIdx);
        else {
          const matched = options[matchIdx];
          if (matched) onChange(matched.value);
        }
      }
    }
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`inline-flex items-center justify-between gap-2 border bg-[var(--jm-surface)] font-semibold text-[var(--jm-text-primary)] outline-none transition-colors duration-150 ${
          open
            ? "border-[var(--jm-primary)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--jm-primary)_16%,transparent)]"
            : "border-[var(--jm-border-strong)] hover:border-[var(--jm-primary)] hover:bg-[#fcf8f3]"
        } disabled:cursor-not-allowed disabled:opacity-60 ${SIZE_CLASSES[size]} ${
          fullWidth ? "w-full" : "max-w-full"
        } ${className}`}
      >
        <span
          className={`min-w-0 flex-1 truncate text-left ${
            selectedOption ? "text-[var(--jm-text-primary)]" : "text-[var(--jm-text-muted)]"
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--jm-primary)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            data-no-translate="true"
            className="jm-shutter-panel jm-shutter-open fixed"
            style={{
              zIndex: 100,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              transformOrigin: coords.openUp ? "bottom" : "top",
            }}
          >
            <ul
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? placeholder}
              className="jm-shutter-scroll overflow-y-auto p-1"
              style={{ maxHeight: `${coords.maxHeight}px` }}
            >
              {options.length === 0 ? (
                <li className="px-3 py-2 text-xs font-medium text-[var(--jm-text-muted)]">
                  No options available
                </li>
              ) : (
                options.map((opt, idx) => {
                  const selected = opt.value === value;
                  const highlighted = idx === activeIndex;
                  return (
                    <li key={`${opt.value}-${idx}`} role="none">
                      <button
                        type="button"
                        role="option"
                        data-opt-index={idx}
                        aria-selected={selected}
                        disabled={opt.disabled}
                        onMouseEnter={() => !opt.disabled && setActiveIndex(idx)}
                        onClick={() => chooseIndex(idx)}
                        className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-45 ${
                          selected
                            ? "bg-[var(--jm-bg-ginger-cream)] text-[var(--jm-primary)]"
                            : highlighted
                              ? "bg-[#f4e9dc] text-[var(--jm-text-primary)]"
                              : "bg-transparent text-[var(--jm-text-primary)] hover:bg-[#f4e9dc]"
                        }`}
                      >
                        <span className="min-w-0 flex-1 break-words leading-snug">{opt.label}</span>
                        {selected && (
                          <Check className="h-4 w-4 shrink-0 text-[var(--jm-primary)]" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
