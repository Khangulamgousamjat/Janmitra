import {
  Activity,
  BarChart3,
  Inbox,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import { MAIN_NAV_ITEMS } from "@/components/admin/mainNav";
import { STATE_NAV_ITEMS } from "@/components/admin/stateNav";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  requiredPerm?: string;
}

export const LOCAL_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin/local", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/local/queue", label: "Queue", icon: Inbox },
  { href: "/admin/local/insights", label: "Area & Duplicates", icon: BarChart3, requiredPerm: "stats.scope.read" },
  { href: "/admin/observability", label: "AI Trace (ADM-09)", icon: Activity, requiredPerm: "agent.traces.read" },
  { href: "/profile/security", label: "Security & Password", icon: ShieldCheck },
];

export function getNavItemsForRole(role: string | null | undefined): AdminNavItem[] {
  if (role === "developer_main_admin") return MAIN_NAV_ITEMS;
  if (role === "state_admin") return STATE_NAV_ITEMS;
  return LOCAL_NAV_ITEMS;
}

export function formatRoleLabel(role: string | null | undefined): string {
  if (role === "developer_main_admin") return "Developer Main Admin";
  if (role === "state_admin") return "State Admin";
  if (role === "district_municipal_admin") return "District / Municipal Admin";
  if (role === "citizen") return "Citizen";
  return "Staff";
}
