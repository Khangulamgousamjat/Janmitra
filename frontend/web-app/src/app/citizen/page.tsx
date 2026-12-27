"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FilePlus2, FileText, FolderKanban, LogOut, ShieldCheck } from "lucide-react";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { logoutAccount } from "@/lib/authApi";
import {
  fetchMyGrievances,
  type CitizenGrievanceRow,
  type CitizenGrievanceSummary,
} from "@/lib/citizenApi";
import { broadcastLogout } from "@/lib/logoutChannel";

/** CIT-11 Citizen Dashboard — 5 KPI summary cards + recent grievances + quick actions. */
export default function CitizenDashboardPage() {
  const router = useRouter();
  const { showToast, lastLogoutEventAt } = useAppUi();
  const [summary, setSummary] = useState<CitizenGrievanceSummary | null>(null);
  const [recent, setRecent] = useState<CitizenGrievanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetchMyGrievances({ page: 1, pageSize: 5 })
      .then((res) => {
        setSummary(res.data?.summary ?? null);
        setRecent(res.data?.items ?? []);
      })
      .catch(() => setUnauth(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (lastLogoutEventAt === null) return;
    setSummary(null);
    setRecent([]);
    setUnauth(true);
    router.replace("/login");
  }, [lastLogoutEventAt, router]);

  const handleCitizenSignOut = async () => {
    try {
      await logoutAccount();
      broadcastLogout("citizen");
      showToast("success", "Signed out.");
      router.replace("/login");
    } catch {
      showToast("error", "Could not sign out right now.");
    }
  };

  if (loading) {
    return (
      <PublicPageShell
        eyebrow="Citizen Dashboard"
        title="Your Grievance Workspace"
        subtitle="Track status, manage drafts, and monitor official SLA deadlines."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </PublicPageShell>
    );
  }

  if (unauth || !summary) {
    return (
      <PublicPageShell
        eyebrow="Citizen Dashboard"
        title="Sign in to access your dashboard"
        subtitle="Or track a single complaint anytime by Grievance ID without logging in."
      >
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            Please sign in to view your full grievance history and KPI summary.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/login?redirect=/citizen"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              Citizen Login
            </Link>
            <Link
              href="/track"
              className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              Track by ID
            </Link>
          </div>
        </div>
      </PublicPageShell>
    );
  }

  const kpis = [
    { label: "Total", value: summary.total },
    { label: "Pending", value: summary.pending },
    { label: "In Progress", value: summary.in_progress },
    { label: "Resolved", value: summary.resolved },
    { label: "Rejected", value: summary.rejected },
  ];

  return (
    <PublicPageShell
      eyebrow="Citizen Dashboard"
      title="Your Grievance Workspace"
      subtitle="Monitor progress, deadlines, drafts, and account security in one place."
    >
      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border p-4 text-center"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
          >
            <p className="tabular-nums font-display text-2xl font-extrabold" style={{ color: "var(--jm-primary)" }}>
              {kpi.value}
            </p>
            <p className="mt-1 text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
              {kpi.label}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          href="/profile/security"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold hover:bg-[#f4e9dc]"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
          <span>Security &amp; Password</span>
        </Link>
        <ActionButton variant="outline" onAction={handleCitizenSignOut}>
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </ActionButton>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { href: "/submit", label: "File Grievance", icon: FilePlus2 },
          { href: "/citizen/grievances", label: "My Grievances", icon: FolderKanban },
          { href: "/citizen/drafts", label: "Saved Drafts", icon: FileText },
          { href: "/citizen/profile", label: "Profile & Link", icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-2.5 rounded-2xl border p-4 text-sm font-bold transition-colors hover:bg-[#f4e9dc]"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <Icon className="h-5 w-5 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Recent Grievances */}
      <section
        className="rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Recent Grievances</h2>
          <Link
            href="/citizen/grievances"
            className="inline-flex items-center gap-1 text-xs font-bold underline"
            style={{ color: "var(--jm-primary)" }}
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <EmptyState
            title="No grievances submitted yet."
            description="Submit your first complaint using text, voice, or media evidence."
          />
        ) : (
          <ul className="space-y-2.5">
            {recent.map((row) => (
              <li key={row.public_reference}>
                <Link
                  href={`/citizen/grievances/${encodeURIComponent(row.public_reference)}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-[#f4e9dc]"
                  style={{ borderColor: "var(--jm-border-subtle)" }}
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{row.title}</p>
                    <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                      {row.public_reference} · {row.department_name}
                    </p>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                  >
                    {row.status.replace(/_/g, " ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PublicPageShell>
  );
}
