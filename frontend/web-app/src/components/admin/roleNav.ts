import {
  Activity,
  BarChart3,
  CalendarClock,
  Flame,
  Inbox,
  LayoutDashboard,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  requiredPerm?: string;
  group?: string;
}

export const LOCAL_NAV_ITEMS: AdminNavItem[] = [
  // Overview
  { href: "/admin/local", label: "System Overview", icon: LayoutDashboard, group: "Overview" },
  // Governance & Cases right at top
  { href: "/admin/local/queue", label: "Complaints & Cases", icon: Inbox, group: "Governance & Cases" },
  { href: "/admin/local/schedule", label: "Job Schedule & Clashes", icon: CalendarClock, group: "Governance & Cases" },
  { href: "/admin/local/hotspots", label: "Repeat Problem Areas", icon: Flame, group: "Governance & Cases" },
  { href: "/admin/local/insights", label: "Area & Duplicate Stats", icon: BarChart3, requiredPerm: "stats.scope.read", group: "Governance & Cases" },
  // Logs & AI
  { href: "/admin/observability", label: "AI Decision Steps", icon: Activity, requiredPerm: "agent.traces.read", group: "Logs & AI" },
  { href: "/traces", label: "Live AI Traces", icon: Radio, group: "Logs & AI" },
  // Account
  { href: "/profile/security", label: "My Password & Security", icon: ShieldCheck, group: "Account" },
];

export function getNavItemsForRole(role: string | null | undefined): AdminNavItem[] {
  if (role === "developer_main_admin") return MAIN_NAV_ITEMS;
  if (role === "state_admin") return STATE_NAV_ITEMS;
  return LOCAL_NAV_ITEMS;
}

export { formatRoleLabel } from "@/lib/formatLabels";
