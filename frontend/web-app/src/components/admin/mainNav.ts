import {
  Activity,
  Cpu,
  FileText,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";

export const MAIN_NAV_ITEMS = [
  { href: "/admin/main", label: "System Overview", icon: LayoutDashboard },
  { href: "/admin/main/users", label: "Accounts & Roles", icon: Users, requiredPerm: "account.global.manage" },
  { href: "/admin/main/rbac", label: "RBAC Flags", icon: KeyRound, requiredPerm: "policy.config.manage" },
  { href: "/admin/main/config", label: "Config & Assets", icon: Settings2, requiredPerm: "policy.config.manage" },
  { href: "/admin/main/audit", label: "Audit & Security", icon: FileText, requiredPerm: "audit.read" },
  { href: "/admin/main/ops", label: "Tech & AI Ops", icon: Cpu, requiredPerm: "platform.ops.manage" },
  { href: "/admin/state/announcements", label: "Updates Ticker", icon: Megaphone, requiredPerm: "announcements.manage" },
  { href: "/admin/observability", label: "AI Trace (ADM-09)", icon: Activity, requiredPerm: "agent.traces.read" },
  { href: "/profile/security", label: "Security & Password", icon: ShieldCheck },
];
