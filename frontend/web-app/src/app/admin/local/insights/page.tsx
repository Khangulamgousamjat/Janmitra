"use client";

import { useEffect, useState } from "react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest } from "@/lib/apiClient";

/** Lead-only privacy-safe area counts & duplicate candidates review. */
export default function LocalInsightsPage() {
  const [areas, setAreas] = useState<{ area_name: string; grievance_count: number }[]>([]);
  const [dups, setDups] = useState<
    { id: string; source_public_reference: string | null; candidate_public_reference: string | null; combined_score: number }[]
  >([]);
  const [perms, setPerms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ permissions: string[] }>("/api/v1/officer/dashboard"),
      apiRequest<{ items: { area_name: string; grievance_count: number }[] }>("/api/v1/officer/map-summary"),
      apiRequest<{ items: { id: string; source_public_reference: string | null; candidate_public_reference: string | null; combined_score: number }[] }>("/api/v1/officer/duplicate-candidates"),
    ])
      .then(([dash, m, d]) => {
        setPerms(dash.data?.permissions ?? []);
        setAreas(m.data?.items ?? []);
        setDups(d.data?.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Restricted to lead admins."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminWorkspaceShell
      title="Privacy-Safe Area Summary & Duplicates"
      subtitle="Aggregated jurisdiction counts (no private citizen coordinates or identities)."
      permissions={perms}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      ) : loading ? (
        <SkeletonCard />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-lg font-bold">Aggregated Counts by Area</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {areas.map((a) => (
                <li key={a.area_name} className="flex items-center justify-between rounded-xl border px-3 py-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <span>{a.area_name}</span>
                  <span className="tabular-nums font-bold" style={{ color: "var(--jm-primary)" }}>
                    {a.grievance_count}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-lg font-bold">Duplicate Candidates ({dups.length})</h2>
            {dups.length === 0 ? (
              <p className="mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                No duplicate candidate links pending review.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {dups.map((d) => (
                  <li key={d.id} className="rounded-xl border p-3 tabular-nums" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <strong>{d.source_public_reference}</strong> ↔ <strong>{d.candidate_public_reference}</strong> (score {d.combined_score})
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AdminWorkspaceShell>
  );
}
