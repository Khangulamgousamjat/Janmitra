"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin, Plus, X } from "lucide-react";

interface StateComboBoxProps {
  value: string;
  onChange: (nextValue: string) => void;
  options: string[];
  placeholder?: string;
  compact?: boolean;
  ariaLabel?: string;
}

/**
 * Custom JanMitra-themed searchable State picker.
 * Replaces ugly native browser <datalist> popups and blocks Chrome address autofill.
 */
export function StateComboBox({
  value,
  onChange,
  options,
  placeholder = "e.g. Maharashtra (pick or type any state)",
  compact = false,
  ariaLabel = "Assigned State",
}: StateComboBoxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const trimmed = query.trim();
  const filtered = useMemo(() => {
    if (!trimmed) return options;
    const low = trimmed.toLowerCase();
    return options.filter((opt) => opt.toLowerCase().includes(low));
  }, [options, trimmed]);

  const exactMatch = options.some((opt) => opt.toLowerCase() === trimmed.toLowerCase());

  const handleSelect = (val: string) => {
    setQuery(val);
    onChange(val);
    setOpen(false);
  };

  const inputCls = compact ? "min-h-9 pl-8 pr-14 text-xs rounded-lg" : "min-h-10 pl-9 pr-16 text-sm rounded-xl";

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <MapPin
          className={`pointer-events-none absolute left-2.5 ${compact ? "h-3.5 w-3.5" : "h-4 w-4"}`}
          style={{ color: "var(--jm-primary)" }}
          aria-hidden="true"
        />
        <input
          type="text"
          name="jm_state_search_no_autofill"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          autoComplete="new-password"
          autoCorrect="off"
          spellCheck={false}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            onChange(next);
            setOpen(true);
          }}
          placeholder={placeholder}
          className={`w-full border bg-white font-medium outline-none transition-colors focus:border-[var(--jm-primary)] ${inputCls}`}
          style={{
            borderColor: open ? "var(--jm-primary)" : "var(--jm-border-strong)",
            color: "var(--jm-text-primary)",
          }}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {query && (
            <button
              type="button"
              aria-label="Clear state"
              onClick={() => {
                setQuery("");
                onChange("");
                setOpen(true);
              }}
              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#f4e9dc]"
              style={{ color: "var(--jm-text-muted)" }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label={open ? "Close state list" : "Open state list"}
            onClick={() => setOpen((prev) => !prev)}
            className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#f4e9dc]"
            style={{ color: "var(--jm-primary)" }}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border p-1.5 shadow-lg"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-strong)",
            boxShadow: "var(--jm-shadow-md)",
          }}
        >
          {trimmed && !exactMatch && (
            <li>
              <button
                type="button"
                onClick={() => handleSelect(trimmed)}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors hover:bg-[#f4e9dc]"
                style={{ color: "var(--jm-primary)" }}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Use custom state: &ldquo;{trimmed}&rdquo;</span>
              </button>
            </li>
          )}

          {filtered.length === 0 ? (
            <li
              className="px-3 py-2 text-xs font-medium"
              style={{ color: "var(--jm-text-muted)" }}
            >
              No matching preset state — use your typed text above.
            </li>
          ) : (
            filtered.map((opt) => {
              const active = opt.toLowerCase() === value.trim().toLowerCase();
              return (
                <li key={opt} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onClick={() => handleSelect(opt)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors hover:bg-[#f4e9dc]"
                    style={{
                      backgroundColor: active ? "var(--jm-bg-almond)" : "transparent",
                      color: active ? "var(--jm-primary)" : "var(--jm-text-primary)",
                    }}
                  >
                    <span>{opt}</span>
                    {active && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
