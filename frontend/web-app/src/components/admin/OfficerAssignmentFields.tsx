"use client";

import type { PublicDepartment } from "@/lib/publicApi";
import type { JurisdictionOption } from "@/lib/intakeApi";

export interface OfficerAssignmentDraft {
  state_name: string;
  jurisdiction_code: string;
  area_label: string;
  department_id: string;
  work_description: string;
}

export const EMPTY_ASSIGNMENT: OfficerAssignmentDraft = {
  state_name: "",
  jurisdiction_code: "",
  area_label: "",
  department_id: "",
  work_description: "",
};

const INDIAN_STATES_SUGGESTIONS = [
  "Maharashtra",
  "Gujarat",
  "Karnataka",
  "Madhya Pradesh",
  "Rajasthan",
  "Uttar Pradesh",
  "Telangana",
  "Tamil Nadu",
  "Kerala",
  "Delhi",
  "West Bengal",
  "Bihar",
  "Punjab",
  "Haryana",
  "Odisha",
  "Andhra Pradesh",
];

interface OfficerAssignmentFieldsProps {
  roleCode: string;
  value: OfficerAssignmentDraft;
  onChange: (patch: Partial<OfficerAssignmentDraft>) => void;
  jurisdictions: JurisdictionOption[];
  departments: PublicDepartment[];
  datalistId: string;
  compact?: boolean;
}

/**
 * Shared role-aware location, department & work responsibility form fields
 * for State Admin and District Municipal Admin provisioning & editing.
 */
export function OfficerAssignmentFields({
  roleCode,
  value,
  onChange,
  jurisdictions,
  departments,
  datalistId,
  compact = false,
}: OfficerAssignmentFieldsProps) {
  if (roleCode === "citizen") return null;

  const seededStates = jurisdictions
    .filter((j) => j.type.toUpperCase() === "STATE")
    .map((j) => j.name);
  const stateOptions = Array.from(new Set([...seededStates, ...INDIAN_STATES_SUGGESTIONS]));

  const areaOptions = jurisdictions.filter((j) => {
    const t = j.type.toUpperCase();
    return t === "DISTRICT" || t === "TALUKA" || t === "LOCALITY";
  });

  const inputCls = compact
    ? "min-h-9 w-full rounded-lg border bg-white px-2.5 text-xs"
    : "min-h-10 w-full rounded-xl border bg-white px-3 text-sm";
  const labelCls = compact
    ? "text-[10px] font-bold uppercase tracking-wide"
    : "text-[11px] font-bold uppercase tracking-wide";

  const isLocal = roleCode === "district_municipal_admin";
  const isState = roleCode === "state_admin";

  return (
    <div
      className={`space-y-3 rounded-xl border ${compact ? "p-3" : "p-4"}`}
      style={{
        backgroundColor: "var(--jm-bg-cream)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      <p
        className="text-[11px] font-extrabold uppercase tracking-wider"
        style={{ color: "var(--jm-primary)" }}
      >
        {isState
          ? "State Admin Location & Work Scope"
          : isLocal
            ? "Officer Location, Area, Department & Work Scope"
            : "Global System Admin Scope"}
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {(isState || isLocal) && (
          <label className="block space-y-1">
            <span className={labelCls} style={{ color: "var(--jm-text-secondary)" }}>
              Assigned State
            </span>
            <input
              type="text"
              list={datalistId}
              value={value.state_name}
              onChange={(e) => onChange({ state_name: e.target.value })}
              placeholder="e.g. Maharashtra (pick or type any state)"
              className={inputCls}
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <datalist id={datalistId}>
              {stateOptions.map((st) => (
                <option key={st} value={st} />
              ))}
            </datalist>
          </label>
        )}

        {isLocal && (
          <label className="block space-y-1">
            <span className={labelCls} style={{ color: "var(--jm-text-secondary)" }}>
              District / Taluka (Official Scope)
            </span>
            <select
              value={value.jurisdiction_code}
              onChange={(e) => onChange({ jurisdiction_code: e.target.value })}
              className={inputCls}
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              <option value="">All / Custom Area</option>
              {areaOptions.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name} ({j.type.charAt(0) + j.type.slice(1).toLowerCase()})
                </option>
              ))}
            </select>
          </label>
        )}

        {isLocal && (
          <label className="block space-y-1">
            <span className={labelCls} style={{ color: "var(--jm-text-secondary)" }}>
              Specific Area / Ward / Locality
            </span>
            <input
              type="text"
              value={value.area_label}
              onChange={(e) => onChange({ area_label: e.target.value })}
              placeholder="e.g. Ward 5, Station Road, Bhokar"
              className={inputCls}
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </label>
        )}

        {isLocal && (
          <label className="block space-y-1">
            <span className={labelCls} style={{ color: "var(--jm-text-secondary)" }}>
              Assigned Department
            </span>
            <select
              value={value.department_id}
              onChange={(e) => onChange({ department_id: e.target.value })}
              className={inputCls}
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block space-y-1 sm:col-span-2">
          <span className={labelCls} style={{ color: "var(--jm-text-secondary)" }}>
            Work / Responsibility
          </span>
          <input
            type="text"
            maxLength={140}
            value={value.work_description}
            onChange={(e) => onChange({ work_description: e.target.value })}
            placeholder={
              isState
                ? "e.g. Oversees all district admins & escalated SLAs in Maharashtra"
                : isLocal
                  ? "e.g. Handles Ward 5 water leaks & field repair verification"
                  : "e.g. Global system governance, policy rules & AI safety oversight"
            }
            className={inputCls}
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
        </label>
      </div>
    </div>
  );
}
