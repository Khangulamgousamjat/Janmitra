"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Trash2 } from "lucide-react";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { EmptyState, SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import {
  deleteDraftById,
  listCitizenDrafts,
  type CitizenDraftListItem,
} from "@/lib/intakeApi";

/** CIT-14 Saved Drafts (Logged-In Citizens Only — zero tokens/OTPs stored). */
export default function CitizenDraftsPage() {
  const { showToast } = useAppUi();
  const [items, setItems] = useState<CitizenDraftListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setUnauth(false);
    try {
      const res = await listCitizenDrafts();
      setItems(res.data?.items ?? []);
    } catch {
      setUnauth(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <PublicPageShell
        eyebrow="Saved Drafts"
        title="Your Complaint Drafts"
        subtitle="Drafts do not start an SLA timer or generate a Grievance ID."
      >
        <SkeletonCard />
      </PublicPageShell>
    );
  }

  if (unauth) {
    return (
      <PublicPageShell
        eyebrow="Saved Drafts"
        title="Sign in to view saved drafts"
        subtitle="Guests submit directly without saving persistent server drafts."
      >
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            Sign in as a registered citizen to manage saved drafts, or file right away as a Guest.
          </p>
          <div className="flex gap-2">
            <Link
              href="/login?redirect=/citizen/drafts"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              Citizen Login
            </Link>
            <Link
              href="/submit/guest"
              className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              Submit as Guest
            </Link>
          </div>
        </div>
      </PublicPageShell>
    );
  }

  return (
    <CitizenWorkspaceShell
      title={`Your Drafts (${items.length})`}
      subtitle="No Grievance ID or SLA starts until you accept all declarations and submit."
    >
      <div className="flex justify-end">
        <Link
          href="/submit"
          className="inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          New Grievance
        </Link>
      </div>
      {items.length === 0 ? (
        <EmptyState
          title="No saved drafts yet."
          description="Start a new grievance complaint anytime — you can save before submitting."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                <div>
                  <p className="font-bold">
                    {String(d.payload.title || "Untitled draft")}
                  </p>
                  <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                    Updated {new Date(d.updated_at).toLocaleString()} · {d.locale.toUpperCase()}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/submit?draftId=${encodeURIComponent(d.id)}`}
                  className="inline-flex min-h-9 items-center rounded-full border px-4 text-xs font-bold hover:bg-[#f4e9dc]"
                  style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
                >
                  Resume
                </Link>
                <ActionButton
                  variant="danger"
                  size="sm"
                  onAction={async () => {
                    await deleteDraftById(d.id);
                    showToast("success", "Draft deleted.");
                    await load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </CitizenWorkspaceShell>
  );
}
