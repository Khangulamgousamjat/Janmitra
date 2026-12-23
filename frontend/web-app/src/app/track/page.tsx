"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Search } from "lucide-react";
import { sanitizeGrievanceId } from "@janmitra/shared";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { ActionButton } from "@/components/ui/ActionButton";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { fetchPublicStatus, type PublicTrackingPayload } from "@/lib/citizenApi";

function TrackInner() {
  const params = useSearchParams();
  const initialRef = params?.get("id") ?? "";
  const [query, setQuery] = useState(initialRef);
  const [result, setResult] = useState<PublicTrackingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLookup = useCallback(async (raw: string) => {
    const cleaned = sanitizeGrievanceId(raw);
    if (!cleaned) {
      setError("Enter a valid Grievance ID (e.g. GRV-2026-A1B2C3D4).");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetchPublicStatus(cleaned);
      setResult(res.data ?? null);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "No grievance found for that Grievance ID.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialRef) void handleLookup(initialRef);
  }, [initialRef, handleLookup]);

  return (
    <PublicPageShell
      eyebrow="Public Tracking"
      title="Track Your Grievance by ID"
      subtitle="Enter your unique Grievance ID to check public-safe progress and official SLA deadline. No login, no OTP, and no mobile-number lookup."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleLookup(query);
        }}
        className="flex flex-col gap-2 rounded-2xl border p-4 sm:flex-row"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <label htmlFor="track-id-input" className="sr-only">
          Grievance ID
        </label>
        <input
          id="track-id-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. GRV-2026-A1B2C3D4"
          className="tabular-nums min-h-11 flex-1 rounded-xl border px-3.5 text-base font-semibold uppercase"
          style={{ borderColor: "var(--jm-border-strong)" }}
        />
        <ActionButton type="submit" isLoading={loading}>
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Track Status</span>
        </ActionButton>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: "var(--jm-status-danger-bg)",
            borderColor: "var(--jm-status-danger-border)",
            color: "var(--jm-status-danger)",
          }}
        >
          {error}
        </p>
      )}

      {result && (
        <section
          className="space-y-5 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CopyableIdPill value={result.public_reference} />
            <span
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: "var(--jm-bg-ginger-cream)",
                color: "var(--jm-primary)",
              }}
            >
              {result.status.replace(/_/g, " ")}
            </span>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                Department
              </dt>
              <dd className="font-bold">{result.department_name}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                Category
              </dt>
              <dd className="font-bold">{result.category_name}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
                Official SLA Date
              </dt>
              <dd className="tabular-nums font-bold">
                {result.resolution_due_at
                  ? new Date(result.resolution_due_at).toLocaleDateString()
                  : "—"}
              </dd>
            </div>
          </dl>

          <div>
            <h2 className="font-display text-base font-bold">Public Status Timeline</h2>
            <ol className="mt-3 space-y-3 border-l-2 pl-4" style={{ borderColor: "var(--jm-border-strong)" }}>
              {result.timeline.map((step, idx) => (
                <li key={`${step.created_at}-${idx}`} className="relative text-sm">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    {idx === result.timeline.length - 1 ? (
                      <Clock className="h-4 w-4" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" style={{ color: "var(--jm-status-ok)" }} aria-hidden="true" />
                    )}
                    <span>{step.note}</span>
                  </span>
                  <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    {new Date(step.created_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </PublicPageShell>
  );
}

export default function PublicTrackPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}>
      <TrackInner />
    </Suspense>
  );
}
