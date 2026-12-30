"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatRoleLabel } from "@/lib/formatLabels";
import { isStaffRole } from "@/lib/safeRedirect";

interface RbacPayload {
  roles: { code: string; name: string; permissions: string[] }[];
  permissions: { code: string; resource: string; description: string }[];
  overrides: {
    id: string;
    user_id: string;
    user_name: string;
    user_email: string;
    permission_code: string;
    granted: boolean;
    reason: string;
  }[];
}

interface UserOption {
  id: string;
  display_name: string;
  email: string | null;
  role_code: string;
}

/** SA-03 RBAC & Permission Flags Manager. */
export default function MainRbacPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [data, setData] = useState<RbacPayload | null>(null);
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [perms, setPerms] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [userId, setUserId] = useState("");
  const [permCode, setPermCode] = useState("grievance.assign");
  const [granted, setGranted] = useState(true);
  const [reason, setReason] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [ov, rbac, users] = await Promise.all([
        apiRequest<{ permissions: string[] }>("/api/v1/admin/main/overview"),
        apiRequest<RbacPayload>("/api/v1/admin/main/rbac"),
        apiRequest<{ items: UserOption[] }>("/api/v1/admin/main/users"),
      ]);
      setPerms(ov.data?.permissions ?? []);
      setData(rbac.data ?? null);
      setUserOptions((users.data?.items ?? []).filter((u) => u.role_code !== "developer_main_admin"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  return (
    <AdminWorkspaceShell
      title="RBAC & Permission Flags (SA-03)"
      subtitle="Canonical 4-role permission matrix and audited per-user overrides. Self-escalation is blocked."
      permissions={perms}
      navItems={MAIN_NAV_ITEMS}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
            <h2 className="font-display text-base font-bold">Grant / Revoke User Permission Override</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                aria-label="Target user"
                className="min-h-10 rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}
              >
                <option value="">Select user…</option>
                {userOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_name} ({formatRoleLabel(u.role_code)})
                  </option>
                ))}
              </select>
              <select value={permCode} onChange={(e) => setPermCode(e.target.value)} aria-label="Permission code" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}>
                {data.permissions.map((p) => (
                  <option key={p.code} value={p.code}>{p.code}</option>
                ))}
              </select>
              <select value={granted ? "grant" : "revoke"} onChange={(e) => setGranted(e.target.value === "grant")} aria-label="Override action" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}>
                <option value="grant">Grant flag</option>
                <option value="revoke">Revoke flag</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Audit reason (min 5 chars)…" className="min-h-10 min-w-[220px] flex-1 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
              <ActionButton
                disabled={userId.trim().length < 10 || reason.trim().length < 5}
                onAction={async () => {
                  try {
                    await apiRequest("/api/v1/admin/main/rbac/overrides", {
                      method: "POST",
                      csrfToken: readCsrfCookie(),
                      body: { user_id: userId.trim(), permission_code: permCode, granted, reason: reason.trim() },
                    });
                    setReason("");
                    showToast("success", "Permission override saved.");
                    await load();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Could not save override.");
                  }
                }}
              >
                Save Override
              </ActionButton>
            </div>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-base font-bold">Canonical Role Matrix</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <th className="py-2 pr-3 font-bold">Permission</th>
                    {data.roles.map((r) => (
                      <th key={r.code} className="px-2 py-2 text-center font-bold">{r.code}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.permissions.map((p) => (
                    <tr key={p.code} className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                      <td className="py-2 pr-3 font-mono font-semibold">{p.code}</td>
                      {data.roles.map((r) => (
                        <td key={r.code} className="px-2 py-2 text-center font-bold" style={{ color: r.permissions.includes(p.code) ? "var(--jm-status-ok)" : "var(--jm-text-muted)" }}>
                          {r.permissions.includes(p.code) ? "✓" : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-base font-bold">Active User Overrides ({data.overrides.length})</h2>
            {data.overrides.length === 0 ? (
              <p className="mt-2 text-xs" style={{ color: "var(--jm-text-muted)" }}>No per-user overrides set.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {data.overrides.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <div>
                      <p className="font-bold">{o.user_name} · <span className="font-mono">{o.permission_code}</span> ({o.granted ? "GRANTED" : "REVOKED"})</p>
                      <p style={{ color: "var(--jm-text-muted)" }}>{o.user_email} · {o.reason}</p>
                    </div>
                    <div className="flex gap-2">
                      {confirmRemoveId === o.id ? (
                        <>
                          <ActionButton
                            variant="danger"
                            size="sm"
                            onAction={async () => {
                              try {
                                await apiRequest(`/api/v1/admin/main/rbac/overrides/${encodeURIComponent(o.id)}`, {
                                  method: "DELETE",
                                  csrfToken: readCsrfCookie(),
                                });
                                setConfirmRemoveId(null);
                                showToast("success", "Override removed.");
                                await load();
                              } catch (err) {
                                showToast("error", err instanceof Error ? err.message : "Could not remove override.");
                              }
                            }}
                          >
                            Confirm
                          </ActionButton>
                          <button type="button" onClick={() => setConfirmRemoveId(null)} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold" style={{ borderColor: "var(--jm-border-strong)" }}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setConfirmRemoveId(o.id)} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold" style={{ borderColor: "var(--jm-status-danger)", color: "var(--jm-status-danger)" }}>
                          Remove
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
