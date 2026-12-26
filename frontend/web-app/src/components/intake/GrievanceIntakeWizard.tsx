"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Printer,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { isValidEmail, isValidIndianMobile } from "@janmitra/shared";
import { EvidenceUploader } from "@/components/intake/EvidenceUploader";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { VoiceNoteRecorder } from "@/components/intake/VoiceNoteRecorder";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { CharCounterInput, CharCounterTextarea } from "@/components/ui/CharCounterInput";
import { CopyableIdPill } from "@/components/ui/CopyableIdPill";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import {
  analyseDraft,
  createDraft,
  deleteEvidenceFile,
  fetchPublicCategories,
  fetchPublicJurisdictions,
  getDraftById,
  submitGrievanceAtomic,
  updateDraft,
  uploadEvidenceFile,
  type AdvisoryAnalysis,
  type CategoryOption,
  type JurisdictionOption,
  type ReceiptPayload,
  type UploadedEvidenceItem,
} from "@/lib/intakeApi";

const FALLBACK_TALUKAS = [
  "Nanded",
  "Ardhapur",
  "Mudkhed",
  "Bhokar",
  "Umri",
  "Loha",
  "Kandhar",
  "Mukhed",
  "Degloor",
  "Biloli",
  "Dharmabad",
  "Naigaon",
  "Himayatnagar",
  "Hadgaon",
  "Kinwat",
  "Mahoor",
];

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `jm-idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * 5-Step Guided Grievance Intake Wizard (CIT-04 -> CIT-09):
 * 1. Contact (Guest mobile+email, ZERO SMS OTP, ZERO login blockage!)
 * 2. Issue, Location, Voice Note & 10/3/3 Evidence Uploader
 * 3. AI Advisory Review (NO duplicate prompt/warning per PRD v6.0!)
 * 4. 3 Mandatory Unticked Declarations & Idempotent Submit
 * 5. Official Receipt (Copyable GRV ID + Print PDF + Guest warning)
 */
export function GrievanceIntakeWizard({
  mode = "GUEST",
  initialDraftId = null,
}: {
  mode?: "GUEST" | "REGISTERED_CITIZEN";
  initialDraftId?: string | null;
}) {
  const { locale, showToast } = useAppUi();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(mode === "GUEST" ? 1 : 2);
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [guestDraftToken, setGuestDraftToken] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [talukas, setTalukas] = useState<JurisdictionOption[]>([]);

  // Step 1: Guest contact
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");

  // Step 2: Issue, Location & Evidence
  const [issueLanguage, setIssueLanguage] = useState<"en" | "hi" | "mr">(locale);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [talukaCode, setTalukaCode] = useState("IN-MH-NANDED-NANDED");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [categoryId, setCategoryId] = useState("C001");
  const [uploads, setUploads] = useState<UploadedEvidenceItem[]>([]);

  // Step 3: Advisory Review (editable)
  const [analysis, setAnalysis] = useState<AdvisoryAnalysis | null>(null);
  const [reviewedSummary, setReviewedSummary] = useState("");

  // Step 4: 3 Mandatory Unticked Declarations
  const [declAccuracy, setDeclAccuracy] = useState(false);
  const [declEvidence, setDeclEvidence] = useState(false);
  const [declConsequences, setDeclConsequences] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  // Step 5: Receipt
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  useDirtyFormGuard(step < 5 && Boolean(title || description || guestEmail || uploads.length > 0));

  useEffect(() => {
    fetchPublicCategories()
      .then((items) => {
        setCategories(items);
        if (items.length > 0) setCategoryId(items[0]!.category_id);
      })
      .catch(() => {
        // Keep safe manual default if API is offline
      });
    fetchPublicJurisdictions()
      .then((items) => setTalukas(items.filter((i) => i.type === "TALUKA")))
      .catch(() => {
        setTalukas(
          FALLBACK_TALUKAS.map((name) => ({
            code: `IN-MH-NANDED-${name.toUpperCase()}`,
            name,
            type: "TALUKA",
            parent_code: "IN-MH-NANDED",
          })),
        );
      });
  }, []);

  useEffect(() => {
    if (!initialDraftId) return;
    getDraftById(initialDraftId)
      .then((draft) => {
        setDraftId(draft.id);
        setIssueLanguage(draft.locale);
        const p = draft.payload ?? {};
        if (typeof p.title === "string") setTitle(p.title);
        if (typeof p.description === "string") setDescription(p.description);
        if (typeof p.address === "string") setAddress(p.address);
        if (typeof p.landmark === "string") setLandmark(p.landmark);
        if (typeof p.category_id === "string") setCategoryId(p.category_id);
        if (typeof p.taluka_code === "string") setTalukaCode(p.taluka_code);
        if (Array.isArray(draft.uploads)) setUploads(draft.uploads);
        showToast("info", "Saved draft loaded.");
      })
      .catch(() => {
        showToast("error", "Could not load that draft. Starting fresh.");
      });
  }, [initialDraftId, showToast]);

  const ensureDraftCreated = async (): Promise<{ id: string; token: string | null }> => {
    if (draftId) return { id: draftId, token: guestDraftToken };
    const res = await createDraft({
      submission_mode: mode,
      locale: issueLanguage,
      guest_email: mode === "GUEST" ? guestEmail.trim().toLowerCase() : undefined,
      guest_mobile: mode === "GUEST" ? guestMobile.trim() : undefined,
      payload: { title, description, address, landmark, taluka_code: talukaCode },
    });
    const createdId = res.data?.id;
    const token = res.data?.guest_draft_token ?? null;
    if (!createdId) throw new Error("Could not initialize draft.");
    setDraftId(createdId);
    setGuestDraftToken(token);
    return { id: createdId, token };
  };

  const handleStep1Next = async () => {
    setError(null);
    if (!isValidEmail(guestEmail)) {
      const msg = "Please enter a valid email address for your receipt.";
      setError(msg);
      throw new Error(msg);
    }
    if (!isValidIndianMobile(guestMobile)) {
      const msg = "Please enter a valid 10-digit Indian mobile number.";
      setError(msg);
      throw new Error(msg);
    }
    await ensureDraftCreated();
    setStep(2);
  };

  const handleStep2Next = async () => {
    setError(null);
    if (title.trim().length < 4) {
      const msg = "Please provide a clear title (at least 4 characters).";
      setError(msg);
      throw new Error(msg);
    }
    if (description.trim().length < 10) {
      const msg = "Please describe the problem in at least 10 characters.";
      setError(msg);
      throw new Error(msg);
    }
    if (uploads.some((u) => u.scan_status === "REJECTED")) {
      const msg = "Please remove quarantined/rejected files before continuing.";
      setError(msg);
      throw new Error(msg);
    }
    const d = await ensureDraftCreated();
    await updateDraft(
      d.id,
      {
        title: title.trim(),
        description: description.trim(),
        address: address.trim(),
        landmark: landmark.trim(),
        category_id: categoryId,
      },
      d.token,
    );
    try {
      const adv = await analyseDraft(d.id, d.token);
      setAnalysis(adv);
      setReviewedSummary(adv.ai_summary || description.trim());
    } catch {
      setAnalysis(null);
      setReviewedSummary(description.trim());
    }
    setStep(3);
  };

  const handleFinalSubmit = async () => {
    setError(null);
    if (!(declAccuracy && declEvidence && declConsequences)) {
      const msg = "Please accept all three declarations before submitting.";
      setError(msg);
      throw new Error(msg);
    }
    const d = await ensureDraftCreated();
    try {
      const rec = await submitGrievanceAtomic({
        idempotencyKey: idempotencyKeyRef.current,
        guestDraftToken: d.token,
        captchaToken: mode === "GUEST" ? captchaToken : null,
        payload: {
          draft_id: d.id,
          title: title.trim(),
          description: description.trim(),
          language: issueLanguage,
          category_id: categoryId,
          state_code: "IN-MH",
          district_code: "IN-MH-NANDED",
          taluka_code: talukaCode,
          address: address.trim(),
          landmark: landmark.trim(),
          latitude: gps?.lat ?? null,
          longitude: gps?.lng ?? null,
          guest_email: mode === "GUEST" ? guestEmail.trim().toLowerCase() : undefined,
          guest_mobile: mode === "GUEST" ? guestMobile.trim() : undefined,
          accuracy_accepted: declAccuracy,
          evidence_relevance_accepted: declEvidence,
          consequences_accepted: declConsequences,
        },
      });
      setReceipt(rec);
      setStep(5);
      showToast("success", `Submitted! Grievance ID: ${rec.public_reference}`);
    } catch (err) {
      setCaptchaReset((v) => v + 1);
      const msg = err instanceof Error ? err.message : "Submission failed. Please retry.";
      setError(msg);
      throw err;
    }
  };

  const allDeclarationsChecked = declAccuracy && declEvidence && declConsequences;

  return (
    <PublicPageShell
      eyebrow={mode === "GUEST" ? "Submit Without Login (Guest)" : "File a Grievance"}
      title={
        step === 5
          ? "Official Submission Receipt"
          : "File Your Public Grievance"
      }
      subtitle="Attach up to 10 photos, 3 MP4 videos, and 3 PDFs with zero login blockage. Review every detail before confirming."
    >
      {/* 5-step progress indicator */}
      <ol aria-label="Submission steps" className="grid grid-cols-5 gap-2">
        {[
          { n: 1, label: "Contact" },
          { n: 2, label: "Issue & Proof" },
          { n: 3, label: "Review" },
          { n: 4, label: "Declare" },
          { n: 5, label: "Receipt" },
        ].map((s) => {
          const active = step === s.n;
          const done = step > s.n;
          return (
            <li
              key={s.n}
              className="rounded-xl border px-2 py-2 text-center text-[11px] font-bold sm:text-xs"
              style={{
                backgroundColor: active
                  ? "var(--jm-primary)"
                  : done
                    ? "var(--jm-status-ok-bg)"
                    : "var(--jm-surface)",
                borderColor: active
                  ? "var(--jm-primary)"
                  : done
                    ? "var(--jm-status-ok-border)"
                    : "var(--jm-border-subtle)",
                color: active
                  ? "#ffffff"
                  : done
                    ? "var(--jm-status-ok)"
                    : "var(--jm-text-muted)",
              }}
            >
              <span className="tabular-nums">{s.n}.</span>{" "}
              <span className="hidden sm:inline">{s.label}</span>
            </li>
          );
        })}
      </ol>

      {step < 5 && (
        <div
          className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: "var(--jm-bg-ginger-cream)",
            borderColor: "var(--jm-border-subtle)",
            color: "var(--jm-text-secondary)",
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
          <span>No Grievance ID or SLA timer has started yet.</span>
        </div>
      )}

      {/* Step 1: Guest Contact */}
      {step === 1 && (
        <section
          className="space-y-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">Step 1 — Contact for Your Receipt</h2>
            <span
              className="rounded-full px-3 py-1 text-[11px] font-bold"
              style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
            >
              No login · No OTP required
            </span>
          </div>
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            Enter your mobile number and email address to receive your Grievance ID receipt. Full
            media evidence uploads (10 photos, 3 videos, 3 PDFs) are enabled in the next step with{" "}
            <strong style={{ color: "var(--jm-text-primary)" }}>zero login blockage</strong>.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="guest-mobile" className="block text-sm font-semibold">
                Mobile Number (10 digits)
              </label>
              <input
                id="guest-mobile"
                type="tel"
                inputMode="tel"
                value={guestMobile}
                onChange={(e) => setGuestMobile(e.target.value)}
                placeholder="9876543210"
                className="tabular-nums min-h-11 w-full rounded-xl border px-3.5 text-base"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="guest-email" className="block text-sm font-semibold">
                Email Address (for receipt)
              </label>
              <input
                id="guest-email"
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-11 w-full rounded-xl border px-3.5 text-base"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center text-xs font-bold underline"
              style={{ color: "var(--jm-primary)" }}
            >
              Have an account? Sign in instead
            </Link>
            <ActionButton onAction={handleStep1Next}>
              <span>Continue to Issue &amp; Evidence</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ActionButton>
          </div>
        </section>
      )}

      {/* Step 2: Issue, Location & 10/3/3 Evidence */}
      {step === 2 && (
        <section
          className="space-y-5 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">Step 2 — Issue, Location &amp; Evidence</h2>
            <select
              aria-label="Complaint language"
              value={issueLanguage}
              onChange={(e) => setIssueLanguage(e.target.value as "en" | "hi" | "mr")}
              className="min-h-10 rounded-full border px-3 text-xs font-bold"
              style={{ borderColor: "var(--jm-border-strong)" }}
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
            </select>
          </div>

          <CharCounterInput
            label="Issue Title"
            maxLength={120}
            currentLength={title.length}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. No drinking water supply for 3 days"
          />

          <div className="space-y-2">
            <CharCounterTextarea
              label="Detailed Description"
              maxLength={2000}
              currentLength={description.length}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, where, and since when…"
            />
            <VoiceNoteRecorder
              onTranscript={(text) =>
                setDescription((prev) => (prev ? `${prev}\n${text}` : text))
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="intake-category" className="block text-sm font-semibold">
                Category
              </label>
              <select
                id="intake-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-11 w-full rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              >
                {categories.length === 0 ? (
                  <option value="C001">C001 — General Civic Issue</option>
                ) : (
                  categories.map((cat) => (
                    <option key={cat.category_id} value={cat.category_id}>
                      {cat.category_id} — {cat.category_name} ({cat.sla_days}d SLA)
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="intake-taluka" className="block text-sm font-semibold">
                Taluka (Maharashtra · Nanded)
              </label>
              <select
                id="intake-taluka"
                value={talukaCode}
                onChange={(e) => setTalukaCode(e.target.value)}
                className="min-h-11 w-full rounded-xl border px-3 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              >
                {talukas.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              aria-label="Street address or locality"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street / Ward / Locality"
              className="min-h-11 w-full rounded-xl border px-3.5 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Nearby landmark"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Nearby landmark"
                className="min-h-11 min-w-0 flex-1 rounded-xl border px-3.5 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
              <button
                type="button"
                aria-label="Use optional GPS location"
                onClick={() => {
                  if (!navigator.geolocation) {
                    showToast("warning", "GPS is unavailable on this browser.");
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                      showToast("success", "Optional issue coordinates captured.");
                    },
                    () => showToast("warning", "Location permission denied — enter address manually."),
                  );
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border hover:bg-[#f4e9dc]"
                style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-primary)" }}
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <EvidenceUploader
            items={uploads}
            onUploadFile={async (file) => {
              const d = await ensureDraftCreated();
              const uploaded = await uploadEvidenceFile(d.id, file, d.token);
              setUploads((prev) => [...prev, uploaded]);
            }}
            onRemoveFile={async (fileId) => {
              const d = await ensureDraftCreated();
              await deleteEvidenceFile(d.id, fileId, d.token);
              setUploads((prev) => prev.filter((item) => item.id !== fileId));
            }}
          />

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            {mode === "GUEST" ? (
              <ActionButton variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </ActionButton>
            ) : (
              <span />
            )}
            <ActionButton onAction={handleStep2Next}>
              <span>Review Draft</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ActionButton>
          </div>
        </section>
      )}

      {/* Step 3: Advisory Review (STRICTLY NO duplicate prompt per PRD v6.0!) */}
      {step === 3 && (
        <section
          className="space-y-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">Step 3 — Review Your Summary</h2>
          </div>

          {analysis?.suggested_category_id && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 text-sm"
              style={{
                backgroundColor: "var(--jm-bg-ginger-cream)",
                borderColor: "var(--jm-border-subtle)",
              }}
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                  AI Recommended Category (Advisory Only)
                </p>
                <p className="mt-0.5 font-semibold">
                  {analysis.suggested_category_id} — {analysis.suggested_category_name}
                </p>
              </div>
              {analysis.suggested_category_id !== categoryId && (
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => setCategoryId(analysis.suggested_category_id!)}
                >
                  Apply Suggestion
                </ActionButton>
              )}
            </div>
          )}

          <CharCounterTextarea
            label="Editable Complaint Summary"
            maxLength={2000}
            currentLength={reviewedSummary.length}
            value={reviewedSummary}
            onChange={(e) => {
              setReviewedSummary(e.target.value);
              setDescription(e.target.value);
            }}
          />

          {analysis && analysis.follow_up_questions.length > 0 && (
            <div className="rounded-xl border p-4 text-xs" style={{ borderColor: "var(--jm-border-subtle)" }}>
              <p className="font-bold">Optional details that help staff respond faster:</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5" style={{ color: "var(--jm-text-muted)" }}>
                {analysis.follow_up_questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <ActionButton variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Edit Details</span>
            </ActionButton>
            <ActionButton onClick={() => setStep(4)}>
              <span>Continue to Declarations</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ActionButton>
          </div>
        </section>
      )}

      {/* Step 4: 3 Mandatory Unticked Declarations & Final Submit */}
      {step === 4 && (
        <section
          className="space-y-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <h2 className="font-display text-xl font-bold">Step 4 — Confirm 3 Mandatory Declarations</h2>
          <p className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            All three boxes start unchecked. Final submission creates your official Grievance ID
            and starts the SLA timer.
          </p>

          <div className="space-y-3 text-sm">
            {[
              {
                checked: declAccuracy,
                onChange: setDeclAccuracy,
                text: "I confirm that the facts stated in this grievance are accurate to the best of my knowledge.",
              },
              {
                checked: declEvidence,
                onChange: setDeclEvidence,
                text: "I confirm that any attached evidence relates directly to this grievance and is authentic.",
              },
              {
                checked: declConsequences,
                onChange: setDeclConsequences,
                text: "I understand the consequences of submitting a false or misleading complaint.",
              },
            ].map((item) => (
              <label
                key={item.text}
                className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5"
                style={{
                  backgroundColor: item.checked ? "var(--jm-bg-ginger-cream)" : "var(--jm-bg-cream)",
                  borderColor: item.checked ? "var(--jm-primary)" : "var(--jm-border-subtle)",
                }}
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>{item.text}</span>
              </label>
            ))}
          </div>

          {mode === "GUEST" && (
            <TurnstileWidget
              action="guest_submit"
              onVerify={setCaptchaToken}
              resetSignal={captchaReset}
            />
          )}

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <ActionButton variant="outline" onClick={() => setStep(3)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </ActionButton>
            <ActionButton disabled={!allDeclarationsChecked} onAction={handleFinalSubmit}>
              Submit Grievance Officially
            </ActionButton>
          </div>
        </section>
      )}

      {/* Step 5: Official Receipt (CIT-09) */}
      {step === 5 && receipt && (
        <section
          className="space-y-5 rounded-2xl border-2 p-6"
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: "var(--jm-status-ok)",
          }}
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 shrink-0" style={{ color: "var(--jm-status-ok)" }} aria-hidden="true" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-status-ok)" }}>
                Confirmed &amp; Logged
              </p>
              <h2 className="font-display text-2xl font-extrabold">{receipt.title}</h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <CopyableIdPill value={receipt.public_reference} />
            <span className="tabular-nums text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
              SLA Target: {new Date(receipt.resolution_due_at).toLocaleDateString()} ({receipt.sla_days}{" "}
              days)
            </span>
          </div>

          <dl className="grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>Department</dt>
              <dd className="font-bold">{receipt.department_name}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>Category</dt>
              <dd className="font-bold">{receipt.category_name}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>Status</dt>
              <dd className="font-bold">{receipt.status}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>Evidence Attached</dt>
              <dd className="tabular-nums font-bold">
                {receipt.evidence_counts.IMAGE} Photos · {receipt.evidence_counts.VIDEO} Videos ·{" "}
                {receipt.evidence_counts.PDF} PDFs
              </dd>
            </div>
          </dl>

          {receipt.guest_receipt_warning && (
            <p
              className="rounded-xl border px-4 py-3 text-xs font-bold"
              style={{
                backgroundColor: "var(--jm-status-warn-bg)",
                borderColor: "var(--jm-status-warn-border)",
                color: "var(--jm-status-warn)",
              }}
            >
              {receipt.guest_receipt_warning}
            </p>
          )}

          <div className="flex flex-wrap gap-2 print:hidden">
            <ActionButton variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save PDF Receipt</span>
            </ActionButton>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              Return Home
            </Link>
          </div>
        </section>
      )}
    </PublicPageShell>
  );
}
