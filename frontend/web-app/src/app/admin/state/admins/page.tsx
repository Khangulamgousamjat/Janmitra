"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface LocalAdminRow {
  id: string;
  display_name: string;
  email: string | null;
  account_status: string;
  is_lead?: boolean;
}

/** Scoped District / Municipal Admin Management (State Admin cannot touch Main Admin). */
export default function StateLocalAdminsPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [items, setItems] = useState<LocalAdminRow[]>([]);
  const [perms, setPerms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLead, setIsLead] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ov, list] = await Promise.all([
        apiRequest<{ permissions: string[] }>("/api/v1/admin/state/overview"),
        apiRequest<{ items: LocalAdminRow[] }>("/api/v1/admin/state/local-admins"),
      ]);
      setPerms(ov.data?.permissions ?? []);
      setItems(list.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "State Admin access required.");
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
      title="District / Municipal Admin Accounts"
      subtitle="Create and manage scoped local worker & lead admin accounts."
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
            <h2 className="font-display text-base font-bold">Create Local Admin Account</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Official email" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
            </div>
            <PasswordInput label="Initial Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={isLead} onChange={(e) => setIsLead(e.target.checked)} />
                <span>Grant Lead / Admin flags (assign, approve rejection, scope stats)</span>
              </label>
              <ActionButton
                disabled={name.trim().length < 2 || email.trim().length < 3 || password.length < 8}
                onAction={async () => {
                  try {
                    await apiRequest("/api/v1/admin/state/local-admins", {
                      method: "POST",
                      csrfToken: readCsrfCookie(),
                      body: { display_name: name, email, password, is_lead: isLead },
                    });
                    setName("");
                    setEmail("");
                    setPassword("");
                    setIsLead(false);
                    showToast("success", "Local admin account created.");
                    await load();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Could not create account.");
                    throw err;
                  }
                }}
              >
                Create Account
              </ActionButton>
            </div>
          </section>

          <ul className="space-y-2.5">
            {items.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold">{u.display_name}</p>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: u.is_lead ? "var(--jm-bg-almond)" : "var(--jm-surface-muted, var(--jm-bg-almond))",
                        color: u.is_lead ? "var(--jm-primary)" : "var(--jm-text-muted)",
                      }}
                    >
                      {u.is_lead ? "LEAD ADMIN" : "FIELD WORKER"}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>{u.email} · {u.account_status}</p>
                </div>
                <ActionButton
                  variant={u.account_status === "ACTIVE" ? "danger" : "outline"}
                  size="sm"
                  onAction={async () => {
                    const next = u.account_status === "ACTIVE" ? "BLOCKED" : "ACTIVE";
                    try {
                      await apiRequest(`/api/v1/admin/state/local-admins/${encodeURIComponent(u.id)}/status`, {
                        method: "PATCH",
                        csrfToken: readCsrfCookie(),
                        body: { account_status: next },
                      });
                      showToast("success", `Account marked ${next}.`);
                      await load();
                    } catch (err) {
                      showToast("error", err instanceof Error ? err.message : "Could not update account status.");
                    }
                  }}
                >
                  {u.account_status === "ACTIVE" ? "Block" : "Activate"}
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
