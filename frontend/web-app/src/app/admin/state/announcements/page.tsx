"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Megaphone, Pin, Trash2 } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ApiClientError, apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface AnnouncementRow {
  id: string;
  message_en: string;
  message_hi: string | null;
  message_mr: string | null;
  link_url: string | null;
  is_pinned: boolean;
  is_active: boolean;
  display_order: number;
  version: number;
}

/**
 * Self-Service Updates Ticker Manager (APR-050):
 * Writable ONLY by state_admin & developer_main_admin!
 * Updates reflect immediately on CIT-01 public ticker without redeploying web or app.
 */
export default function AnnouncementsManagerPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [perms, setPerms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [msgEn, setMsgEn] = useState("");
  const [msgHi, setMsgHi] = useState("");
  const [msgMr, setMsgMr] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [pinned, setPinned] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [ov, list] = await Promise.all([
        apiRequest<{ permissions: string[] }>("/api/v1/admin/state/overview"),
        apiRequest<{ items: AnnouncementRow[] }>("/api/v1/admin/announcements"),
      ]);
      setPerms(ov.data?.permissions ?? []);
      setItems(list.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restricted to State Admin / Main Admin.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  return (
    <AdminWorkspaceShell
      title="Updates Ticker Manager (APR-050)"
      subtitle="Changes publish live to the scrolling updates bar across Web & Mobile."
      permissions={perms}
      navItems={STATE_NAV_ITEMS}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : loading ? (
        <SkeletonCard />
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
            <h2 className="font-display inline-flex items-center gap-2 text-base font-bold">
              <Megaphone className="h-4 w-4" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
              <span>Publish New Ticker Update</span>
            </h2>
            <div className="grid gap-3">
              <input
                type="text"
                aria-label="Update message English"
                value={msgEn}
                onChange={(e) => setMsgEn(e.target.value)}
                placeholder="English update message (required)…"
                className="min-h-10 rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={msgHi}
                  onChange={(e) => setMsgHi(e.target.value)}
                  placeholder="हिंदी संदेश (optional)"
                  className="min-h-10 rounded-xl border px-3 text-sm"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
                <input
                  type="text"
                  value={msgMr}
                  onChange={(e) => setMsgMr(e.target.value)}
                  placeholder="मराठी संदेश (optional)"
                  className="min-h-10 rounded-xl border px-3 text-sm"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="Optional link (/help or https://...)"
                  className="min-h-10 min-w-[200px] flex-1 rounded-xl border px-3 text-sm"
                  style={{ borderColor: "var(--jm-border-strong)" }}
                />
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
                  <span>Pin to front</span>
                </label>
                <ActionButton
                  disabled={msgEn.trim().length < 5}
                  onAction={async () => {
                    try {
                      await apiRequest("/api/v1/admin/announcements", {
                        method: "POST",
                        csrfToken: readCsrfCookie(),
                        body: {
                          message_en: msgEn,
                          message_hi: msgHi || null,
                          message_mr: msgMr || null,
                          link_url: linkUrl || null,
                          is_pinned: pinned,
                          is_active: true,
                        },
                      });
                      setMsgEn("");
                      setMsgHi("");
                      setMsgMr("");
                      setLinkUrl("");
                      setPinned(false);
                      showToast("success", "Ticker update published.");
                      await load();
                    } catch (err) {
                      showToast("error", err instanceof Error ? err.message : "Could not publish.");
                      throw err;
                    }
                  }}
                >
                  Publish Update
                </ActionButton>
              </div>
            </div>
          </section>

          <ul className="space-y-2.5">
            {items.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {row.is_pinned && <Pin className="h-3.5 w-3.5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />}
                    <p className="text-sm font-bold">{row.message_en}</p>
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: row.is_active ? "var(--jm-status-ok-bg)" : "var(--jm-bg-almond)", color: row.is_active ? "var(--jm-status-ok)" : "var(--jm-text-muted)" }}>
                      {row.is_active ? "LIVE" : "HIDDEN"}
                    </span>
                  </div>
                  {row.message_hi && <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>{row.message_hi}</p>}
                  {row.message_mr && <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>{row.message_mr}</p>}
                  {row.link_url && <p className="mt-0.5 text-[11px] font-medium" style={{ color: "var(--jm-primary)" }}>{row.link_url}</p>}
                </div>

                <div className="flex gap-2">
                  <ActionButton
                    variant="outline"
                    size="sm"
                    onAction={async () => {
                      try {
                        await apiRequest(`/api/v1/admin/announcements/${encodeURIComponent(row.id)}`, {
                          method: "PATCH",
                          csrfToken: readCsrfCookie(),
                          body: { is_active: !row.is_active, expected_version: row.version },
                        });
                        showToast("success", row.is_active ? "Hidden from ticker." : "Published live.");
                        await load();
                      } catch (err) {
                        showToast("error", err instanceof Error ? err.message : "Could not update ticker item.");
                        if (err instanceof ApiClientError && err.statusCode === 409) {
                          await load();
                        }
                      }
                    }}
                  >
                    {row.is_active ? "Hide" : "Activate"}
                  </ActionButton>
                  {confirmDeleteId === row.id ? (
                    <>
                      <ActionButton
                        variant="danger"
                        size="sm"
                        onAction={async () => {
                          try {
                            await apiRequest(`/api/v1/admin/announcements/${encodeURIComponent(row.id)}`, {
                              method: "DELETE",
                              csrfToken: readCsrfCookie(),
                            });
                            setConfirmDeleteId(null);
                            showToast("success", "Update deleted.");
                            await load();
                          } catch (err) {
                            showToast("error", err instanceof Error ? err.message : "Could not delete ticker item.");
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Confirm Delete</span>
                      </ActionButton>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(row.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"
                      style={{ borderColor: "var(--jm-status-danger)", color: "var(--jm-status-danger)" }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
