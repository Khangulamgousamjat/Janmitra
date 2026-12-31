import {
  Activity,
  BarChart3,
  CalendarClock,
  Cpu,
  FileText,
  Flame,
  GitCompareArrows,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Radio,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AdminNavItem } from "@/components/admin/roleNav";

export const MAIN_NAV_ITEMS: AdminNavItem[] = [
  // Overview first
  { href: "/admin/main", label: "System Overview", icon: LayoutDashboard, group: "Overview" },
  // Governance & Cases right at top for instant access
  { href: "/admin/main/policy-live", label: "Policy & Rules", icon: GitCompareArrows, requiredPerm: "policy.config.manage", group: "Governance & Cases" },
  { href: "/admin/main/security-defense", label: "AI Safety Guard", icon: ShieldAlert, requiredPerm: "audit.read", group: "Governance & Cases" },
  { href: "/admin/local/queue", label: "Complaints & Cases", icon: Inbox, group: "Governance & Cases" },
  { href: "/admin/local/schedule", label: "Job Schedule & Clashes", icon: CalendarClock, group: "Governance & Cases" },
  { href: "/admin/local/hotspots", label: "Repeat Problem Areas", icon: Flame, group: "Governance & Cases" },
  { href: "/admin/local/insights", label: "Area & Duplicate Stats", icon: BarChart3, requiredPerm: "stats.scope.read", group: "Governance & Cases" },
  // System & Content
  { href: "/admin/main/users", label: "Staff & Users", icon: Users, requiredPerm: "account.global.manage", group: "System & Content" },
  { href: "/admin/main/rbac", label: "User Permissions", icon: KeyRound, requiredPerm: "policy.config.manage", group: "System & Content" },
  { href: "/admin/main/config", label: "Site Settings & Logos", icon: Settings2, requiredPerm: "policy.config.manage", group: "System & Content" },
  { href: "/admin/state/announcements", label: "Home News Bar", icon: Megaphone, requiredPerm: "announcements.manage", group: "System & Content" },
  // Logs & AI
  { href: "/admin/observability", label: "AI Decision Steps", icon: Activity, requiredPerm: "agent.traces.read", group: "Logs & AI" },
  { href: "/traces", label: "Live AI Traces", icon: Radio, group: "Logs & AI" },
  { href: "/admin/main/audit", label: "Activity & Security Logs", icon: FileText, requiredPerm: "audit.read", group: "Logs & AI" },
  { href: "/admin/main/ops", label: "System Health & AI", icon: Cpu, requiredPerm: "platform.ops.manage", group: "Logs & AI" },
  // Account
  { href: "/profile/security", label: "My Password & Security", icon: ShieldCheck, group: "Account" },
];
