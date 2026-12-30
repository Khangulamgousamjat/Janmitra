"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Building2, ClipboardList, MapPin, Pencil, Phone } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import {
  EMPTY_ASSIGNMENT,
  OfficerAssignmentFields,
  type OfficerAssignmentDraft,
} from "@/components/admin/OfficerAssignmentFields";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatEventLabel, formatRoleLabel, formatStatusLabel } from "@/lib/formatLabels";
import { fetchPublicJurisdictions, type JurisdictionOption } from "@/lib/intakeApi";
import { fetchPublicDepartments, type PublicDepartment } from "@/lib/publicApi";
import { isStaffRole } from "@/lib/safeRedirect";

interface ManagedUser {
  id: string;
  display_name: string;
  email: string | null;
  mobile_e164?: string | null;
  mobile_number?: string | null;
  role_code: string;
  account_status: string;
  email_verified: boolean;
  override_count: number;
  employee_code?: string | null;
  state_name?: string | null;
  jurisdiction_code?: string | null;
  jurisdiction_name?: string | null;
  jurisdiction_type?: string | null;
  area_label?: string | null;
  department_id?: string | null;
  department_name?: string | null;
  work_description?: string | null;
}

interface HistoryPayload {
  audit_events: { id: string; action: string; reason: string | null; outcome: string; occurred_at: string }[];
  security_events: { id: string; event_type: string; severity: string; occurred_at: string }[];
}

