"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest } from "@/lib/apiClient";

interface QueueRow {
  public_reference: string;
  title: string;
  status: string;
  priority: string;
  sensitive: boolean;
  identity_hiding: boolean;
  department_name: string;
  resolution_due_at: string | null;
}

/** STF-03 Operational Grievance Queue — server-filtered, mobile card reflow. */
export default function LocalQueuePage() {
  const [items, setItems] = useState<QueueRow[]>([]);
  const [perms, setPerms] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (search) qs.set("search", search);
    Promise.all([
      apiRequest<{ permissions: string[] }>("/api/v1/officer/dashboard"),
      apiRequest<{ items: QueueRow[] }>(`/api/v1/officer/queue?${qs.toString()}`),
    ])
      .then(([dash, q]) => {
        setPerms(dash.data?.permissions ?? []);
        setItems(q.data?.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load queue."))
      .finally(() => setLoading(false));
  }, [status, search]);

  return (
    <AdminWorkspaceShell
      title="Grievance Queue"
      subtitle="Review, assign, clarify, and resolve cases within your scope."
      permissions={perms}
    >
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search queue"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ID or title…"
          className="min-h-10 min-w-[200px] flex-1 rounded-xl border px-3 text-sm"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-10 rounded-xl border px-3 text-sm font-semibold"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-strong)" }}
        >
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="PENDING_OFFICER_REVIEW">Pending Review</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      ) : loading ? (
        <SkeletonCard />
      ) : items.length === 0 ? (
        <EmptyState
          title="No grievances in your queue."
          description="Try adjusting your status or search filters."
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((row) => (
            <li key={row.public_reference}>
              <Link
                href={`/admin/local/grievances/${encodeURIComponent(row.public_reference)}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-4 transition-colors hover:bg-[#f4e9dc]"
                style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold">{row.title}</p>
                    {row.sensitive && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: "var(--jm-status-danger-bg)",
                          color: "var(--jm-status-danger)",
                        }}
                      >
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        <span>Sensitive</span>
                      </span>
                    )}
                  </div>
                  <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    {row.public_reference} · {row.department_name} · {row.priority}
                  </p>
                </div>
                <span
                  className="rounded-full px-3 py-0.5 text-[11px] font-bold"
                  style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                >
                  {row.status.replace(/_/g, " ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminWorkspaceShell>
  );
}
