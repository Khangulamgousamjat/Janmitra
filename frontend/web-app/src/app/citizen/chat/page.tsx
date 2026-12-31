"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CitizenWorkspaceShell } from "@/components/citizen/CitizenWorkspaceShell";
import { CitizenChatPortal } from "@/components/intake/CitizenChatPortal";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { fetchMe, type AuthUserProfile } from "@/lib/authApi";

/**
 * Logged-in Citizen AI Chatbot & Live Talking Voice Call Workspace (/citizen/chat).
 * Auto-links every voice or chat grievance directly to the signed-in citizen account
 * (skips guest email/mobile questions, attaches CSRF safely, shows PNG/PDF receipt & My Grievances link).
 */
export default function CitizenChatWorkspacePage() {
  const router = useRouter();
  const { lastLogoutEventAt } = useAppUi();
  const mountLogoutAtRef = useRef<number | null>(lastLogoutEventAt);
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void fetchMe({ skipIdleRefresh: true })
      .then((res) => {
        if (cancelled) return;
        setUser(res.data?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (lastLogoutEventAt === null || lastLogoutEventAt === mountLogoutAtRef.current) return;
    setUser(null);
    router.replace("/login");
  }, [lastLogoutEventAt, router]);

  if (loading) {
    return (
      <CitizenWorkspaceShell
        title="AI Chat & Voice Call"
        subtitle="Talk or type in English, Hindi, Marathi, or Hinglish — auto-linked to your account."
      >
        <SkeletonCard />
      </CitizenWorkspaceShell>
    );
  }

  if (!user) {
    return (
      <PublicPageShell
        eyebrow="Citizen AI Assistant"
        title="Sign in to link complaints to your account"
        subtitle="Or continue without logging in using the public Guest Chat."
      >
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            Sign in so your AI chat &amp; voice grievances save directly under My Grievances without re-entering email or mobile.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/login?redirect=/citizen/chat"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              Citizen Login
            </Link>
            <Link
              href="/chat"
              className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              Continue as Guest
            </Link>
          </div>
        </div>
      </PublicPageShell>
    );
  }

  return (
    <CitizenWorkspaceShell
      fullWidth
      title="AI Chat & Voice Call"
      subtitle="Speak or type in English, Hindi, Marathi, or Hinglish — linked to your account."
    >
      <CitizenChatPortal citizenMode />
    </CitizenWorkspaceShell>
  );
}
