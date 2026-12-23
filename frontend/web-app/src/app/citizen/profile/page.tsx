"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Link2, ShieldCheck } from "lucide-react";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { SkeletonCard } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import {
  fetchProfileMe,
  linkGuestGrievance,
  updateProfileMe,
} from "@/lib/citizenApi";

/** CIT-15 Citizen Profile — edit name/language, link guest grievance, jump to /profile/security. */
export default function CitizenProfilePage() {
  const { setLocale, showToast } = useAppUi();
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const [name, setName] = useState("");
  const [lang, setLang] = useState<"en" | "hi" | "mr">("en");
  const [email, setEmail] = useState<string | null>(null);
  const [mobile, setMobile] = useState<string | null>(null);
  const [guestRef, setGuestRef] = useState("");

  useEffect(() => {
    fetchProfileMe()
      .then((res) => {
        const d = res.data;
        if (!d) return;
        setName(d.display_name);
        setLang(d.preferred_language);
        setEmail(d.email);
        setMobile(d.mobile_e164);
      })
      .catch(() => setUnauth(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <PublicPageShell
        eyebrow="Citizen Profile"
        title="Profile & Preferences"
        subtitle="Manage your display details and link prior guest grievances."
      >
        <SkeletonCard />
      </PublicPageShell>
    );
  }

  if (unauth) {
    return (
      <PublicPageShell
        eyebrow="Citizen Profile"
        title="Sign in required"
        subtitle="Sign in to view or edit your profile."
      >
        <Link
          href="/login?redirect=/citizen/profile"
          className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--jm-primary)" }}
        >
          Citizen Login
        </Link>
      </PublicPageShell>
    );
  }

  return (
    <PublicPageShell
      eyebrow="Citizen Profile"
      title="Profile & Preferences"
      subtitle="Verified email/mobile changes require re-verification in Account Security."
    >
      <section
        className="space-y-4 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <h2 className="font-display text-lg font-bold">Personal Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="prof-name" className="block text-sm font-semibold">Full Name</label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-11 w-full rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-lang" className="block text-sm font-semibold">Preferred Language</label>
            <select
              id="prof-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value as "en" | "hi" | "mr")}
              className="min-h-11 w-full rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
            </select>
          </div>
        </div>
        <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          Verified email: <strong>{email ?? "—"}</strong> · Mobile: <strong>{mobile ?? "—"}</strong>
        </p>
        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <Link
            href="/profile/security"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold underline"
            style={{ color: "var(--jm-primary)" }}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Password, Sessions &amp; Delete Account</span>
          </Link>
          <ActionButton
            onAction={async () => {
              try {
                await updateProfileMe({ display_name: name, preferred_language: lang });
                setLocale(lang);
                showToast("success", "Profile updated.");
              } catch (err) {
                showToast("error", err instanceof Error ? err.message : "Could not save profile.");
                throw err;
              }
            }}
          >
            Save Profile
          </ActionButton>
        </div>
      </section>

      <section
        className="space-y-3 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
      >
        <h2 className="font-display inline-flex items-center gap-2 text-lg font-bold">
          <Link2 className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
          <span>Link a Prior Guest Grievance</span>
        </h2>
        <p className="text-xs" style={{ color: "var(--jm-text-muted)" }}>
          If you previously submitted as a Guest using the same verified email address, enter your
          Grievance ID below to bring it into your dashboard.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={guestRef}
            onChange={(e) => setGuestRef(e.target.value)}
            placeholder="GRV-2026-A1B2C3D4"
            className="tabular-nums min-h-11 flex-1 rounded-xl border px-3 text-sm uppercase"
            style={{ borderColor: "var(--jm-border-strong)" }}
          />
          <ActionButton
            onAction={async () => {
              try {
                await linkGuestGrievance(guestRef);
                showToast("success", "Guest grievance linked to your account.");
                setGuestRef("");
              } catch (err) {
                showToast(
                  "error",
                  err instanceof Error ? err.message : "Could not link guest grievance.",
                );
                throw err;
              }
            }}
          >
            Link Grievance
          </ActionButton>
        </div>
      </section>
    </PublicPageShell>
  );
}
