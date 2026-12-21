"use client";

import { useEffect, useState } from "react";
import { fetchBackendHealth, ApiClientError } from "@/lib/apiClient";
import type { HealthPayload } from "@janmitra/shared";

/**
 * Phase 1 Smoke Page ONLY — full Main Page (CIT-01) is built in Phase 4.
 * Confirms live Next.js <-> FastAPI /api/v1/health connection and correlation ID flow.
 */
export default function PhaseOneHome() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [correlationId, setCorrelationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchBackendHealth()
      .then((res) => {
        if (!active) return;
        setHealth(res.data);
        setCorrelationId(res.metadata.correlation_id);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiClientError) {
          setError(`${err.message}${err.correlationId ? ` (Ref: ${err.correlationId})` : ""}`);
        } else {
          setError("Unable to reach the backend API.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-4 py-12">
      <div
        className="rounded-2xl border p-6"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-border-subtle)",
        }}
      >
        <p
          className="text-xs font-semibold uppercase tracking-widest"
          style={{ color: "var(--jm-primary)" }}
        >
          JanMitra AI · Web Phase 1 Skeleton
        </p>
        <h1 className="mt-2 text-2xl font-bold">API &amp; Contract Smoke Check</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--jm-text-muted)" }}>
          Full public homepage (CIT-01), 4-color circular theme switcher, Ashoka Chakra backdrop,
          and updates ticker arrive in Phases 3–4.
        </p>

        <div
          className="mt-6 rounded-xl border p-4 text-sm"
          style={{
            backgroundColor: "var(--jm-bg-ginger-cream)",
            borderColor: "var(--jm-border-subtle)",
          }}
        >
          {loading && <p>Checking backend health…</p>}
          {!loading && error && (
            <p style={{ color: "var(--jm-status-danger)" }}>
              <strong>Backend unreachable:</strong> {error}
            </p>
          )}
          {!loading && health && (
            <dl className="space-y-1">
              <div>
                <dt className="inline font-semibold">Service: </dt>
                <dd className="inline">
                  {health.service} ({health.version})
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">Profile: </dt>
                <dd className="inline">{health.profile}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">API / DB: </dt>
                <dd className="inline">
                  {health.dependencies.required.api} / {health.dependencies.required.database}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">Observability: </dt>
                <dd className="inline">{health.dependencies.optional.observability}</dd>
              </div>
              {correlationId && (
                <div>
                  <dt className="inline font-semibold">Correlation ID: </dt>
                  <dd className="inline font-mono text-xs">{correlationId}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>
    </main>
  );
}
