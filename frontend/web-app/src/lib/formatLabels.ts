/**
 * Clean human-readable formatters so raw snake_case / UPPER_SNAKE_CASE codes
 * (like `district_municipal_admin`, `PENDING_VERIFICATION`, `STAFF_MFA_LOGIN_SUCCESS`)
 * never leak into the UI with underscores.
 */

const ACRONYMS = new Set([
  "MFA",
  "OTP",
  "AI",
  "SLA",
  "PDF",
  "API",
  "URL",
  "ID",
  "RBAC",
  "GPS",
  "SMS",
  "CSV",
  "JSON",
  "HTML",
  "HTTP",
  "PII",
  "RAG",
  "LLM",
  "ADM",
  "SA",
  "DEV",
]);

function toTitleWords(raw: string): string {
  const cleaned = raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned
    .split(" ")
    .map((word) => {
      const upper = word.toUpperCase();
      if (ACRONYMS.has(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

export function formatRoleLabel(role: string | null | undefined): string {
  switch ((role ?? "").trim().toLowerCase()) {
    case "developer_main_admin":
      return "Developer Main Admin";
    case "state_admin":
      return "State Admin";
    case "district_municipal_admin":
      return "District Municipal Admin";
    case "citizen":
      return "Citizen";
    case "ai_system":
      return "AI System";
    case "guest":
      return "Guest";
    case "":
      return "Staff";
    default:
      return toTitleWords(String(role));
  }
}

export function formatStatusLabel(status: string | null | undefined): string {
  switch ((status ?? "").trim().toUpperCase()) {
    case "ACTIVE":
      return "Active";
    case "BLOCKED":
      return "Blocked";
    case "DEACTIVATED":
      return "Deactivated";
    case "PENDING_VERIFICATION":
      return "Pending Verification";
    case "SUBMITTED":
      return "Submitted";
    case "ASSIGNED":
      return "Assigned";
    case "IN_PROGRESS":
      return "In Progress";
    case "UNDER_REVIEW":
      return "Under Review";
    case "WAITING_FOR_CITIZEN":
      return "Waiting For Citizen";
    case "READY_FOR_WORK":
      return "Ready For Work";
    case "RESOLVED":
      return "Resolved";
    case "CLOSED":
      return "Closed";
    case "REOPENED":
      return "Reopened";
    case "ESCALATED":
      return "Escalated";
    case "SUCCESS":
      return "Success";
    case "FAILED":
      return "Failed";
    case "":
      return "Unknown";
    default:
      return toTitleWords(String(status));
  }
}

export function formatEventLabel(code: string | null | undefined): string {
  if (!code) return "";
  return toTitleWords(code);
}
