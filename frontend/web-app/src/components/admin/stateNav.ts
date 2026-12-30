import {
  Activity,
  BarChart3,
  Flame,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Radio,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AdminNavItem } from "@/components/admin/roleNav";

export const STATE_NAV_ITEMS: AdminNavItem[] = [
  // Overview first
  { href: "/admin/state", label: "System Overview", icon: LayoutDashboard, group: "Overview" },
  // Extensions (1–7) right at top
  { href: "/admin/local/queue", label: "Complaints & Cases (Ext 3·4·7)", icon: Inbox, group: "Extensions (1–7)" },
  { href: "/admin/local/hotspots", label: "Repeat Problem Areas (Ext 6)", icon: Flame, group: "Extensions (1–7)" },
  { href: "/admin/local/insights", label: "Area & Duplicate Stats", icon: BarChart3, requiredPerm: "stats.scope.read", group: "Extensions (1–7)" },
  // Management
  { href: "/admin/state/admins", label: "Local Admins", icon: Users, requiredPerm: "account.district.manage", group: "Management" },
  { href: "/admin/state/announcements", label: "Home News Bar", icon: Megaphone, requiredPerm: "announcements.manage", group: "Management" },
  // Logs & AI
  { href: "/admin/observability", label: "AI Decision Steps", icon: Activity, requiredPerm: "agent.traces.read", group: "Logs & AI" },
  { href: "/traces", label: "Live AI Traces", icon: Radio, group: "Logs & AI" },
  // Account
  { href: "/profile/security", label: "My Password & Security", icon: ShieldCheck, group: "Account" },
];
