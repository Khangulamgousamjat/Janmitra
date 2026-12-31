"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FilePlus2, FolderKanban, Mic, Phone } from "lucide-react";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import {
  fetchMyGrievances,
  type CitizenGrievanceRow,
  type CitizenGrievanceSummary,
} from "@/lib/citizenApi";

/** CIT-11 Citizen Dashboard — KPI summary & navigation live in the sticky sidebar! */
export default function CitizenDashboardPage() {
  const router = useRouter();
  const { lastLogoutEventAt } = useAppUi();
  const mountLogoutAtRef = useRef<number | null>(lastLogoutEventAt);
  const [summary, setSummary] = useState<CitizenGrievanceSummary | null>(null);
  const [recent, setRecent] = useState<CitizenGrievanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetchMyGrievances({ page: 1, pageSize: 10 })
      .then((res) => {
        setSummary(res.data?.summary ?? null);
        setRecent(res.data?.items ?? []);
      })
      .catch(() => setUnauth(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (lastLogoutEventAt === null || lastLogoutEventAt === mountLogoutAtRef.current) return;
    setSummary(null);
    setRecent([]);
    setUnauth(true);
    router.replace("/login");
  }, [lastLogoutEventAt, router]);

  if (loading) {
    return (
      <CitizenWorkspaceShell
        title="Your Grievance Workspace"
        subtitle="Track status, manage drafts, and monitor official SLA deadlines."
      >
        <SkeletonCard />
        <SkeletonCard />
      </CitizenWorkspaceShell>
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
            Please sign in to view your full grievance history and live summary.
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

  return (
    <CitizenWorkspaceShell
      title="Your Grievance Workspace"
      subtitle="All counts, navigation, drafts, and account security live in the sidebar."
      summary={summary}
    >
      {/* Compact Welcome Action Bar + Direct AI Voice Call Entry */}
      <section
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5"
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: "var(--jm-primary)",
          boxShadow: "var(--jm-shadow-sm)",
        }}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: "#0f7a53" }}
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-lg font-bold">Welcome back — Talk or Chat with AI</p>
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              Start a hands-free Voice Call or AI Chat in EN, Hindi, Marathi, or Hinglish. Your complaint links automatically to My Grievances — no need to repeat email or mobile!
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/citizen/chat"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 text-xs font-extrabold text-white shadow-sm transition-opacity hover:opacity-95"
            style={{ backgroundColor: "#0f7a53" }}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI Voice Call &amp; Chat</span>
          </Link>
          <Link
            href="/submit"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-5 text-xs font-bold text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>File Form</span>
          </Link>
          <Link
            href="/citizen/grievances"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold hover:bg-[#f4e9dc]"
            style={{ borderColor: "var(--jm-border-strong)" }}
          >
            <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Grievances</span>
          </Link>
        </div>
      </section>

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
    </CitizenWorkspaceShell>
  );
}
