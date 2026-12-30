"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { ActionButton } from "./ActionButton";

interface Conflict409BannerProps {
  unsavedDraftCopy?: string;
  onReloadLatest: () => void;
}

/**
 * Optimistic concurrency conflict notice (UX-012):
 * Keeps unsaved note text copyable instead of silently overwriting.
 */
export function Conflict409Banner({ unsavedDraftCopy, onReloadLatest }: Conflict409BannerProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border p-4"
      style={{
        backgroundColor: "var(--jm-status-warn-bg)",
        borderColor: "var(--jm-status-warn-border)",
        color: "var(--jm-status-warn)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">This record was updated by another user.</p>
            <p className="mt-0.5 text-xs">
              Reload Latest to see changes — your unsaved text below is preserved so nothing is lost.
            </p>
          </div>
        </div>
        <ActionButton variant="outline" size="sm" onClick={onReloadLatest}>
          <RefreshCw className="inline h-3.5 w-3.5 mr-1" aria-hidden="true" />
          Reload Latest
        </ActionButton>
      </div>
      {unsavedDraftCopy && (
        <div
          className="mt-3 overflow-hidden rounded-lg border"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          <pre
            className="jm-shutter-scroll max-h-28 overflow-auto whitespace-pre-wrap p-2.5 font-sans text-xs select-all"
            style={{ color: "var(--jm-text-primary)" }}
          >
            {unsavedDraftCopy}
          </pre>
        </div>
      )}
    </div>
  );
}
