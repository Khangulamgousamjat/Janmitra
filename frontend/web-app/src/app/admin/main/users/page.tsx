"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface ManagedUser {
  id: string;
  display_name: string;
  email: string | null;
  role_code: string;
  account_status: string;
  email_verified: boolean;
  override_count: number;
}

interface HistoryPayload {
  audit_events: { id: string; action: string; reason: string | null; outcome: string; occurred_at: string }[];
  security_events: { id: string; event_type: string; severity: string; occurred_at: string }[];
}

/** SA-02 Global Account & Role Governance. */
export default function MainUsersPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [users, setUsers] = useState<ManagedUser[]>(
    () => peekApiCache<{ items: ManagedUser[] }>("/api/v1/admin/main/users?")?.data?.items ?? [],
  );
  const [loading, setLoading] = useState<boolean>(
    () => !peekApiCache<{ items: ManagedUser[] }>("/api/v1/admin/main/users?"),
  );
  const perms = sessionPreview?.permissions ?? [];
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("role");
    const allowed = new Set([
      "citizen",
      "district_municipal_admin",
      "state_admin",
      "developer_main_admin",
    ]);
    if (requested && allowed.has(requested)) {
      setRoleFilter(requested);
    }
  }, []);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPayload | null>(null);

  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);
  const [roleEditFor, setRoleEditFor] = useState<string | null>(null);
  const [targetRole, setTargetRole] = useState("district_municipal_admin");
  const [roleReason, setRoleReason] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleCode, setRoleCode] = useState("state_admin");
  const [isLead, setIsLead] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (roleFilter !== "all") qs.set("role", roleFilter);
      if (debouncedSearch) qs.set("q", debouncedSearch);
      const url = `/api/v1/admin/main/users?${qs.toString()}`;
      const cached = peekApiCache<{ items: ManagedUser[] }>(url)?.data;
      if (cached) {
        setUsers(cached.items ?? []);
        setLoading(false);
      }
      const list = await apiRequest<{ items: ManagedUser[] }>(url, { cacheTtlMs: 15_000 });
      setUsers(list.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    } finally {
      setLoading(false);
    }
  }, [roleFilter, debouncedSearch]);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  const loadHistory = async (uid: string) => {
    try {
      const res = await apiRequest<HistoryPayload>(`/api/v1/admin/main/users/${encodeURIComponent(uid)}/history`);
      setHistoryFor(uid);
      setHistory(res.data ?? null);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Could not load account history.");
    }
  };

  return (
    <AdminWorkspaceShell
      title="Global Accounts & Role Governance (SA-02)"
      subtitle="Provision, reassign, block, or inspect any Citizen, Local Admin, or State Admin account."
      permissions={perms}
      navItems={MAIN_NAV_ITEMS}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : loading ? (
        <SkeletonCard />
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
            <h2 className="font-display text-base font-bold">Provision New Account</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
              <select value={roleCode} onChange={(e) => setRoleCode(e.target.value)} aria-label="Account role" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}>
                <option value="state_admin">State Admin</option>
                <option value="district_municipal_admin">District / Municipal Admin</option>
                <option value="citizen">Citizen</option>
              </select>
            </div>
            <PasswordInput label="Initial Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {roleCode === "district_municipal_admin" ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={isLead} onChange={(e) => setIsLead(e.target.checked)} />
                  <span>Grant Lead Admin preset flags</span>
                </label>
              ) : (
                <span className="text-xs" style={{ color: "var(--jm-text-muted)" }}>All account creation actions are immutably audited.</span>
              )}
              <ActionButton
                disabled={name.trim().length < 2 || email.trim().length < 3 || password.length < 8}
                onAction={async () => {
                  try {
                    await apiRequest("/api/v1/admin/main/users", {
                      method: "POST",
                      csrfToken: readCsrfCookie(),
                      body: { display_name: name, email, password, role_code: roleCode, is_lead: isLead },
                    });
                    setName("");
                    setEmail("");
                    setPassword("");
                    setIsLead(false);
                    showToast("success", "Managed account created.");
                    await load();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Could not create account.");
                  }
                }}
              >
                Create Account
              </ActionButton>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              className="min-h-10 min-w-[200px] flex-1 rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}
            />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}>
              <option value="all">All roles</option>
              <option value="citizen">Citizen</option>
              <option value="district_municipal_admin">District / Municipal Admin</option>
              <option value="state_admin">State Admin</option>
              <option value="developer_main_admin">Developer Main Admin</option>
            </select>
          </div>

          <ul className="space-y-2.5">
            {users.map((u) => (
              <li key={u.id} className="space-y-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{u.display_name} <span className="ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}>{u.role_code}</span></p>
                    <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>{u.email} · {u.account_status} · {u.override_count} override(s)</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => void loadHistory(u.id)} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold" style={{ borderColor: "var(--jm-border-strong)" }}>
                      History
                    </button>
                    {u.role_code !== "developer_main_admin" && (
                      <>
                        {u.account_status === "ACTIVE" ? (
                          confirmBlockId === u.id ? (
                            <>
                              <ActionButton
                                variant="danger"
                                size="sm"
                                onAction={async () => {
                                  try {
                                    await apiRequest(`/api/v1/admin/main/users/${encodeURIComponent(u.id)}/status`, {
                                      method: "PATCH",
                                      csrfToken: readCsrfCookie(),
                                      body: { account_status: "BLOCKED", reason: "Main Admin blocked account" },
                                    });
                                    setConfirmBlockId(null);
                                    showToast("success", "Account blocked and active sessions revoked.");
                                    await load();
                                  } catch (err) {
                                    showToast("error", err instanceof Error ? err.message : "Status update failed.");
                                  }
                                }}
                              >
                                Confirm Block
                              </ActionButton>
                              <button type="button" onClick={() => setConfirmBlockId(null)} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold" style={{ borderColor: "var(--jm-border-strong)" }}>
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => setConfirmBlockId(u.id)} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold" style={{ borderColor: "var(--jm-status-danger)", color: "var(--jm-status-danger)" }}>
                              Block
                            </button>
                          )
                        ) : (
                          <ActionButton
                            variant="outline"
                            size="sm"
                            onAction={async () => {
                              try {
                                await apiRequest(`/api/v1/admin/main/users/${encodeURIComponent(u.id)}/status`, {
                                  method: "PATCH",
                                  csrfToken: readCsrfCookie(),
                                  body: { account_status: "ACTIVE", reason: "Main Admin reactivated account" },
                                });
                                showToast("success", "Account marked ACTIVE.");
                                await load();
                              } catch (err) {
                                showToast("error", err instanceof Error ? err.message : "Status update failed.");
                              }
                            }}
                          >
                            Activate
                          </ActionButton>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setRoleEditFor(roleEditFor === u.id ? null : u.id);
                            setTargetRole(u.role_code === "citizen" ? "district_municipal_admin" : u.role_code);
                            setRoleReason("");
                          }}
                          className="inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold"
                          style={{ borderColor: "var(--jm-border-strong)" }}
                        >
                          Change Role
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {roleEditFor === u.id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border p-3 text-xs" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-border-subtle)" }}>
                    <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} aria-label="New role" className="min-h-9 rounded-lg border px-2 text-xs" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}>
                      <option value="citizen">citizen</option>
                      <option value="district_municipal_admin">district_municipal_admin</option>
                      <option value="state_admin">state_admin</option>
                    </select>
                    <input type="text" value={roleReason} onChange={(e) => setRoleReason(e.target.value)} placeholder="Audit reason (min 3 chars)…" className="min-h-9 min-w-[180px] flex-1 rounded-lg border px-2.5 text-xs" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }} />
                    <ActionButton
                      size="sm"
                      disabled={targetRole === u.role_code || roleReason.trim().length < 3}
                      onAction={async () => {
                        try {
                          await apiRequest(`/api/v1/admin/main/users/${encodeURIComponent(u.id)}/role`, {
                            method: "PATCH",
                            csrfToken: readCsrfCookie(),
                            body: { role_code: targetRole, reason: roleReason.trim() },
                          });
                          setRoleEditFor(null);
                          setRoleReason("");
                          showToast("success", `Role updated to ${targetRole}.`);
                          await load();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Role change failed.");
                        }
                      }}
                    >
                      Save Role
                    </ActionButton>
                  </div>
                )}

                {historyFor === u.id && history && (
                  <div className="space-y-2 rounded-xl border p-3 text-xs" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-border-subtle)" }}>
                    <div className="flex items-center justify-between">
                      <p className="font-bold">Account History ({history.audit_events.length} audit, {history.security_events.length} security)</p>
                      <button type="button" onClick={() => setHistoryFor(null)} className="font-semibold underline">Close</button>
                    </div>
                    <ul className="space-y-1">
                      {history.audit_events.slice(0, 6).map((a) => (
                        <li key={a.id} className="tabular-nums">{new Date(a.occurred_at).toLocaleString()} · <strong>{a.action}</strong> {a.reason ? `— ${a.reason}` : ""}</li>
                      ))}
                    </ul>
                    {history.security_events.length > 0 && (
                      <ul className="space-y-1 border-t pt-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
                        {history.security_events.slice(0, 4).map((s) => (
                          <li key={s.id} className="tabular-nums" style={{ color: "var(--jm-status-danger)" }}>
                            [{s.severity}] {new Date(s.occurred_at).toLocaleString()} · <strong>{s.event_type}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
