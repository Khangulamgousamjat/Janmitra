"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Home, KeyRound, LogOut, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { JanMitraLogo } from "@/components/brand/JanMitraLogo";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import { formatRoleLabel, getNavItemsForRole } from "@/components/admin/roleNav";
import { ActiveSessionsCard } from "@/components/auth/ActiveSessionsCard";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import {
  confirmDeleteAccount,
  fetchMe,
  listActiveSessions,
  logoutAccount,
  requestDeleteAccountOtp,
  revokeOtherSessions,
  revokeSession,
  type ActiveSessionItem,
  type AuthUserProfile,
} from "@/lib/authApi";
import { getSessionPreview, subscribeSessionPreview } from "@/lib/csrfStore";
import { broadcastLogout } from "@/lib/logoutChannel";
import { isStaffRole } from "@/lib/safeRedirect";

/**
 * CIT-16 Account Security Page (shared for Citizen & Staff/Admin):
 * - Change My Password modal (ALL 4 login roles)
 * - Active Sessions list & revoke (v7.7)
 * - Citizen-only Delete Account with mandatory Email OTP (Admin blocked server- & UI-side)
 */
export default function AccountSecurityPage() {
  const router = useRouter();
  const { showToast, lastLogoutEventAt, lastLogoutDoor } = useAppUi();
  const mountLogoutAtRef = useRef<number | null>(lastLogoutEventAt);
  const sessionPreview = useSyncExternalStore(
    subscribeSessionPreview,
    getSessionPreview,
    () => null,
  );

  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delMaskedEmail, setDelMaskedEmail] = useState("");
  const [delReason, setDelReason] = useState("");
  const [delOtpSent, setDelOtpSent] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setUnauth(false);
    try {
      const me = await fetchMe();
      setUser(me.data?.user ?? null);
      const sess = await listActiveSessions();
      setSessions(sess.data?.items ?? []);
    } catch {
      setUnauth(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Cross-tab logout sync (BroadcastChannel 'jm-auth-logout' / UX-013)
  useEffect(() => {
    if (lastLogoutEventAt === null || lastLogoutEventAt === mountLogoutAtRef.current) return;
    const targetLogin =
      lastLogoutDoor === "staff" || (user !== null && user.role !== "citizen")
        ? "/staff/login"
        : "/login";
    setUser(null);
    setSessions([]);
    setUnauth(true);
    router.replace(targetLogin);
  }, [lastLogoutEventAt, lastLogoutDoor, user, router]);

  const handleLogout = async () => {
    const isStaff = user !== null && user.role !== "citizen";
    try {
      await logoutAccount();
      broadcastLogout(isStaff ? "staff" : "citizen");
      showToast("success", "Signed out cleanly.");
      router.replace(isStaff ? "/staff/login" : "/login");
    } catch {
      showToast("error", "Could not sign out right now.");
    }
  };

  const activeRole = user?.role ?? sessionPreview?.role ?? null;
  const renderShell = (title: string, subtitle: string, content: ReactNode) => {
    if (isStaffRole(activeRole)) {
      return (
        <AdminWorkspaceShell
          title={title}
          subtitle={subtitle}
          permissions={user?.permissions ?? sessionPreview?.permissions}
          roleLabel={formatRoleLabel(activeRole)}
          navItems={getNavItemsForRole(activeRole)}
        >
          {content}
        </AdminWorkspaceShell>
      );
    }
    if (activeRole === "citizen") {
      return (
        <CitizenWorkspaceShell title={title} subtitle={subtitle}>
          {content}
        </CitizenWorkspaceShell>
      );
    }
    if (loading) {
      return (
        <div className="min-h-dvh lg:flex" style={{ backgroundColor: "var(--jm-bg-cream)" }}>
          <aside
            className="hidden w-[272px] shrink-0 flex-col justify-between gap-4 border-r p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh"
            style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
          >
            <div className="space-y-4">
              <Link href="/" className="block">
                <JanMitraLogo compact />
              </Link>
              <span
                className="inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
              >
                Account Security
              </span>
              <nav aria-label="Security loading navigation" className="space-y-1">
                <span
                  className="flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--jm-primary)" }}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Security &amp; Password</span>
                </span>
              </nav>
            </div>
            <Link
              href="/"
              className="flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-[#f4e9dc]"
              style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-text-primary)" }}
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Home Portal</span>
            </Link>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <header
              className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 sm:px-6"
              style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
            >
              <div>
                <h1 className="font-display text-lg font-extrabold sm:text-xl">{title}</h1>
                <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>{subtitle}</p>
              </div>
              <Link
                href="/"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold lg:hidden"
                style={{ borderColor: "var(--jm-border-subtle)", color: "var(--jm-primary)" }}
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Home</span>
              </Link>
            </header>
            <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 space-y-5 p-4 sm:p-6">
              {content}
            </main>
          </div>
        </div>
      );
    }
    return (
      <PublicPageShell eyebrow="Account Security" title={title} subtitle={subtitle}>
        {content}
      </PublicPageShell>
    );
  };

  if (loading) {
    return renderShell(
      "Security & Active Devices",
      "Manage your password, active sessions, and privacy controls.",
      <>
        <SkeletonCard />
        <SkeletonCard />
      </>,
    );
  }

  if (unauth || !user) {
    return (
      <PublicPageShell
        eyebrow="Account Security"
        title="Sign in required"
        subtitle="Please sign in to manage your password and active sessions."
      >
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            You are not currently signed in.
          </p>
          <div className="flex gap-2">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              Citizen Login
            </Link>
          </div>
        </div>
      </PublicPageShell>
    );
  }

  return renderShell(
    `Security — ${user.display_name}`,
    `Role: ${user.role} · Email: ${user.email_masked}`,
    <>
      {/* Password & Sign Out */}
      <section
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
          >
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold">Password &amp; Session Control</h2>
            <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
              Change your password anytime or sign out across all browser tabs.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton onClick={() => setPwdOpen(true)}>Change My Password</ActionButton>
          <ActionButton variant="outline" onAction={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </ActionButton>
        </div>
      </section>

      {/* Active Sessions */}
      <ActiveSessionsCard
        sessions={sessions}
        onRevoke={async (id) => {
          await revokeSession(id);
          showToast("success", "Session revoked.");
          await loadData();
        }}
        onRevokeOthers={async () => {
          const res = await revokeOtherSessions();
          showToast("success", `Signed out ${res.data?.revoked_count ?? 0} other device(s).`);
          await loadData();
        }}
      />

      {/* Citizen-only Delete Account */}
      {user.role === "citizen" && (
        <section
          className="rounded-2xl border p-6"
          style={{
            backgroundColor: "var(--jm-status-danger-bg)",
            borderColor: "var(--jm-status-danger-border)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <h2
                className="font-display flex items-center gap-2 text-lg font-bold"
                style={{ color: "var(--jm-status-danger)" }}
              >
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <span>Delete Citizen Account</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
                Requires immediate Email OTP confirmation. Your name, email, mobile number, and
                password are removed and all sessions end immediately. Official grievance history
                and audit logs are preserved as required by policy.
              </p>
            </div>
            <ActionButton
              variant="danger"
              onClick={() => {
                setDelOtpSent(false);
                setDelError(null);
                setDelOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Account</span>
            </ActionButton>
          </div>
        </section>
      )}

      <ChangePasswordModal
        open={pwdOpen}
        onClose={() => setPwdOpen(false)}
        onChanged={() => void loadData()}
      />

      <ModalPortal
        open={delOpen}
        title="Confirm Account Deletion"
        onClose={() => setDelOpen(false)}
      >
        {!delOtpSent ? (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--jm-text-secondary)" }}>
              This permanently deactivates your login and anonymises your personal profile.
              Official grievance records are retained in anonymised form.
            </p>
            <textarea
              value={delReason}
              onChange={(e) => setDelReason(e.target.value)}
              placeholder="Optional reason for leaving"
              className="min-h-20 w-full rounded-xl border p-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <div className="flex justify-end gap-2">
              <ActionButton variant="outline" onClick={() => setDelOpen(false)}>
                Cancel
              </ActionButton>
              <ActionButton
                variant="danger"
                onAction={async () => {
                  const res = await requestDeleteAccountOtp();
                  setDelMaskedEmail(res.data?.email_masked ?? user.email_masked);
                  setDelOtpSent(true);
                }}
              >
                Send Deletion OTP
              </ActionButton>
            </div>
          </div>
        ) : (
          <OtpCodeInput
            maskedEmail={delMaskedEmail}
            submitLabel="Permanently Delete Account"
            error={delError}
            onSubmit={async (otp) => {
              setDelError(null);
              try {
                await confirmDeleteAccount({ otp, reason: delReason });
                broadcastLogout();
                showToast("success", "Account deleted and personal data anonymised.");
                setDelOpen(false);
                router.push("/");
              } catch (err) {
                setDelError(err instanceof Error ? err.message : "Could not delete account.");
                throw err;
              }
            }}
            onResend={async () => {
              const res = await requestDeleteAccountOtp();
              return res.data?.resend_cooldown_seconds ?? 60;
            }}
          />
        )}
      </ModalPortal>
    </>,
  );
}
