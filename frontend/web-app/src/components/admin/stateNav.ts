import {
  Activity,
  BarChart3,
  CalendarClock,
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
  // Governance & Cases right at top
  { href: "/admin/local/queue", label: "Complaints & Cases", icon: Inbox, group: "Governance & Cases" },
  { href: "/admin/local/schedule", label: "Job Schedule & Clashes", icon: CalendarClock, group: "Governance & Cases" },
  { href: "/admin/local/hotspots", label: "Repeat Problem Areas", icon: Flame, group: "Governance & Cases" },
  { href: "/admin/local/insights", label: "Area & Duplicate Stats", icon: BarChart3, requiredPerm: "stats.scope.read", group: "Governance & Cases" },
  // Management
  { href: "/admin/state/admins", label: "Local Admins", icon: Users, requiredPerm: "account.district.manage", group: "Management" },
  { href: "/admin/state/announcements", label: "Home News Bar", icon: Megaphone, requiredPerm: "announcements.manage", group: "Management" },
  // Logs & AI
  { href: "/admin/observability", label: "AI Decision Steps", icon: Activity, requiredPerm: "agent.traces.read", group: "Logs & AI" },
  { href: "/traces", label: "Live AI Traces", icon: Radio, group: "Logs & AI" },
  // Account
  { href: "/profile/security", label: "My Password & Security", icon: ShieldCheck, group: "Account" },
];
