"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Copy,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatStatusLabel } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface DirectoryRow {
  public_reference: string;
  title: string;
  status: string;
  priority: string;
  sensitive: boolean;
  identity_hiding: boolean;
  auto_close_blocked?: boolean;
  department_name: string;
  resolution_due_at: string | null;
  sla_state?: string | null;
  breach_risk_forecast?: string | null;
  active_escalations_count?: number;
  has_sla_alert?: boolean;
  ai_summary?: string | null;
  sentiment?: string | null;
  ai_confidence?: number | null;
  policy_gate_decision?: string | null;
  rag_cases_count?: number;
  holistic_priority_score?: number | null;
  holistic_priority_level?: string | null;
  duplicate_candidates_count?: number;
  incident_reference?: string | null;
  incident_linked_count?: number;
}

interface GrievanceDirectoryPageProps {
  title?: string;
  subtitle?: string;
}

/**
 * Full searchable & filterable Grievance ID Directory for Admin Panels.
 * Powers /admin/local/grievances, /admin/local/grievance (singular alias), and /admin/local/queue.
 */
export function GrievanceDirectoryPage({
  title = "Complaints & Cases",
  subtitle = "Browse all available Grievance IDs, search by ID or problem text, filter by status, priority, or department, and open any case.",
}: GrievanceDirectoryPageProps) {
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);

  const [items, setItems] = useState<DirectoryRow[]>(
    () =>
      peekApiCache<{ items: DirectoryRow[] }>("/api/v1/officer/queue?page_size=50")?.data?.items ??
      [],
  );
  const perms = sessionPreview?.permissions ?? [];
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [chip, setChip] = useState<"" | "sensitive" | "sla" | "dup" | "reopened">("");
  const [loading, setLoading] = useState(
    () => !peekApiCache<{ items: DirectoryRow[] }>("/api/v1/officer/queue?page_size=50"),
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadDirectory = useCallback(
    async (isManualRefresh = false) => {
      if (!isVerifiedStaff) return;
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("page_size", "50");
        if (status) qs.set("status", status);
        if (priority) qs.set("priority", priority);
        if (debouncedSearch) qs.set("search", debouncedSearch);
        if (chip === "sensitive") qs.set("sensitive_only", "true");
        if (chip === "sla") qs.set("sla_alert_only", "true");
        if (chip === "dup") qs.set("duplicate_only", "true");
        if (chip === "reopened") qs.set("reopened_only", "true");

        const path = `/api/v1/officer/queue?${qs.toString()}`;
        const cached = peekApiCache<{ items: DirectoryRow[] }>(path)?.data;
        if (cached && !isManualRefresh) {
          setItems(cached.items ?? []);
          setLoading(false);
        }
        const q = await apiRequest<{ items: DirectoryRow[] }>(path, {
          cacheTtlMs: isManualRefresh ? 0 : 15_000,
        });
        setItems(q.data?.items ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load grievances.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isVerifiedStaff, status, priority, debouncedSearch, chip],
  );

  useEffect(() => {
    void loadDirectory(false);
  }, [loadDirectory]);

  const departmentOptions = useMemo(() => {
    return Array.from(
      new Set(items.map((r) => r.department_name).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const visibleItems = useMemo(() => {
    if (!departmentFilter) return items;
    return items.filter((r) => r.department_name === departmentFilter);
  }, [items, departmentFilter]);

  const hasFilters = Boolean(search || status || priority || departmentFilter || chip);

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setPriority("");
    setDepartmentFilter("");
    setChip("");
  };

  return (
    <AdminWorkspaceShell title={title} subtitle={subtitle} permissions={perms}>
      {/* Search & Filters Card */}
      <section
        className="space-y-3 rounded-2xl border p-4"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-border-subtle)",
          boxShadow: "var(--jm-shadow-sm)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[230px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--jm-primary)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search by Grievance ID or problem"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Grievance ID (GRV-...) or problem / department…"
              className="min-h-10 w-full rounded-xl border bg-white pl-9 pr-3 text-sm font-medium outline-none focus:border-[var(--jm-primary)]"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-10 rounded-xl border bg-white px-3 text-sm font-semibold"
            style={{ borderColor: "var(--jm-border-strong)" }}
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="PENDING_OFFICER_REVIEW">Pending Review</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="REOPENED">Reopened (Disputed)</option>
            <option value="REJECTED">Rejected</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="min-h-10 rounded-xl border bg-white px-3 text-sm font-semibold"
            style={{ borderColor: "var(--jm-border-strong)" }}
          >
            <option value="">All Priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          {departmentOptions.length > 1 && (
            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="min-h-10 rounded-xl border bg-white px-3 text-sm font-semibold"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              <option value="">All Departments</option>
              {departmentOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["", "All"],
                ["sensitive", "Sensitive / Protected"],
                ["sla", "SLA / Escalation Alerts"],
                ["dup", "Duplicate Groups"],
                ["reopened", "Disputed / Reopened"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setChip(val)}
                className="inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors"
                style={{
                  backgroundColor: chip === val ? "var(--jm-primary)" : "var(--jm-bg-cream)",
                  borderColor: chip === val ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                  color: chip === val ? "#fff" : "var(--jm-text-primary)",
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold tabular-nums" style={{ color: "var(--jm-text-muted)" }}>
              {visibleItems.length} case{visibleItems.length === 1 ? "" : "s"}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border bg-white px-3 text-xs font-bold hover:bg-[#f4e9dc]"
                style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-text-secondary)" }}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadDirectory(true)}
              disabled={refreshing}
              className="inline-flex min-h-8 items-center gap-1 rounded-full border bg-white px-3 text-xs font-bold hover:bg-[#f4e9dc] disabled:opacity-60"
              style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </section>

      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      ) : loading ? (
        <SkeletonCard />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title="No grievances match your search or filters."
          description="Try clearing the search text, priority, department, or status filters to see all available IDs."
        />
      ) : (
        <ul className="space-y-3">
          {visibleItems.map((row) => (
            <li key={row.public_reference}>
              <Link
                href={`/admin/local/grievances/${encodeURIComponent(row.public_reference)}`}
                className="group block space-y-2.5 rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--jm-primary)] hover:shadow-sm"
                style={{
                  backgroundColor: "var(--jm-surface)",
                  borderColor: row.has_sla_alert ? "var(--jm-status-danger)" : "var(--jm-border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-full px-2.5 py-0.5 font-mono text-xs font-extrabold"
                        style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                      >
                        {row.public_reference}
                      </span>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor:
                            row.status === "RESOLVED" || row.status === "CLOSED"
                              ? "var(--jm-status-ok-bg)"
                              : row.status === "REOPENED" || row.status === "REJECTED"
                                ? "var(--jm-status-danger-bg)"
                                : "var(--jm-bg-cream)",
                          color:
                            row.status === "RESOLVED" || row.status === "CLOSED"
                              ? "var(--jm-status-ok)"
                              : row.status === "REOPENED" || row.status === "REJECTED"
                                ? "var(--jm-status-danger)"
                                : "var(--jm-text-primary)",
                        }}
                      >
                        {formatStatusLabel(row.status)}
                      </span>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          borderColor:
                            row.priority === "CRITICAL" || row.priority === "HIGH"
                              ? "var(--jm-status-danger)"
                              : "var(--jm-border-subtle)",
                          color:
                            row.priority === "CRITICAL" || row.priority === "HIGH"
                              ? "var(--jm-status-danger)"
                              : "var(--jm-text-muted)",
                        }}
                      >
                        {formatStatusLabel(row.priority)}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold leading-snug" style={{ color: "var(--jm-text-primary)" }}>
                      {row.title}
                    </p>
                    <p className="text-xs font-medium" style={{ color: "var(--jm-text-muted)" }}>
                      {row.department_name}
                      {row.resolution_due_at
                        ? ` · SLA Due: ${new Date(row.resolution_due_at).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>

                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border bg-white px-3 py-1 text-xs font-bold transition-colors group-hover:bg-[var(--jm-primary)] group-hover:text-white"
                    style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
                  >
                    <span>Open Case</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>

                {row.ai_summary && (
                  <p className="line-clamp-2 text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
                    {row.ai_summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  {row.sensitive && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                      style={{ backgroundColor: "var(--jm-status-danger-bg)", color: "var(--jm-status-danger)" }}
                    >
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      <span>Sensitive</span>
                    </span>
                  )}
                  {row.has_sla_alert && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                      style={{ backgroundColor: "var(--jm-status-warn-bg)", color: "var(--jm-status-warn)" }}
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>SLA / Escalation Alert</span>
                    </span>
                  )}
                  {(row.duplicate_candidates_count ?? 0) > 0 && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
                      style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>{row.duplicate_candidates_count} similar case(s)</span>
                    </span>
                  )}
                  {typeof row.ai_confidence === "number" && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5"
                      style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-muted)" }}
                    >
                      <Sparkles className="h-3 w-3" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                      <span>AI {Math.round(row.ai_confidence * 100)}%</span>
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminWorkspaceShell>
  );
}
