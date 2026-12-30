import {
  Activity,
  BarChart3,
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
  // Extensions (1–7) right at top
  { href: "/admin/local/queue", label: "Complaints & Cases (Ext 3·4·7)", icon: Inbox, group: "Extensions (1–7)" },
  { href: "/admin/local/hotspots", label: "Repeat Problem Areas (Ext 6)", icon: Flame, group: "Extensions (1–7)" },
  { href: "/admin/local/insights", label: "Area & Duplicate Stats", icon: BarChart3, requiredPerm: "stats.scope.read", group: "Extensions (1–7)" },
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

export function formatRoleLabel(role: string | null | undefined): string {
  if (role === "developer_main_admin") return "Developer Main Admin";
  if (role === "state_admin") return "State Admin";
  if (role === "district_municipal_admin") return "District / Municipal Admin";
  if (role === "citizen") return "Citizen";
  return "Staff";
}
