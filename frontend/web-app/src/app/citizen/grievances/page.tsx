"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileDown, Search } from "lucide-react";
import { ReceiptDownloadButtons } from "@/components/ui/ReceiptDownloadButtons";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import {
  exportGrievancesReport,
  fetchMyGrievances,
  type CitizenGrievanceRow,
  type ExportReportPayload,
} from "@/lib/citizenApi";

const STATUS_FILTERS = ["", "SUBMITTED", "IN_PROGRESS", "RESOLVED", "REJECTED", "CLOSED"];

/** CIT-12 My Grievances — search, status chips, multi-select Export Combined PDF report. */
export default function MyGrievancesPage() {
  const { showToast } = useAppUi();
  const [items, setItems] = useState<CitizenGrievanceRow[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [exportReport, setExportReport] = useState<ExportReportPayload | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setUnauth(false);
    try {
      const res = await fetchMyGrievances({ status: status || undefined, search: search || undefined, pageSize: 25 });
      setItems(res.data?.items ?? []);
    } catch {
      setUnauth(true);
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSelect = (ref: string) => {
    setSelected((prev) =>
      prev.includes(ref) ? prev.filter((item) => item !== ref) : [...prev, ref],
    );
  };

  if (unauth) {
    return (
      <PublicPageShell
        eyebrow="My Grievances"
        title="Sign in required"
        subtitle="Please sign in to browse and export your submitted grievances."
      >
        <Link
          href="/login?redirect=/citizen/grievances"
          className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          Citizen Login
        </Link>
      </PublicPageShell>
    );
  }

  return (
    <CitizenWorkspaceShell
      title={`Submitted Complaints (${items.length})`}
      subtitle="Filter, inspect progress, or export a combined privacy-safe PDF summary report."
    >
      {/* Filters & search */}
      <div
        className="space-y-3 rounded-2xl border p-4"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--jm-text-muted)" }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search grievances"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Grievance ID or title…"
              className="min-h-10 w-full rounded-xl border pl-9 pr-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </div>
          {selected.length > 0 && (
            <ActionButton
              size="sm"
              onAction={async () => {
                try {
                  const res = await exportGrievancesReport(selected);
                  setExportReport(res.data ?? null);
                  showToast("success", `Prepared report for ${selected.length} grievance(s).`);
                } catch (err) {
                  showToast(
                    "error",
                    err instanceof Error ? err.message : "Could not generate report.",
                  );
                  throw err;
                }
              }}
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span>Export Report ({selected.length})</span>
            </ActionButton>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((sf) => {
            const active = status === sf;
            return (
              <button
                key={sf || "ALL"}
                type="button"
                onClick={() => setStatus(sf)}
                className="rounded-full border px-3 py-1 text-xs font-bold transition-colors"
                style={{
                  backgroundColor: active ? "var(--jm-primary)" : "var(--jm-bg-cream)",
                  borderColor: active ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                  color: active ? "#ffffff" : "var(--jm-text-primary)",
                }}
              >
                {sf ? sf.replace(/_/g, " ") : "ALL"}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching grievances found."
          description="Try clearing your search or status filter."
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((row) => (
            <li
              key={row.public_reference}
              className="flex flex-wrap items-center gap-3 rounded-2xl border p-4"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <input
                type="checkbox"
                aria-label={`Select ${row.public_reference}`}
                checked={selected.includes(row.public_reference)}
                onChange={() => toggleSelect(row.public_reference)}
                className="h-4 w-4 shrink-0"
              />
              <Link
                href={`/citizen/grievances/${encodeURIComponent(row.public_reference)}`}
                className="min-w-0 flex-1"
              >
                <p className="truncate font-bold hover:underline">{row.title}</p>
                <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                  {row.public_reference} · {row.department_name}
                  {row.resolution_due_at
                    ? ` · SLA: ${new Date(row.resolution_due_at).toLocaleDateString()}`
                    : ""}
                </p>
              </Link>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
              >
                {row.status.replace(/_/g, " ")}
              </span>
            </li>
          ))}
        </ul>
      )}

      <ModalPortal
        open={Boolean(exportReport)}
        title="Combined Summary Report"
        onClose={() => setExportReport(null)}
        maxWidthClass="max-w-2xl"
      >
        {exportReport && (
          <div className="space-y-4 text-sm">
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              {exportReport.privacy_note}
            </p>
            <div className="space-y-2">
              {exportReport.items.map((item) => (
                <div
                  key={item.public_reference}
                  className="rounded-xl border p-3"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                >
                  <p className="tabular-nums font-bold">
                    {item.public_reference} — {item.title}
                  </p>
                  <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    {item.department_name} · {item.category_name} · {item.status}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2 print:hidden">
              <ActionButton variant="outline" onClick={() => setExportReport(null)}>
                Close
              </ActionButton>
              <ReceiptDownloadButtons
                data={{
                  filenameBase: `JanMitra-Combined-Report-${new Date().toISOString().slice(0, 10)}`,
                  heading: "Combined Grievance Report",
                  subheading: `JanMitra AI · ${exportReport.items.length} Grievance(s)`,
                  referenceId: `REPORT-${exportReport.items.length}-CASES`,
                  rows: [
                    { label: "Total Cases", value: String(exportReport.items.length) },
                    { label: "Generated On", value: new Date().toLocaleString() },
                  ],
                  items: exportReport.items.map((it) => ({
                    ref: it.public_reference,
                    title: it.title,
                    meta: `${it.department_name} · ${it.category_name} · ${it.status.replace(/_/g, " ")}`,
                  })),
                }}
              />
            </div>
          </div>
        )}
      </ModalPortal>
    </CitizenWorkspaceShell>
  );
}
