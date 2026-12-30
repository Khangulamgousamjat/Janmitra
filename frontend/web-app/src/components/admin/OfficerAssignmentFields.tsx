"use client";

import { Phone } from "lucide-react";
import { ShutterSelect } from "@/components/ui/ShutterSelect";
import { StateComboBox } from "@/components/ui/StateComboBox";
import type { PublicDepartment } from "@/lib/publicApi";
import type { JurisdictionOption } from "@/lib/intakeApi";

export interface OfficerAssignmentDraft {
  state_name: string;
  jurisdiction_code: string;
  area_label: string;
  department_id: string;
  work_description: string;
  mobile_number: string;
}

export const EMPTY_ASSIGNMENT: OfficerAssignmentDraft = {
  state_name: "",
  jurisdiction_code: "",
  area_label: "",
  department_id: "",
  work_description: "",
  mobile_number: "",
};

const INDIAN_STATES_SUGGESTIONS = [
  // All 28 States of India (A–Z, with Maharashtra kept at top via seeded states)
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  // All 8 Union Territories of India
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

interface OfficerAssignmentFieldsProps {
  roleCode: string;
  value: OfficerAssignmentDraft;
  onChange: (patch: Partial<OfficerAssignmentDraft>) => void;
  jurisdictions: JurisdictionOption[];
  departments: PublicDepartment[];
  compact?: boolean;
}

/**
 * Shared role-aware location, department, work responsibility & optional contact mobile
 * (contact / future SMS OTP only — strictly NOT used for staff login!).
 */
export function OfficerAssignmentFields({
  roleCode,
  value,
  onChange,
  jurisdictions,
  departments,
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
    ? "min-h-9 w-full rounded-lg border bg-white px-2.5 text-xs outline-none focus:border-[var(--jm-primary)]"
    : "min-h-10 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-[var(--jm-primary)]";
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
          ? "State Admin Location, Contact & Work Scope"
          : isLocal
            ? "Officer Location, Area, Department, Contact & Work Scope"
            : "Global System Admin Contact & Scope"}
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {(isState || isLocal) && (
          <div className="space-y-1">
            <span className={`block ${labelCls}`} style={{ color: "var(--jm-text-secondary)" }}>
              Assigned State
            </span>
            <StateComboBox
              value={value.state_name}
              onChange={(state_name) => onChange({ state_name })}
              options={stateOptions}
              compact={compact}
            />
          </div>
        )}

        <label className="block space-y-1">
          <span className={`block ${labelCls}`} style={{ color: "var(--jm-text-secondary)" }}>
            Mobile Number (Optional · Future SMS OTP)
          </span>
          <div className="relative flex items-center">
            <Phone
              className={`pointer-events-none absolute left-2.5 ${compact ? "h-3.5 w-3.5" : "h-4 w-4"}`}
              style={{ color: "var(--jm-primary)" }}
              aria-hidden="true"
            />
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              value={value.mobile_number}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                onChange({ mobile_number: digits });
              }}
              placeholder="10-digit mobile (e.g. 9876543210)"
              className={`${inputCls} tabular-nums ${compact ? "pl-8" : "pl-9"}`}
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </div>
          <span className="block text-[10px]" style={{ color: "var(--jm-text-muted)" }}>
            Contact &amp; future SMS OTP only — staff login stays email + password + Email OTP.
          </span>
        </label>

        {isLocal && (
          <label className="block space-y-1">
            <span className={`block ${labelCls}`} style={{ color: "var(--jm-text-secondary)" }}>
              District / Taluka (Official Scope)
            </span>
            <ShutterSelect
              fullWidth
              size={compact ? "sm" : "md"}
              value={value.jurisdiction_code}
              onChange={(v) => onChange({ jurisdiction_code: v })}
              ariaLabel="District or Taluka"
              placeholder="All / Custom Area"
              options={[
                { value: "", label: "All / Custom Area" },
                ...areaOptions.map((j) => ({
                  value: j.code,
                  label: `${j.name} (${j.type.charAt(0) + j.type.slice(1).toLowerCase()})`,
                })),
              ]}
            />
          </label>
        )}

        {isLocal && (
          <label className="block space-y-1">
            <span className={`block ${labelCls}`} style={{ color: "var(--jm-text-secondary)" }}>
              Specific Area / Ward / Locality
            </span>
            <input
              type="text"
              autoComplete="off"
              value={value.area_label}
              onChange={(e) => onChange({ area_label: e.target.value })}
              placeholder="e.g. Ward 5, Station Road, Bhokar"
              className={inputCls}
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </label>
        )}

        {isLocal && (
          <label className="block space-y-1 sm:col-span-2">
            <span className={`block ${labelCls}`} style={{ color: "var(--jm-text-secondary)" }}>
              Assigned Department
            </span>
            <ShutterSelect
              fullWidth
              size={compact ? "sm" : "md"}
              value={value.department_id}
              onChange={(v) => onChange({ department_id: v })}
              ariaLabel="Assigned Department"
              placeholder="All Departments"
              options={[
                { value: "", label: "All Departments" },
                ...departments.map((d) => ({
                  value: d.department_id,
                  label: d.name,
                })),
              ]}
            />
          </label>
        )}

        <label className="block space-y-1 sm:col-span-2">
          <span className={`block ${labelCls}`} style={{ color: "var(--jm-text-secondary)" }}>
            Work / Responsibility
          </span>
          <input
            type="text"
            autoComplete="off"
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
