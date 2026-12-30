"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { ReceiptDownloadButtons } from "@/components/ui/ReceiptDownloadButtons";
import { isValidEmail, isValidIndianMobile } from "@janmitra/shared";
import { EvidenceUploader } from "@/components/intake/EvidenceUploader";
import { OfflinePendingBanner } from "@/components/intake/OfflinePendingBanner";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { VoiceNoteRecorder } from "@/components/intake/VoiceNoteRecorder";
import { DynamicSchemaFields } from "@/components/policy/DynamicSchemaFields";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";
import {
  clearPendingSubmission,
  savePendingSubmission,
} from "@/lib/offlineQueue";
import { INTAKE_COPY } from "@/lib/i18nCopy";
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
  structureComplaintText,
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
  initialQuery = null,
}: {
  mode?: "GUEST" | "REGISTERED_CITIZEN";
  initialDraftId?: string | null;
  initialQuery?: string | null;
}) {
  const { locale, showToast } = useAppUi();
  const i = INTAKE_COPY[locale];
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(mode === "GUEST" ? 1 : 2);
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [guestDraftToken, setGuestDraftToken] = useState<string | null>(null);
  const draftPromiseRef = useRef<Promise<{ id: string; token: string | null }> | null>(null);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [talukas, setTalukas] = useState<JurisdictionOption[]>([]);

  // Step 1: Guest contact
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");

  // Step 2: Issue, Location & Evidence
  const [issueLanguage, setIssueLanguage] = useState<"en" | "hi" | "mr">(locale);
  const [rawInput, setRawInput] = useState(initialQuery?.trim() ?? "");
  const [structuring, setStructuring] = useState(false);
  const [structureNotice, setStructureNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState(initialQuery?.trim() ?? "");
  const [talukaCode, setTalukaCode] = useState("IN-MH-NANDED-NANDED");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const gpsReqIdRef = useRef(0);
  const [categoryId, setCategoryId] = useState("C001");
  const [dynamicAnswers, setDynamicAnswers] = useState<Record<string, unknown>>({});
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
    if (draftPromiseRef.current) return draftPromiseRef.current;

    draftPromiseRef.current = (async () => {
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
    })();

    try {
      return await draftPromiseRef.current;
    } catch (err) {
      draftPromiseRef.current = null;
      throw err;
    }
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
        latitude: gps?.lat ?? null,
        longitude: gps?.lng ?? null,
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
    const submitPayload = {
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
      dynamic_answers: dynamicAnswers,
      latitude: gps?.lat ?? null,
      longitude: gps?.lng ?? null,
      guest_email: mode === "GUEST" ? guestEmail.trim().toLowerCase() : undefined,
      guest_mobile: mode === "GUEST" ? guestMobile.trim() : undefined,
      accuracy_accepted: declAccuracy,
      evidence_relevance_accepted: declEvidence,
      consequences_accepted: declConsequences,
    };
    // Save pending payload + stable Idempotency-Key BEFORE sending so disconnects never duplicate!
    savePendingSubmission({
      idempotencyKey: idempotencyKeyRef.current,
      guestDraftToken: d.token,
      payload: submitPayload,
      savedAt: new Date().toISOString(),
      attempts: 1,
      lastError: null,
    });
    try {
      const rec = await submitGrievanceAtomic({
        idempotencyKey: idempotencyKeyRef.current,
        guestDraftToken: d.token,
        captchaToken: mode === "GUEST" ? captchaToken : null,
        payload: submitPayload,
      });
      clearPendingSubmission();
      setReceipt(rec);
      setStep(5);
      showToast("success", `Submitted! Grievance ID: ${rec.public_reference}`);
    } catch (err) {
      // Keep pending submission only for network/timeout drops (clear only on explicit 4xx validation)
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (typeof statusCode === "number" && statusCode >= 400 && statusCode < 500) {
        clearPendingSubmission();
      }
      if (mode === "GUEST" && captchaToken) {
        setCaptchaReset((v) => v + 1);
      }
      const msg = err instanceof Error ? err.message : "Submission failed. Please retry.";
      setError(msg);
      throw err;
    }
  };

  const applyStructuredSuggestions = (res: AdvisoryAnalysis) => {
    if (res.detected_language) {
      setIssueLanguage(res.detected_language === "hinglish" ? "hi" : res.detected_language);
    }
    if (res.suggested_category_id) setCategoryId(res.suggested_category_id);
    if (res.suggested_title) setTitle(res.suggested_title);
    if (res.ai_summary) {
      setDescription(res.ai_summary);
      setReviewedSummary(res.ai_summary);
    }
    const loc = res.extracted_location;
    if (loc?.taluka_code) setTalukaCode(loc.taluka_code);
    if (loc?.address) setAddress(loc.address);
    if (loc?.landmark) setLandmark(loc.landmark);
  };

  const handleAutoStructure = async () => {
    const source = rawInput.trim() || `${title} ${description}`.trim();
    if (source.length < 4) {
      showToast("warning", "Speak or enter at least a short sentence describing your issue.");
      return;
    }
    setError(null);
    setStructureNotice(null);
    setStructuring(true);
    try {
      const res = await structureComplaintText({
        raw_text: source,
        language: issueLanguage,
        address: address.trim(),
        landmark: landmark.trim(),
        taluka_code: talukaCode,
        has_gps: Boolean(gps),
        has_evidence: uploads.length > 0,
      });
      setAnalysis(res);
      applyStructuredSuggestions(res);
      const summaryLine = `Draft filled (${res.suggested_category_name ?? res.suggested_category_id ?? "General"}${
        res.advisory_urgency?.level ? ` · ${res.advisory_urgency.level}` : ""
      }) — review & edit below before submitting.`;
      setStructureNotice({ kind: "success", text: summaryLine });
      showToast("success", "Structured draft filled — review and edit anything before submitting.");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not auto-structure right now. Fill fields manually or retry.";
      setStructureNotice({ kind: "error", text: msg });
      showToast("warning", msg);
    } finally {
      setStructuring(false);
    }
  };

  const allDeclarationsChecked = declAccuracy && declEvidence && declConsequences;

  return (
    <PublicPageShell
      eyebrow={mode === "GUEST" ? i.eyebrowGuest : i.eyebrowCitizen}
      title={step === 5 ? i.titleReceipt : i.titleFiling}
      subtitle={i.subtitle}
    >
      {/* Extension 05: Offline pending submission & reconnect retry banner */}
      <OfflinePendingBanner
        onRecovered={(rec) => {
          setReceipt(rec);
          setStep(5);
        }}
      />

      {/* 5-step progress indicator */}
      <ol aria-label="Submission steps" className="flex flex-wrap gap-1.5 sm:grid sm:grid-cols-5 sm:gap-2">
        {i.steps.map((label, idx) => ({ n: idx + 1, label })).map((s) => {
          const active = step === s.n;
          const done = step > s.n;
          return (
            <li
              key={s.n}
              className="min-w-[72px] flex-1 rounded-xl border px-2 py-2 text-center text-[11px] font-bold sm:text-xs"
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
          <span lang={locale}>{i.noSlaYet}</span>
        </div>
      )}

      {/* Step 1: Guest Contact */}
      {step === 1 && (
        <section
          className="space-y-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 lang={locale} className="font-display text-xl font-bold">{i.step1Title}</h2>
            <span
              lang={locale}
              className="rounded-full px-3 py-1 text-[11px] font-bold"
              style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-primary)" }}
            >
              {i.step1Badge}
            </span>
          </div>
          <p lang={locale} className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            {i.step1Desc}
          </p>

          {initialQuery?.trim() && (
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--jm-status-ok-bg)",
                borderColor: "var(--jm-status-ok-border)",
                color: "var(--jm-status-ok)",
              }}
            >
              Complaint note saved from home bar — enter your contact to structure &amp; review it in Step 2.
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="guest-mobile" lang={locale} className="block text-sm font-semibold">
                {i.mobileLabel}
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
              <label htmlFor="guest-email" lang={locale} className="block text-sm font-semibold">
                {i.emailLabel}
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
              lang={locale}
              className="inline-flex min-h-11 items-center text-xs font-bold underline"
              style={{ color: "var(--jm-primary)" }}
            >
              {i.haveAccount}
            </Link>
            <ActionButton onAction={handleStep1Next}>
              <span lang={locale}>{i.toStep2}</span>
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
            <h2 lang={locale} className="font-display text-xl font-bold">{i.step2Title}</h2>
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

          {/* 01 Conversational Intake: speak or paste messy EN/HI/MR complaint -> auto-structure */}
          <div
            className="space-y-3 rounded-2xl border p-4"
            style={{
              backgroundColor: "var(--jm-bg-ginger-cream)",
              borderColor: "var(--jm-border-strong)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
                <p lang={locale} className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                  {locale === "mr"
                    ? "बोलून किंवा साध्या भाषेत तक्रार सांगा (ऑटो-स्ट्रक्चर)"
                    : locale === "hi"
                      ? "बोलकर या सरल भाषा में शिकायत बताएँ (ऑटो-स्ट्रक्चर)"
                      : "Conversational Intake — Speak or Describe Freely"}
                </p>
              </div>
              {analysis?.advisory_urgency && (
                <span
                  className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor:
                      analysis.advisory_urgency.level === "CRITICAL"
                        ? "var(--jm-status-danger-bg)"
                        : analysis.advisory_urgency.level === "HIGH"
                          ? "var(--jm-status-warn-bg)"
                          : "var(--jm-surface)",
                    borderColor:
                      analysis.advisory_urgency.level === "CRITICAL"
                        ? "var(--jm-status-danger)"
                        : analysis.advisory_urgency.level === "HIGH"
                          ? "var(--jm-status-warn-border)"
                          : "var(--jm-border-subtle)",
                    color:
                      analysis.advisory_urgency.level === "CRITICAL"
                        ? "var(--jm-status-danger)"
                        : analysis.advisory_urgency.level === "HIGH"
                          ? "var(--jm-status-warn)"
                          : "var(--jm-text-primary)",
                  }}
                >
                  Urgency: {analysis.advisory_urgency.level} (Advisory)
                </span>
              )}
            </div>
            <textarea
              aria-label="Speak or paste informal complaint"
              rows={3}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={
                locale === "mr"
                  ? "उदा. आमच्या भागात बस स्थानकाजवळ तीन दिवसांपासून पाणी येत नाही, कृपया मदत करा..."
                  : locale === "hi"
                    ? "उदा. हमारे इलाके में बस स्टैंड के पास तीन दिन से पानी नहीं आ रहा है..."
                    : "e.g. No drinking water near Nanded bus stand since 3 days, huge problem for elders..."
              }
              className="w-full rounded-xl border p-3 text-sm"
              style={{
                backgroundColor: "var(--jm-surface)",
                borderColor: "var(--jm-border-subtle)",
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <VoiceNoteRecorder
                language={issueLanguage}
                onDetectedLanguage={(lang) => setIssueLanguage(lang)}
                onTranscript={(text) => {
                  setRawInput((prev) => (prev ? `${prev}\n${text}` : text));
                }}
                onAudioRecorded={async (blob, filename) => {
                  try {
                    const d = await ensureDraftCreated();
                    const file = new File([blob], filename, { type: blob.type || "audio/webm" });
                    const uploaded = await uploadEvidenceFile(d.id, file, d.token);
                    setUploads((prev) => [...prev, uploaded]);
                  } catch (err) {
                    const msg =
                      err instanceof Error
                        ? err.message
                        : "Could not attach voice note audio — please retry.";
                    showToast("warning", msg);
                    throw err;
                  }
                }}
              />
              <button
                type="button"
                disabled={structuring}
                onClick={() => void handleAutoStructure()}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--jm-primary)" }}
              >
                {structuring ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {structuring
                    ? "Structuring…"
                    : locale === "mr"
                      ? "मसुदा ऑटो-भरा"
                      : locale === "hi"
                        ? "ड्राफ्ट ऑटो-भरें"
                        : "Auto-Structure Draft"}
                </span>
              </button>
            </div>
            {structureNotice && (
              <p
                role={structureNotice.kind === "error" ? "alert" : "status"}
                className="rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor:
                    structureNotice.kind === "success"
                      ? "var(--jm-status-ok-bg)"
                      : "var(--jm-status-warn-bg)",
                  borderColor:
                    structureNotice.kind === "success"
                      ? "var(--jm-status-ok-border)"
                      : "var(--jm-status-warn-border)",
                  color:
                    structureNotice.kind === "success"
                      ? "var(--jm-status-ok)"
                      : "var(--jm-status-warn)",
                }}
              >
                {structureNotice.text}
              </p>
            )}
            {analysis?.missing_details && analysis.missing_details.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {analysis.missing_details.map((m) => (
                  <span
                    key={m.field}
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: "var(--jm-surface)",
                      borderColor: "var(--jm-border-subtle)",
                      color: "var(--jm-text-muted)",
                    }}
                  >
                    Missing: {m.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <CharCounterInput
            label={i.issueTitleLabel}
            maxLength={120}
            currentLength={title.length}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={i.issueTitlePlaceholder}
          />

          <div className="space-y-2">
            <CharCounterTextarea
              label={i.descLabel}
              maxLength={2000}
              currentLength={description.length}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={i.descPlaceholder}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="intake-category" lang={locale} className="block text-sm font-semibold">
                {i.categoryLabel}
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
              <label htmlFor="intake-taluka" lang={locale} className="block text-sm font-semibold">
                {i.talukaLabel}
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
              placeholder={i.addressPlaceholder}
              className="min-h-11 w-full rounded-xl border px-3.5 text-sm"
              style={{ borderColor: "var(--jm-border-strong)" }}
            />
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Nearby landmark"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder={i.landmarkPlaceholder}
                className="min-h-11 min-w-0 flex-1 rounded-xl border px-3.5 text-sm"
                style={{ borderColor: "var(--jm-border-strong)" }}
              />
              <button
                type="button"
                aria-label={gpsLoading ? "Cancel GPS lookup" : "Use optional GPS location"}
                title={gpsLoading ? "Tap to cancel" : "Capture live location"}
                onClick={() => {
                  if (gpsLoading) {
                    gpsReqIdRef.current += 1;
                    setGpsLoading(false);
                    return;
                  }
                  if (!navigator.geolocation) {
                    showToast("warning", "GPS is unavailable on this browser. Enter address manually.");
                    return;
                  }
                  const reqId = gpsReqIdRef.current + 1;
                  gpsReqIdRef.current = reqId;
                  setGpsLoading(true);

                  const applyCoords = (pos: GeolocationPosition, notify: boolean) => {
                    if (gpsReqIdRef.current !== reqId) return;
                    setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                    setGpsLoading(false);
                    if (notify) {
                      showToast(
                        "success",
                        `Location captured: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`,
                      );
                    }
                  };

                  const handleFailure = (err: GeolocationPositionError) => {
                    if (gpsReqIdRef.current !== reqId) return;
                    setGpsLoading(false);
                    if (err.code === 1) {
                      showToast(
                        "warning",
                        "Location permission denied. Allow location in browser settings or enter address manually.",
                      );
                    } else if (err.code === 2) {
                      showToast(
                        "warning",
                        "Location unavailable. Turn on device GPS/Location and retry, or enter address manually.",
                      );
                    } else {
                      showToast(
                        "warning",
                        "Location timed out. Enter address manually or tap again.",
                      );
                    }
                  };

                  // Stage 1: Instant coarse/network/cached fix (< 1s indoors & on mobile 4G).
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      applyCoords(pos, true);
                      // Stage 2: Silently refine accuracy in the background without spinning.
                      navigator.geolocation.getCurrentPosition(
                        (refined) => {
                          if (gpsReqIdRef.current !== reqId) return;
                          setGps({ lat: refined.coords.latitude, lng: refined.coords.longitude });
                        },
                        () => {},
                        { enableHighAccuracy: true, timeout: 8_000, maximumAge: 30_000 },
                      );
                    },
                    (err) => {
                      if (err.code === 1) {
                        handleFailure(err);
                        return;
                      }
                      // Fallback attempt with high accuracy only if network fix failed.
                      navigator.geolocation.getCurrentPosition(
                        (pos) => applyCoords(pos, true),
                        handleFailure,
                        { enableHighAccuracy: true, timeout: 6_000, maximumAge: 60_000 },
                      );
                    },
                    { enableHighAccuracy: false, timeout: 4_000, maximumAge: 600_000 },
                  );
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border hover:bg-[#f4e9dc]"
                style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-primary)" }}
              >
                {gpsLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <DynamicSchemaFields
            categoryId={categoryId}
            talukaName={talukas.find((t) => t.code === talukaCode)?.name ?? ""}
            landmark={landmark}
            values={dynamicAnswers}
            onChange={setDynamicAnswers}
          />

          {gps && (
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: "var(--jm-status-ok-bg)",
                  borderColor: "var(--jm-status-ok-border)",
                  color: "var(--jm-status-ok)",
                }}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  GPS: {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}
                </span>
                <button
                  type="button"
                  aria-label="Clear captured GPS coordinates"
                  onClick={() => setGps(null)}
                  className="ml-1 rounded-full p-0.5 hover:opacity-75"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            </div>
          )}

          <EvidenceUploader
            items={uploads}
            onUploadFile={async (file, onProgress) => {
              const d = await ensureDraftCreated();
              const uploaded = await uploadEvidenceFile(d.id, file, d.token, onProgress);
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
                <span lang={locale}>{i.back}</span>
              </ActionButton>
            ) : (
              <span />
            )}
            <ActionButton onAction={handleStep2Next}>
              <span lang={locale}>{i.reviewDraft}</span>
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" style={{ color: "var(--jm-primary)" }} aria-hidden="true" />
              <h2 lang={locale} className="font-display text-xl font-bold">{i.step3Title}</h2>
            </div>
            {analysis && (
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => {
                  applyStructuredSuggestions(analysis);
                  showToast("success", "All structured suggestions applied.");
                }}
              >
                Apply All Suggestions
              </ActionButton>
            )}
          </div>

          {/* Complete Structured Draft Payload (Category · Urgency · Location · Language) */}
          <dl
            className="grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2"
            style={{
              backgroundColor: "var(--jm-bg-ginger-cream)",
              borderColor: "var(--jm-border-subtle)",
            }}
          >
            <div>
              <dt lang={locale} className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                {i.aiAdvisoryLabel}
              </dt>
              <dd className="mt-0.5 font-semibold">
                {analysis?.suggested_category_id
                  ? `${analysis.suggested_category_id} — ${analysis.suggested_category_name}`
                  : categoryId}
              </dd>
              {analysis?.suggested_category_id && analysis.suggested_category_id !== categoryId && (
                <button
                  type="button"
                  onClick={() => setCategoryId(analysis.suggested_category_id!)}
                  className="mt-1 text-xs font-bold underline"
                  style={{ color: "var(--jm-primary)" }}
                >
                  {i.applySuggestion}
                </button>
              )}
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                Advisory Urgency
              </dt>
              <dd className="mt-0.5 font-semibold">
                {analysis?.advisory_urgency?.level ?? "MEDIUM"}
                {analysis?.detected_language ? ` · ${analysis.detected_language.toUpperCase()}` : ""}
              </dd>
              {analysis?.advisory_urgency?.rationale && (
                <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
                  {analysis.advisory_urgency.rationale}
                </p>
              )}
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                Structured Title
              </dt>
              <dd className="mt-0.5 font-semibold">{title || analysis?.suggested_title || "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--jm-primary)" }}>
                Extracted Location
              </dt>
              <dd className="mt-0.5 font-semibold">
                {analysis?.extracted_location?.taluka_name ??
                  talukas.find((t) => t.code === talukaCode)?.name ??
                  "Nanded"}
                {(address || analysis?.extracted_location?.address) &&
                  ` · ${address || analysis?.extracted_location?.address}`}
                {(landmark || analysis?.extracted_location?.landmark) &&
                  ` (near ${landmark || analysis?.extracted_location?.landmark})`}
              </dd>
            </div>
          </dl>

          <CharCounterTextarea
            label={i.editableSummary}
            maxLength={2000}
            currentLength={reviewedSummary.length}
            value={reviewedSummary}
            onChange={(e) => {
              setReviewedSummary(e.target.value);
              setDescription(e.target.value);
            }}
          />

          {analysis?.missing_details && analysis.missing_details.length > 0 ? (
            <div
              className="rounded-xl border p-4 text-xs"
              style={{
                backgroundColor: "var(--jm-status-warn-bg)",
                borderColor: "var(--jm-status-warn-border)",
              }}
            >
              <p className="font-bold" style={{ color: "var(--jm-status-warn)" }}>
                Missing / Optional Details to Confirm
              </p>
              <ul className="mt-1.5 space-y-1.5 pl-4 list-disc" style={{ color: "var(--jm-text-primary)" }}>
                {analysis.missing_details.map((m) => (
                  <li key={m.field}>
                    <span className="font-bold">{m.label}:</span> {m.prompt}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            analysis &&
            analysis.follow_up_questions.length > 0 && (
              <div className="rounded-xl border p-4 text-xs" style={{ borderColor: "var(--jm-border-subtle)" }}>
                <p lang={locale} className="font-bold">{i.optionalFollowUp}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5" style={{ color: "var(--jm-text-muted)" }}>
                  {analysis.follow_up_questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <ActionButton variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span lang={locale}>{i.editDetails}</span>
            </ActionButton>
            <ActionButton onClick={() => setStep(4)}>
              <span lang={locale}>{i.toStep4}</span>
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
          <h2 lang={locale} className="font-display text-xl font-bold">{i.step4Title}</h2>
          <p lang={locale} className="text-sm" style={{ color: "var(--jm-text-muted)" }}>
            {i.step4Desc}
          </p>

          <div className="space-y-3 text-sm">
            {[
              {
                checked: declAccuracy,
                onChange: setDeclAccuracy,
                text: i.decl1,
              },
              {
                checked: declEvidence,
                onChange: setDeclEvidence,
                text: i.decl2,
              },
              {
                checked: declConsequences,
                onChange: setDeclConsequences,
                text: i.decl3,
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
              <span lang={locale}>{i.back}</span>
            </ActionButton>
            <ActionButton disabled={!allDeclarationsChecked} onAction={handleFinalSubmit}>
              {i.submitOfficial}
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
              <p lang={locale} className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--jm-status-ok)" }}>
                {i.confirmed}
              </p>
              <h2 className="font-display text-2xl font-extrabold">{receipt.title}</h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <CopyableIdPill value={receipt.public_reference} />
            <span className="tabular-nums text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>
              {i.slaTarget}: {new Date(receipt.resolution_due_at).toLocaleDateString()} ({receipt.sla_days}d)
            </span>
          </div>

          <dl className="grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2" style={{ borderColor: "var(--jm-border-subtle)" }}>
            <div>
              <dt lang={locale} className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>{i.department}</dt>
              <dd className="font-bold">{receipt.department_name}</dd>
            </div>
            <div>
              <dt lang={locale} className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>{i.category}</dt>
              <dd className="font-bold">{receipt.category_name}</dd>
            </div>
            <div>
              <dt lang={locale} className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>{i.status}</dt>
              <dd className="font-bold">{receipt.status}</dd>
            </div>
            <div>
              <dt lang={locale} className="text-xs font-semibold" style={{ color: "var(--jm-text-muted)" }}>{i.evidenceAttached}</dt>
              <dd className="tabular-nums font-bold">
                {receipt.evidence_counts.IMAGE} · {receipt.evidence_counts.VIDEO} ·{" "}
                {receipt.evidence_counts.PDF} PDF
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
            <ReceiptDownloadButtons
              data={{
                filenameBase: `JanMitra-Receipt-${receipt.public_reference}`,
                heading: "Grievance Receipt",
                subheading: "JanMitra AI · Official Acknowledgement",
                referenceId: receipt.public_reference,
                status: receipt.status,
                rows: [
                  { label: "Title", value: receipt.title },
                  { label: "Department", value: receipt.department_name },
                  { label: "Category", value: receipt.category_name },
                  { label: "Submitted On", value: new Date(receipt.submitted_at).toLocaleString() },
                  { label: "Target SLA Date", value: new Date(receipt.resolution_due_at).toLocaleDateString() },
                  {
                    label: "Evidence Attached",
                    value: `${receipt.evidence_counts.IMAGE} Photo(s) · ${receipt.evidence_counts.VIDEO} Video(s) · ${receipt.evidence_counts.PDF} PDF(s)`,
                  },
                  { label: "Submission Mode", value: receipt.submission_mode.replace(/_/g, " ") },
                ],
                note: receipt.guest_receipt_warning ?? undefined,
              }}
            />
            <Link
              href="/"
              lang={locale}
              className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--jm-primary)" }}
            >
              {i.returnHome}
            </Link>
          </div>
        </section>
      )}
    </PublicPageShell>
  );
}
