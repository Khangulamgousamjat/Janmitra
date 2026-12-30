/**
 * Clean human-readable formatters so raw snake_case / UPPER_SNAKE_CASE codes
 * (like `district_municipal_admin`, `intake_agent`, `ELIGIBLE_FOR_SAFE_ROUTING`,
 * `lexical_fallback`, `PENDING_VERIFICATION`, `AUTONOMOUS_ROUTE_AND_ASSIGN`)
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
  "NLP",
  "ADM",
  "SA",
  "DEV",
  "OK",
  "UI",
  "UX",
  "UTC",
  "IST",
  "SHA",
  "NCC",
  "WAF",
  "CSRF",
  "CORS",
  "SMTP",
  "CPU",
  "RAM",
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

/** Formats agent/node slugs (`intake_agent`, `intake_and_rag`, `priority_sla`) cleanly. */
export function formatAgentLabel(name: string | null | undefined): string {
  const raw = (name ?? "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "intake_and_rag") return "Intake & RAG";
  if (lower === "rag_context_agent") return "RAG Context Agent";
  if (lower === "priority_sla") return "Priority & SLA";
  if (lower === "ai_system") return "AI System";
  return toTitleWords(raw.replace(/\band\b/gi, "&"));
}

/**
 * Replaces embedded `word_word` / `UPPER_SNAKE_CASE` tokens inside backend prose
 * without corrupting URLs, email addresses, Grievance IDs (`GRV-2026-...`), or rule IDs (`C009`).
 */
export function humanizeText(text: string | null | undefined): string {
  if (!text) return "";
  // Skip URLs and email addresses so links/contacts stay verbatim.
  const parts = String(text).split(/(https?:\/\/\S+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g);
  return parts
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment; // URL or email verbatim
      return segment
        .replace(/->/g, "→")
        .replace(/\b([A-Za-z]+_[A-Za-z0-9_]+)=(True|False)\b/gi, (_m, k: string, v: string) => {
          return `${toTitleWords(k)}: ${v.toLowerCase() === "true" ? "Yes" : "No"}`;
        })
        .replace(/\b([A-Za-z]+_[A-Za-z0-9_]+)=([A-Za-z0-9_]+)\b/g, (_m, k: string, v: string) => {
          return `${toTitleWords(k)}: ${toTitleWords(v)}`;
        })
        .replace(/\bDecision=([A-Z0-9_]+)\b/g, (_m, v: string) => {
          return `Decision: ${toTitleWords(v)}`;
        })
        .replace(/\bsentiment=([A-Za-z_]+)\b/gi, (_m, v: string) => {
          return `sentiment: ${toTitleWords(v)}`;
        })
        .replace(/\b[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+\b/g, (token) => {
          // Preserve single technical prefixes like GRV_... only if needed; otherwise make clean words.
          return toTitleWords(token);
        })
        .replace(/\b(MEDIUM|HIGH|LOW|CRITICAL|COMPLETED|FAILED|OPEN|CLOSED|RESOLVED|ASSIGNED|SUBMITTED|PENDING)\b/g, (tok) => {
          return tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
        });
    })
    .join("");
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
    case "PENDING_REVIEW":
      return "Pending Review";
    case "PENDING_OFFICER_REVIEW":
      return "Pending Officer Review";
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
    case "COMPLETED":
      return "Completed";
    case "EXECUTED_SAFE":
      return "Executed Safe";
    case "ELIGIBLE_FOR_SAFE_ROUTING":
      return "Eligible For Safe Routing";
    case "HUMAN_REVIEW_REQUIRED":
      return "Human Review Required";
    case "SENSITIVE_NEVER_AUTO_CLOSE":
      return "Sensitive (Never Auto-Close)";
    case "OK":
      return "OK";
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
