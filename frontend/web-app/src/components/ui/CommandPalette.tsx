"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ModalPortal } from "./ModalPortal";

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  onSelect: () => void;
}

/** Ctrl+K / Cmd+K Command Palette (staff workspace productivity shortcut, §18). */
export function CommandPalette({
  items,
  openExternal,
  onOpenChange,
}: {
  items: CommandItem[];
  openExternal?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState("");

  const open = openExternal ?? internalOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      setInternalOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, setOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) => item.label.toLowerCase().includes(q) || item.hint?.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <ModalPortal open={open} title="Quick Jump (Ctrl+K)" onClose={() => setOpen(false)}>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: "var(--jm-text-muted)" }}
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pages or actions…"
          autoFocus
          className="min-h-11 w-full rounded-xl border pl-10 pr-3 text-sm"
          style={{
            backgroundColor: "var(--jm-bg-cream)",
            borderColor: "var(--jm-border-strong)",
            color: "var(--jm-text-primary)",
          }}
        />
      </div>
      <ul className="jm-shutter-scroll mt-3 max-h-60 space-y-1 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <li className="py-6 text-center text-sm" style={{ color: "var(--jm-text-muted)" }}>
            No matching commands found.
          </li>
        ) : (
          filtered.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  item.onSelect();
                  setQuery("");
                  setOpen(false);
                }}
                className="flex min-h-10 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-[#f4e9dc]"
              >
                <span>{item.label}</span>
                {item.hint && (
                  <span className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    {item.hint}
                  </span>
                )}
              </button>
            </li>
          ))
        )}
      </ul>
    </ModalPortal>
  );
}