function buildLocationSummary(u: ManagedUser): string {
  if (u.role_code === "developer_main_admin") {
    return u.state_name ? `${u.state_name} · Global System Access` : "All India · Global System Access";
  }
  const parts = [u.state_name, u.jurisdiction_name && u.jurisdiction_name !== u.state_name ? u.jurisdiction_name : null, u.area_label].filter(Boolean);
  return parts.join(" · ");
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

  const [jurisdictions, setJurisdictions] = useState<JurisdictionOption[]>([]);
  const [departments, setDepartments] = useState<PublicDepartment[]>([]);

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

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void fetchPublicJurisdictions().then(setJurisdictions).catch(() => {});
    void fetchPublicDepartments().then(setDepartments).catch(() => {});
  }, [isVerifiedStaff]);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryPayload | null>(null);

  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);
  const [roleEditFor, setRoleEditFor] = useState<string | null>(null);
  const [targetRole, setTargetRole] = useState("district_municipal_admin");
  const [roleReason, setRoleReason] = useState("");

  const [assignEditFor, setAssignEditFor] = useState<string | null>(null);
  const [assignDraft, setAssignDraft] = useState<OfficerAssignmentDraft>(EMPTY_ASSIGNMENT);
  const [assignReason, setAssignReason] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleCode, setRoleCode] = useState("state_admin");
  const [isLead, setIsLead] = useState(false);
  const [newAssign, setNewAssign] = useState<OfficerAssignmentDraft>(EMPTY_ASSIGNMENT);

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
      title="Staff, Users & Officer Areas"
      subtitle="Create accounts, assign state, district, area, department and work responsibilities, or update roles."
      permissions={perms}
      navItems={MAIN_NAV_ITEMS}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : loading ? (
        <SkeletonCard />
      ) : (
        <>
          <form
            autoComplete="off"
            onSubmit={(e) => e.preventDefault()}
            className="space-y-3 rounded-2xl border p-5"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}
          >
            <h2 className="font-display text-base font-bold">Create New Account</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                name="new_officer_name"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="min-h-10 rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
              <input
                type="email"
                name="new_officer_email"
                autoComplete="new-password"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="min-h-10 rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
              <select
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                aria-label="Account role"
                className="min-h-10 rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}
              >
                <option value="state_admin">State Admin</option>
                <option value="district_municipal_admin">District Municipal Admin</option>
                <option value="citizen">Citizen</option>
              </select>
            </div>
            <PasswordInput
              label="Initial Password"
              name="new_officer_password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <OfficerAssignmentFields
              roleCode={roleCode}
              value={newAssign}
              onChange={(patch) => setNewAssign((prev) => ({ ...prev, ...patch }))}
              jurisdictions={jurisdictions}
              departments={departments}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              {roleCode === "district_municipal_admin" ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={isLead} onChange={(e) => setIsLead(e.target.checked)} />
                  <span>Grant Lead Admin permissions</span>
                </label>
              ) : (
                <span className="text-xs" style={{ color: "var(--jm-text-muted)" }}>All account creation actions are logged permanently.</span>
              )}
              <ActionButton
                disabled={name.trim().length < 2 || email.trim().length < 3 || password.length < 8}
                onAction={async () => {
                  try {
                    await apiRequest("/api/v1/admin/main/users", {
                      method: "POST",
                      csrfToken: readCsrfCookie(),
                      body: {
                        display_name: name,
                        email,
                        password,
                        role_code: roleCode,
                        is_lead: isLead,
                        state_name: newAssign.state_name.trim() || null,
                        jurisdiction_code: newAssign.jurisdiction_code || null,
                        area_label: newAssign.area_label.trim() || null,
                        department_id: newAssign.department_id || null,
                        work_description: newAssign.work_description.trim() || null,
                        mobile_number: newAssign.mobile_number.trim() || null,
                      },
                    });
                    setName("");
                    setEmail("");
                    setPassword("");
                    setIsLead(false);
                    setNewAssign(EMPTY_ASSIGNMENT);
                    showToast("success", `${formatRoleLabel(roleCode)} account created.`);
                    await load();
                  } catch (err) {
                    showToast("error", err instanceof Error ? err.message : "Could not create account.");
                  }
                }}
              >
                Create Account
              </ActionButton>
            </div>
          </form>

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
              <option value="all">All Roles</option>
              <option value="citizen">Citizen</option>
              <option value="district_municipal_admin">District Municipal Admin</option>
              <option value="state_admin">State Admin</option>
              <option value="developer_main_admin">Developer Main Admin</option>
            </select>
          </div>

          <ul className="space-y-3">
            {users.map((u) => {
              const locSummary = buildLocationSummary(u);
              const isStaff = u.role_code !== "citizen";
              return (
                <li key={u.id} className="space-y-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-extrabold">{u.display_name}</p>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
                        >
                          {formatRoleLabel(u.role_code)}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor:
                              u.account_status === "ACTIVE"
                                ? "var(--jm-status-ok-bg)"
                                : u.account_status === "BLOCKED"
                                  ? "var(--jm-status-danger-bg)"
                                  : "var(--jm-status-warn-bg)",
                            color:
                              u.account_status === "ACTIVE"
                                ? "var(--jm-status-ok)"
                                : u.account_status === "BLOCKED"
                                  ? "var(--jm-status-danger)"
                                  : "var(--jm-status-warn)",
                          }}
                        >
                          {formatStatusLabel(u.account_status)}
                        </span>
                        {u.employee_code && (
                          <span className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold" style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-muted)" }}>
                            {u.employee_code}
                          </span>
                        )}
                      </div>
                      <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
                        {u.email} · {u.override_count} permission override(s)
                      </p>

                      {isStaff && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold"
                            style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
                          >
                            <MapPin className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                            <span>{locSummary || "Location not assigned yet"}</span>
                          </span>
                          {u.mobile_e164 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold tabular-nums"
                              style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
                            >
                              <Phone className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                              <span>{u.mobile_e164} · Contact only</span>
                            </span>
                          )}
                          {u.department_name && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold"
                              style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
                            >
                              <Building2 className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                              <span>{u.department_name}</span>
                            </span>
                          )}
                          {u.work_description && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
                              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-secondary)" }}
                            >
                              <ClipboardList className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                              <span>{u.work_description}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {isStaff && (
                        <button
                          type="button"
                          onClick={() => {
                            if (assignEditFor === u.id) {
                              setAssignEditFor(null);
                            } else {
                              setAssignEditFor(u.id);
                              setRoleEditFor(null);
                              setAssignReason("");
                              setAssignDraft({
                                state_name: u.state_name ?? "",
                                jurisdiction_code: u.jurisdiction_code ?? "",
                                area_label: u.area_label ?? "",
                                department_id: u.department_id ?? "",
                                work_description: u.work_description ?? "",
                                mobile_number: u.mobile_number ?? "",
                              });
                            }
                          }}
                          className="inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 text-xs font-bold hover:bg-[#f4e9dc]"
                          style={{ borderColor: "var(--jm-primary)", color: "var(--jm-primary)" }}
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Edit Area &amp; Work</span>
                        </button>
                      )}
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
                                  showToast("success", "Account marked Active.");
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
                              setAssignEditFor(null);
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

                  {assignEditFor === u.id && (
                    <div className="space-y-2.5 rounded-xl border p-3" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-primary)" }}>
                      <OfficerAssignmentFields
                        compact
                        roleCode={u.role_code}
                        value={assignDraft}
                        onChange={(patch) => setAssignDraft((prev) => ({ ...prev, ...patch }))}
                        jurisdictions={jurisdictions}
                        departments={departments}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={assignReason}
                          onChange={(e) => setAssignReason(e.target.value)}
                          placeholder="Reason for update (optional)"
                          className="min-h-9 min-w-[200px] flex-1 rounded-lg border bg-white px-2.5 text-xs"
                          style={{ borderColor: "var(--jm-border-strong)" }}
                        />
                        <ActionButton
                          size="sm"
                          onAction={async () => {
                            try {
                              await apiRequest(`/api/v1/admin/main/users/${encodeURIComponent(u.id)}/assignment`, {
                                method: "PATCH",
                                csrfToken: readCsrfCookie(),
                                body: {
                                  state_name: assignDraft.state_name.trim() || null,
                                  jurisdiction_code: assignDraft.jurisdiction_code || null,
                                  area_label: assignDraft.area_label.trim() || null,
                                  department_id: assignDraft.department_id || null,
                                  work_description: assignDraft.work_description.trim() || null,
                                  mobile_number: assignDraft.mobile_number.trim(),
                                  reason: assignReason.trim() || "Updated officer location and work assignment.",
                                },
                              });
                              setAssignEditFor(null);
                              showToast("success", "Officer location & work saved.");
                              await load();
                            } catch (err) {
                              showToast("error", err instanceof Error ? err.message : "Could not save assignment.");
                            }
                          }}
                        >
                          Save Assignment
                        </ActionButton>
                        <button
                          type="button"
                          onClick={() => setAssignEditFor(null)}
                          className="inline-flex min-h-9 items-center rounded-full border bg-white px-3 text-xs font-semibold"
                          style={{ borderColor: "var(--jm-border-strong)" }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {roleEditFor === u.id && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border p-3 text-xs" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-border-subtle)" }}>
                      <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} aria-label="New role" className="min-h-9 rounded-lg border px-2 text-xs" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }}>
                        <option value="citizen">Citizen</option>
                        <option value="district_municipal_admin">District Municipal Admin</option>
                        <option value="state_admin">State Admin</option>
                      </select>
                      <input type="text" value={roleReason} onChange={(e) => setRoleReason(e.target.value)} placeholder="Reason for role change (min 3 chars)…" className="min-h-9 min-w-[180px] flex-1 rounded-lg border px-2.5 text-xs" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }} />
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
                            showToast("success", `Role updated to ${formatRoleLabel(targetRole)}.`);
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
                        <p className="font-bold">Account History ({history.audit_events.length} activity, {history.security_events.length} security)</p>
                        <button type="button" onClick={() => setHistoryFor(null)} className="font-semibold underline">Close</button>
                      </div>
                      <ul className="space-y-1">
                        {history.audit_events.slice(0, 6).map((a) => (
                          <li key={a.id} className="tabular-nums">{new Date(a.occurred_at).toLocaleString()} · <strong>{formatEventLabel(a.action)}</strong> {a.reason ? `— ${a.reason}` : ""}</li>
                        ))}
                        {history.security_events.slice(0, 4).map((s) => (
                          <li key={s.id} className="tabular-nums">{new Date(s.occurred_at).toLocaleString()} · <strong>{formatEventLabel(s.event_type)}</strong> ({formatStatusLabel(s.severity)})</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
