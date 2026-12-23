import { Activity, LayoutDashboard, Megaphone, ShieldCheck, Users } from "lucide-react";

export const STATE_NAV_ITEMS = [
  { href: "/admin/state", label: "State Overview", icon: LayoutDashboard },
  { href: "/admin/state/announcements", label: "Updates Ticker", icon: Megaphone, requiredPerm: "announcements.manage" },
  { href: "/admin/state/admins", label: "Local Admins", icon: Users, requiredPerm: "account.district.manage" },
  { href: "/admin/observability", label: "AI Trace (ADM-09)", icon: Activity, requiredPerm: "agent.traces.read" },
  { href: "/profile/security", label: "Security & Password", icon: ShieldCheck },
];
