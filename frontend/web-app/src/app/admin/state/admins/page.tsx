"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Building2, ClipboardList, MapPin, Pencil, Phone } from "lucide-react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import {
  EMPTY_ASSIGNMENT,
  OfficerAssignmentFields,
  type OfficerAssignmentDraft,
} from "@/components/admin/OfficerAssignmentFields";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { apiRequest, peekApiCache } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { formatStatusLabel } from "@/lib/formatLabels";
import { fetchPublicJurisdictions, type JurisdictionOption } from "@/lib/intakeApi";
import { fetchPublicDepartments, type PublicDepartment } from "@/lib/publicApi";
import { isStaffRole } from "@/lib/safeRedirect";

interface LocalAdminRow {
  id: string;
  display_name: string;
  email: string | null;
  mobile_e164?: string | null;
  mobile_number?: string | null;
  account_status: string;
  is_lead?: boolean;
  employee_code?: string | null;
  state_name?: string | null;
  jurisdiction_code?: string | null;
  jurisdiction_name?: string | null;
  area_label?: string | null;
  department_id?: string | null;
  department_name?: string | null;
  work_description?: string | null;
}

/** Scoped District Municipal Admin Management (State Admin cannot touch Main Admin). */
export default function StateLocalAdminsPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [items, setItems] = useState<LocalAdminRow[]>(
    () =>
      peekApiCache<{ items: LocalAdminRow[] }>("/api/v1/admin/state/local-admins")?.data?.items ??
      [],
  );
  const perms = sessionPreview?.permissions ?? [];
  const [loading, setLoading] = useState(
    () => !peekApiCache<{ items: LocalAdminRow[] }>("/api/v1/admin/state/local-admins"),
  );
  const [error, setError] = useState<string | null>(null);
  const [jurisdictions, setJurisdictions] = useState<JurisdictionOption[]>([]);
  const [departments, setDepartments] = useState<PublicDepartment[]>([]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLead, setIsLead] = useState(false);
  const [newAssign, setNewAssign] = useState<OfficerAssignmentDraft>(EMPTY_ASSIGNMENT);

  const [editFor, setEditFor] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<OfficerAssignmentDraft>(EMPTY_ASSIGNMENT);
  const [editReason, setEditReason] = useState("");

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void fetchPublicJurisdictions().then(setJurisdictions).catch(() => {});
    void fetchPublicDepartments().then(setDepartments).catch(() => {});
  }, [isVerifiedStaff]);

  const load = useCallback(async () => {
    try {
      const list = await apiRequest<{ items: LocalAdminRow[] }>("/api/v1/admin/state/local-admins", {
        cacheTtlMs: 20_000,
      });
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
      title="District Municipal Admin Accounts"
      subtitle="Create and assign local officers by state, district, ward, department and work responsibility."
      permissions={perms}
      navItems={STATE_NAV_ITEMS}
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
            <h2 className="font-display text-base font-bold">Create Local Admin Account</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="text" name="local_officer_name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
              <input type="email" name="local_officer_email" autoComplete="new-password" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Official email" className="min-h-10 rounded-xl border px-3 text-sm" style={{ borderColor: "var(--jm-border-strong)" }} />
            </div>
            <PasswordInput label="Initial Password" name="local_officer_password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />

            <OfficerAssignmentFields
              roleCode="district_municipal_admin"
              value={newAssign}
              onChange={(patch) => setNewAssign((prev) => ({ ...prev, ...patch }))}
              jurisdictions={jurisdictions}
              departments={departments}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={isLead} onChange={(e) => setIsLead(e.target.checked)} />
                <span>Grant Lead Admin permissions (assign, approve rejection, view area stats)</span>
              </label>
              <ActionButton
                disabled={name.trim().length < 2 || email.trim().length < 3 || password.length < 8}
                onAction={async () => {
                  try {
                    await apiRequest("/api/v1/admin/state/local-admins", {
                      method: "POST",
                      csrfToken: readCsrfCookie(),
                      body: {
                        display_name: name,
                        email,
                        password,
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
                    showToast("success", "District Municipal Admin account created.");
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
          </form>

          <ul className="space-y-3">
            {items.map((u) => {
              const loc = [u.state_name, u.jurisdiction_name && u.jurisdiction_name !== u.state_name ? u.jurisdiction_name : null, u.area_label].filter(Boolean).join(" · ");
              return (
                <li key={u.id} className="space-y-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-extrabold">{u.display_name}</p>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: u.is_lead ? "var(--jm-bg-almond)" : "var(--jm-bg-cream)",
                            color: u.is_lead ? "var(--jm-primary)" : "var(--jm-text-muted)",
                          }}
                        >
                          {u.is_lead ? "Lead Admin" : "Field Worker"}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: u.account_status === "ACTIVE" ? "var(--jm-status-ok-bg)" : "var(--jm-status-danger-bg)",
                            color: u.account_status === "ACTIVE" ? "var(--jm-status-ok)" : "var(--jm-status-danger)",
                          }}
                        >
                          {formatStatusLabel(u.account_status)}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>{u.email}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                          <MapPin className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                          <span>{loc || "Location not assigned yet"}</span>
                        </span>
                        {u.mobile_e164 && (
                          <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold tabular-nums" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                            <Phone className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                            <span>{u.mobile_e164} · Contact only</span>
                          </span>
                        )}
                        {u.department_name && (
                          <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold" style={{ backgroundColor: "var(--jm-bg-cream)", borderColor: "var(--jm-border-subtle)" }}>
                            <Building2 className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                            <span>{u.department_name}</span>
                          </span>
                        )}
                        {u.work_description && (
                          <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium" style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-secondary)" }}>
                            <ClipboardList className="h-3 w-3 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                            <span>{u.work_description}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (editFor === u.id) {
                            setEditFor(null);
                          } else {
                            setEditFor(u.id);
                            setEditReason("");
                            setEditDraft({
                              state_name: u.state_name ?? "",
                              jurisdiction_code: u.jurisdiction_code ?? "",
                              area_label: u.area_label ?? "",
                              department_id: u.department_id ?? "",
                              work_description: u.work_description ?? "",
                              mobile_number: u.mobile_number ?? "",
                            });
                          }
                        }}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--jm-primary)] bg-white px-3 text-xs font-bold text-[var(--jm-primary)] transition-colors hover:bg-[#f4e9dc]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Edit Area &amp; Work</span>
                      </button>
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
                            showToast("success", `Account marked ${formatStatusLabel(next)}.`);
                            await load();
                          } catch (err) {
                            showToast("error", err instanceof Error ? err.message : "Could not update account status.");
                          }
                        }}
                      >
                        {u.account_status === "ACTIVE" ? "Block" : "Activate"}
                      </ActionButton>
                    </div>
                  </div>

                  {editFor === u.id && (
                    <div className="space-y-2.5 rounded-xl border p-3" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-primary)" }}>
                      <OfficerAssignmentFields
                        compact
                        roleCode="district_municipal_admin"
                        value={editDraft}
                        onChange={(patch) => setEditDraft((prev) => ({ ...prev, ...patch }))}
                        jurisdictions={jurisdictions}
                        departments={departments}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="Reason for update (optional)"
                          className="min-h-9 min-w-[200px] flex-1 rounded-lg border bg-white px-2.5 text-xs"
                          style={{ borderColor: "var(--jm-border-strong)" }}
                        />
                        <ActionButton
                          size="sm"
                          onAction={async () => {
                            try {
                              await apiRequest(`/api/v1/admin/state/local-admins/${encodeURIComponent(u.id)}/assignment`, {
                                method: "PATCH",
                                csrfToken: readCsrfCookie(),
                                body: {
                                  state_name: editDraft.state_name.trim() || null,
                                  jurisdiction_code: editDraft.jurisdiction_code || null,
                                  area_label: editDraft.area_label.trim() || null,
                                  department_id: editDraft.department_id || null,
                                  work_description: editDraft.work_description.trim() || null,
                                  mobile_number: editDraft.mobile_number.trim(),
                                  reason: editReason.trim() || "Updated local officer location and work assignment.",
                                },
                              });
                              setEditFor(null);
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
                          onClick={() => setEditFor(null)}
                          className="inline-flex min-h-9 items-center rounded-full border bg-white px-3 text-xs font-semibold"
                          style={{ borderColor: "var(--jm-border-strong)" }}
                        >
                          Cancel
                        </button>
                      </div>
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
