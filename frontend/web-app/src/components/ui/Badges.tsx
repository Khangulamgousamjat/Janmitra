import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSearch,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { OfficialGrievanceStatus, PriorityLevel } from "@janmitra/shared";

/** Dual-encoded status badge (icon + text — never colour alone, WCAG 2.2 AA). */
export function StatusBadge({ status }: { status: OfficialGrievanceStatus }) {
  const map: Record<
    OfficialGrievanceStatus,
    { bg: string; border: string; fg: string; Icon: typeof Clock }
  > = {
    Submitted: {
      bg: "var(--jm-status-info-bg)",
      border: "var(--jm-status-info-border)",
      fg: "var(--jm-status-info)",
      Icon: Clock,
    },
    "Under AI Analysis": {
      bg: "var(--jm-bg-ginger-cream)",
      border: "var(--jm-border-strong)",
      fg: "var(--jm-primary)",
      Icon: Sparkles,
    },
    "Pending Officer Review": {
      bg: "var(--jm-status-warn-bg)",
      border: "var(--jm-status-warn-border)",
      fg: "var(--jm-status-warn)",
      Icon: FileSearch,
    },
    Assigned: {
      bg: "var(--jm-status-info-bg)",
      border: "var(--jm-status-info-border)",
      fg: "var(--jm-status-info)",
      Icon: UserCheck,
    },
    "In Progress": {
      bg: "var(--jm-status-warn-bg)",
      border: "var(--jm-status-warn-border)",
      fg: "var(--jm-status-warn)",
      Icon: Clock,
    },
    Resolved: {
      bg: "var(--jm-status-ok-bg)",
      border: "var(--jm-status-ok-border)",
      fg: "var(--jm-status-ok)",
      Icon: CheckCircle2,
    },
    Rejected: {
      bg: "var(--jm-status-danger-bg)",
      border: "var(--jm-status-danger-border)",
      fg: "var(--jm-status-danger)",
      Icon: XCircle,
    },
    Closed: {
      bg: "var(--jm-bg-almond)",
      border: "var(--jm-border-strong)",
      fg: "var(--jm-text-primary)",
      Icon: CheckCircle2,
    },
  };

  const cfg = map[status];
  const Icon = cfg.Icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: cfg.bg, borderColor: cfg.border, color: cfg.fg }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const cfg =
    priority === "Critical"
      ? {
          bg: "var(--jm-status-danger-bg)",
          border: "var(--jm-status-danger-border)",
          fg: "var(--jm-status-danger)",
          Icon: AlertCircle,
        }
      : priority === "High"
        ? {
            bg: "var(--jm-status-warn-bg)",
            border: "var(--jm-status-warn-border)",
            fg: "var(--jm-status-warn)",
            Icon: AlertTriangle,
          }
        : {
            bg: "var(--jm-bg-ginger-cream)",
            border: "var(--jm-border-subtle)",
            fg: "var(--jm-text-secondary)",
            Icon: Clock,
          };
  const Icon = cfg.Icon;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold"
      style={{ backgroundColor: cfg.bg, borderColor: cfg.border, color: cfg.fg }}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}

/** Clearly separates AI-generated recommendations from official backend facts. */
export function AiAdvisoryBadge({ label = "AI Suggestion — Advisory Only" }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-dashed px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: "var(--jm-bg-ginger-cream)",
        borderColor: "var(--jm-primary)",
        color: "var(--jm-primary)",
      }}
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
