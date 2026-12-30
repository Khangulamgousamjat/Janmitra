"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { apiRequest } from "@/lib/apiClient";
import { readCsrfCookie } from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { isStaffRole } from "@/lib/safeRedirect";

interface LeaderRow {
  slot_key: string;
  office_en: string;
  leader_name: string;
  organization_en: string;
  portrait_asset_path: string;
  authorised_for_prod: boolean;
  is_active: boolean;
}

interface AssetRow {
  asset_key: string;
  asset_path: string;
  alt_text_en: string;
  authorised_for_prod: boolean;
  is_active: boolean;
}

interface CategoryRow {
  id: string;
  source_category_id: string;
  category_name: string;
  policy_version: number;
  sla_days: number;
  sensitive: boolean;
  identity_hiding: boolean;
  default_priority: string;
  auto_resolution_allowed: boolean;
}

interface MasterSheetSummary {
  source_of_truth: string;
  total_categories: number;
  sensitive_categories: number;
  identity_hiding_categories: number;
  auto_resolution_allowed_categories: number;
  confidence_threshold: number;
  autonomous_actions_enabled: boolean;
  sensitive_auto_close_blocked: boolean;
}

interface MainConfigPayload {
  security_posture: Record<string, string | number | boolean>;
  master_sheet_summary?: MasterSheetSummary;
  categories: CategoryRow[];
  portal_assets: AssetRow[];
  leadership: LeaderRow[];
}

/** SA-04 Master Data, Category Policy Versions, Security Posture & Portal Assets/Leadership (APR-048). */
export default function MainConfigPage() {
  const { showToast } = useAppUi();
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );
  const isVerifiedStaff = isStaffRole(sessionPreview?.role);
  const [data, setData] = useState<MainConfigPayload | null>(null);
  const [perms, setPerms] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [leaderEdits, setLeaderEdits] = useState<Record<string, Pick<LeaderRow, "leader_name" | "portrait_asset_path" | "authorised_for_prod" | "is_active">>>({});
  const [assetEdits, setAssetEdits] = useState<Record<string, Pick<AssetRow, "asset_path" | "alt_text_en" | "authorised_for_prod" | "is_active">>>({});

  const [policyEditCatId, setPolicyEditCatId] = useState<string | null>(null);
  const [polSla, setPolSla] = useState(7);
  const [polPriority, setPolPriority] = useState("MEDIUM");
  const [polSensitive, setPolSensitive] = useState(false);
  const [polHideId, setPolHideId] = useState(false);
  const [polAutoRes, setPolAutoRes] = useState(false);
  const [polReason, setPolReason] = useState("");

  const load = useCallback(async () => {
    try {
      const [ov, cfg] = await Promise.all([
        apiRequest<{ permissions: string[] }>("/api/v1/admin/main/overview"),
        apiRequest<MainConfigPayload>("/api/v1/admin/main/config"),
      ]);
      const payload = cfg.data ?? null;
      setPerms(ov.data?.permissions ?? []);
      setData(payload);
      if (payload) {
        const lMap: typeof leaderEdits = {};
        for (const ld of payload.leadership) {
          lMap[ld.slot_key] = {
            leader_name: ld.leader_name,
            portrait_asset_path: ld.portrait_asset_path,
            authorised_for_prod: ld.authorised_for_prod,
            is_active: ld.is_active,
          };
        }
        setLeaderEdits(lMap);
        const aMap: typeof assetEdits = {};
        for (const a of payload.portal_assets) {
          aMap[a.asset_key] = {
            asset_path: a.asset_path,
            alt_text_en: a.alt_text_en,
            authorised_for_prod: a.authorised_for_prod,
            is_active: a.is_active,
          };
        }
        setAssetEdits(aMap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer Main Admin access required.");
    }
  }, []);

  useEffect(() => {
    if (!isVerifiedStaff) return;
    void load();
  }, [isVerifiedStaff, load]);

  const openPolicyEditor = (c: CategoryRow) => {
    setPolicyEditCatId(policyEditCatId === c.id ? null : c.id);
    setPolSla(c.sla_days);
    setPolPriority(c.default_priority);
    setPolSensitive(c.sensitive);
    setPolHideId(c.identity_hiding);
    setPolAutoRes(c.auto_resolution_allowed);
    setPolReason("");
  };

  return (
    <AdminWorkspaceShell
      title="Config, Policy Versions & Portal Assets (SA-04)"
      subtitle="Manage immutable category policy versions, security posture, brand assets & PM/CM leadership registry (APR-048)."
      permissions={perms}
      navItems={MAIN_NAV_ITEMS}
    >
      {error ? (
        <p role="alert" className="text-sm font-semibold" style={{ color: "var(--jm-status-danger)" }}>{error}</p>
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-primary)" }}>
            <div className="text-sm">
              <p className="font-bold">Self-Service Updates Ticker (APR-050)</p>
              <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>Publish multilingual ticker updates live without redeploying.</p>
            </div>
            <Link href="/admin/state/announcements" className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-xs font-semibold text-white" style={{ backgroundColor: "var(--jm-primary)" }}>
              Manage Ticker
            </Link>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-base font-bold">Security &amp; Auth Posture (Read-Only Env)</h2>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(data.security_posture).map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <dt className="break-words font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>{k.replace(/_/g, " ")}</dt>
                  <dd className="tabular-nums mt-1 break-words font-mono font-bold">{String(v)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-base font-bold">PM / CM Leadership Registry (APR-048)</h2>
            <ul className="mt-3 space-y-3">
              {data.leadership.map((ld) => {
                const draft = leaderEdits[ld.slot_key] ?? ld;
                return (
                  <li key={ld.slot_key} className="space-y-2 rounded-xl border p-4 text-xs" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <p className="font-bold">{ld.office_en} <span className="font-mono" style={{ color: "var(--jm-text-muted)" }}>({ld.slot_key})</span></p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        aria-label={`Leader name for ${ld.slot_key}`}
                        value={draft.leader_name}
                        onChange={(e) => setLeaderEdits((p) => ({ ...p, [ld.slot_key]: { ...draft, leader_name: e.target.value } }))}
                        className="min-h-9 rounded-xl border px-3 text-sm"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                      <input
                        type="text"
                        aria-label={`Portrait path for ${ld.slot_key}`}
                        value={draft.portrait_asset_path}
                        onChange={(e) => setLeaderEdits((p) => ({ ...p, [ld.slot_key]: { ...draft, portrait_asset_path: e.target.value } }))}
                        className="min-h-9 rounded-xl border px-3 text-sm"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={draft.authorised_for_prod}
                          onChange={(e) => setLeaderEdits((p) => ({ ...p, [ld.slot_key]: { ...draft, authorised_for_prod: e.target.checked } }))}
                        />
                        <span>Authorised for prod</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={draft.is_active}
                          onChange={(e) => setLeaderEdits((p) => ({ ...p, [ld.slot_key]: { ...draft, is_active: e.target.checked } }))}
                        />
                        <span>Active</span>
                      </label>
                      <ActionButton
                        size="sm"
                        onAction={async () => {
                          try {
                            await apiRequest(`/api/v1/admin/main/leadership/${encodeURIComponent(ld.slot_key)}`, {
                              method: "PATCH",
                              csrfToken: readCsrfCookie(),
                              body: draft,
                            });
                            showToast("success", `Updated ${ld.slot_key}.`);
                            await load();
                          } catch (err) {
                            showToast("error", err instanceof Error ? err.message : "Could not update leadership card.");
                          }
                        }}
                      >
                        Save Leadership Card
                      </ActionButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <h2 className="font-display text-base font-bold">Portal Brand Assets ({data.portal_assets.length})</h2>
            <ul className="mt-3 space-y-3 text-xs">
              {data.portal_assets.map((a) => {
                const draft = assetEdits[a.asset_key] ?? a;
                return (
                  <li key={a.asset_key} className="space-y-2 rounded-xl border p-4" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <p className="font-mono font-bold">{a.asset_key}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        aria-label={`Asset path for ${a.asset_key}`}
                        value={draft.asset_path}
                        onChange={(e) => setAssetEdits((p) => ({ ...p, [a.asset_key]: { ...draft, asset_path: e.target.value } }))}
                        className="min-h-9 rounded-xl border px-3 text-xs"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                      <input
                        type="text"
                        aria-label={`Alt text for ${a.asset_key}`}
                        value={draft.alt_text_en}
                        onChange={(e) => setAssetEdits((p) => ({ ...p, [a.asset_key]: { ...draft, alt_text_en: e.target.value } }))}
                        className="min-h-9 rounded-xl border px-3 text-xs"
                        style={{ borderColor: "var(--jm-border-strong)" }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={draft.authorised_for_prod}
                          onChange={(e) => setAssetEdits((p) => ({ ...p, [a.asset_key]: { ...draft, authorised_for_prod: e.target.checked } }))}
                        />
                        <span>Authorised for prod</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={draft.is_active}
                          onChange={(e) => setAssetEdits((p) => ({ ...p, [a.asset_key]: { ...draft, is_active: e.target.checked } }))}
                        />
                        <span>Active</span>
                      </label>
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onAction={async () => {
                          try {
                            await apiRequest(`/api/v1/admin/main/portal-assets/${encodeURIComponent(a.asset_key)}`, {
                              method: "PATCH",
                              csrfToken: readCsrfCookie(),
                              body: draft,
                            });
                            showToast("success", `Updated asset ${a.asset_key}.`);
                            await load();
                          } catch (err) {
                            showToast("error", err instanceof Error ? err.message : "Could not update asset.");
                          }
                        }}
                      >
                        Save Asset
                      </ActionButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-2xl border p-5" style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold">Category Policy Master Gatekeeper ({data.categories.length})</h2>
                <p className="mt-1 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                  Source of Truth: <code className="font-mono">{data.master_sheet_summary?.source_of_truth ?? "grievance_category_master.csv"}</code> · Sensitive cases are permanently locked against auto-close and identity-hiding cannot be disabled.
                </p>
              </div>
              {data.master_sheet_summary && (
                <span
                  className="rounded-full border px-3 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: "var(--jm-status-danger-bg)",
                    borderColor: "var(--jm-status-danger)",
                    color: "var(--jm-status-danger)",
                  }}
                >
                  SENSITIVE AUTO-CLOSE: BLOCKED
                </span>
              )}
            </div>
            {data.master_sheet_summary && (
              <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <dt className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>Master Categories</dt>
                  <dd className="tabular-nums mt-1 text-sm font-extrabold">{data.master_sheet_summary.total_categories}</dd>
                </div>
                <div className="rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <dt className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-status-danger)" }}>Sensitive (Never Auto-Close)</dt>
                  <dd className="tabular-nums mt-1 text-sm font-extrabold" style={{ color: "var(--jm-status-danger)" }}>{data.master_sheet_summary.sensitive_categories}</dd>
                </div>
                <div className="rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <dt className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>Identity-Hiding</dt>
                  <dd className="tabular-nums mt-1 text-sm font-extrabold" style={{ color: "var(--jm-primary)" }}>{data.master_sheet_summary.identity_hiding_categories}</dd>
                </div>
                <div className="rounded-xl border p-3" style={{ borderColor: "var(--jm-border-subtle)" }}>
                  <dt className="font-bold uppercase tracking-wider" style={{ color: "var(--jm-text-muted)" }}>Confidence Gate</dt>
                  <dd className="tabular-nums mt-1 text-sm font-extrabold">{Math.round(data.master_sheet_summary.confidence_threshold * 100)}%</dd>
                </div>
              </dl>
            )}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                    <th className="py-2 pr-3 font-bold">ID</th>
                    <th className="py-2 pr-3 font-bold">Category</th>
                    <th className="px-2 py-2 font-bold">Ver</th>
                    <th className="px-2 py-2 font-bold">SLA</th>
                    <th className="px-2 py-2 font-bold">Priority</th>
                    <th className="px-2 py-2 font-bold">Sensitive</th>
                    <th className="px-2 py-2 font-bold">Hide ID</th>
                    <th className="px-2 py-2 font-bold">Auto-Res</th>
                    <th className="px-2 py-2 font-bold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.map((c) => (
                    <tr key={c.id} className="border-b" style={{ borderColor: "var(--jm-border-subtle)" }}>
                      <td className="py-2 pr-3 font-mono font-bold">{c.source_category_id}</td>
                      <td className="py-2 pr-3">{c.category_name}</td>
                      <td className="tabular-nums px-2 py-2">v{c.policy_version}</td>
                      <td className="tabular-nums px-2 py-2">{c.sla_days}d</td>
                      <td className="px-2 py-2">{c.default_priority}</td>
                      <td className="px-2 py-2 font-bold" style={{ color: c.sensitive ? "var(--jm-status-danger)" : "var(--jm-text-muted)" }}>{c.sensitive ? "LOCKED" : "NO"}</td>
                      <td className="px-2 py-2 font-bold" style={{ color: c.identity_hiding ? "var(--jm-primary)" : "var(--jm-text-muted)" }}>{c.identity_hiding ? "PROTECTED" : "NO"}</td>
                      <td className="px-2 py-2">{c.sensitive ? "NEVER" : c.auto_resolution_allowed ? "YES" : "NO"}</td>
                      <td className="px-2 py-2">
                        <button type="button" onClick={() => openPolicyEditor(c)} className="font-semibold underline" style={{ color: "var(--jm-primary)" }}>
                          New Version
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {policyEditCatId && (() => {
              const target = data.categories.find((c) => c.id === policyEditCatId);
              if (!target) return null;
              return (
                <div className="mt-4 space-y-3 rounded-xl border p-4 text-xs" style={{ backgroundColor: "var(--jm-bg-almond)", borderColor: "var(--jm-primary)" }}>
                  <p className="font-bold">Publish Policy v{target.policy_version + 1} for {target.source_category_id} — {target.category_name}</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <span>SLA days</span>
                      <input type="number" min={1} max={365} value={polSla} onChange={(e) => setPolSla(Number(e.target.value))} className="w-20 rounded-lg border px-2 py-1" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }} />
                    </label>
                    <ShutterSelect
                      size="xs"
                      value={polPriority}
                      onChange={setPolPriority}
                      ariaLabel="Default priority"
                      menuMinWidth={136}
                      options={[
                        { value: "LOW", label: "LOW" },
                        { value: "MEDIUM", label: "MEDIUM" },
                        { value: "HIGH", label: "HIGH" },
                        { value: "CRITICAL", label: "CRITICAL" },
                      ]}
                    />
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={polSensitive} disabled={target.sensitive} onChange={(e) => setPolSensitive(e.target.checked)} />
                      <span>Sensitive</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={polHideId} disabled={target.identity_hiding} onChange={(e) => setPolHideId(e.target.checked)} />
                      <span>Hide Identity{target.identity_hiding ? " (Locked)" : ""}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={polAutoRes} disabled={target.sensitive || polSensitive} onChange={(e) => setPolAutoRes(e.target.checked)} />
                      <span>Auto-Resolution</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="text" value={polReason} onChange={(e) => setPolReason(e.target.value)} placeholder="Audit reason (min 5 chars)…" className="min-h-9 min-w-[220px] flex-1 rounded-lg border px-3" style={{ borderColor: "var(--jm-border-strong)", backgroundColor: "var(--jm-surface)" }} />
                    <ActionButton
                      size="sm"
                      disabled={polReason.trim().length < 5 || polSla < 1}
                      onAction={async () => {
                        try {
                          await apiRequest(`/api/v1/admin/main/categories/${encodeURIComponent(target.id)}/policy-version`, {
                            method: "POST",
                            csrfToken: readCsrfCookie(),
                            body: {
                              sla_days: polSla,
                              default_priority: polPriority,
                              sensitive: target.sensitive ? true : polSensitive,
                              identity_hiding: polHideId,
                              auto_resolution_allowed: target.sensitive || polSensitive ? false : polAutoRes,
                              reason: polReason.trim(),
                            },
                          });
                          setPolicyEditCatId(null);
                          setPolReason("");
                          showToast("success", `Published new policy version for ${target.source_category_id}.`);
                          await load();
                        } catch (err) {
                          showToast("error", err instanceof Error ? err.message : "Could not publish policy version.");
                        }
                      }}
                    >
                      Publish Version
                    </ActionButton>
                    <button type="button" onClick={() => setPolicyEditCatId(null)} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3 font-semibold" style={{ borderColor: "var(--jm-border-strong)" }}>
                      Cancel
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>
        </>
      )}
    </AdminWorkspaceShell>
  );
}
