import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  isValidEmail,
  isValidIndianMobile,
  SUPPORTED_LOCALES,
  type EvidenceItem,
  type LocaleCode,
} from "@janmitra/shared";
import {
  ActionButton,
  AutoText,
  CharCounterInput,
  ConfirmationModal,
  CopyableIdPill,
  DynamicSchemaFieldsNative,
  EvidencePickerNative,
  FeedbackNotice,
  FormScreenContainer,
  TurnstileWidgetNative,
  VoiceRecorderNative,
  useToast,
} from "@/components";
import { MobileApiError } from "@/services/apiClient";
import { citizenExtensionsService } from "@/services/citizenExtensionsService";
import {
  intakeService,
  type AdvisoryAnalysis,
  type CategoryOption,
  type JurisdictionOption,
} from "@/services/intakeService";
import { NetworkService } from "@/services/networkService";
import {
  offlinePendingService,
  type PendingSubmissionRecord,
} from "@/services/offlinePendingService";
import { pdfExportService, type ReceiptPdfData } from "@/services/pdfExportService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

const FALLBACK_TALUKAS: JurisdictionOption[] = [
  "Nanded",
  "Ardhapur",
  "Mudkhed",
  "Bhokar",
  "Loha",
  "Kandhar",
  "Mukhed",
  "Degloor",
].map((name) => ({
  code: `IN-MH-NANDED-${name.toUpperCase()}`,
  name,
  type: "TALUKA",
  parent_code: "IN-MH-NANDED",
}));

function makeIdempotencyKey(): string {
  return `jm-sub-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

interface GrievanceIntakeWizardScreenProps {
  mode: "GUEST" | "REGISTERED_CITIZEN";
  initialTitle?: string;
  onExit: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onSubmitted?: (publicRef: string) => void;
}

/**
 * 5-Step Guided Grievance Intake Wizard (MOB-B01, MOB-B02, MOB-B04, APR-047):
 * 1. Guest Contact (zero OTP / zero login blockage)
 * 2. Language, Issue, Voice Note (Whisper) & 10/3/3 Evidence Picker
 * 3. Pre-Submission AI Review (NO duplicate question/warning per PRD v6.0!)
 * 4. 3 Mandatory Unticked Declarations & Idempotent Submit
 * 5. Official Receipt PDF (Copyable GRV ID + Print/Share + Guest warning)
 */
export function GrievanceIntakeWizardScreen({
  mode,
  initialTitle = "",
  onExit,
  onDirtyChange,
  onSubmitted,
}: GrievanceIntakeWizardScreenProps) {
  const { colors, locale, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(mode === "GUEST" ? 1 : 2);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [guestDraftToken, setGuestDraftToken] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [talukas, setTalukas] = useState<JurisdictionOption[]>(FALLBACK_TALUKAS);

  // Step 1: Guest contact
  const [guestEmail, setGuestEmail] = useState("");
  const [guestMobile, setGuestMobile] = useState("");

  // Step 2: Issue, Location & Evidence
  const [issueLang, setIssueLang] = useState<LocaleCode>(locale);
  const [rawInput, setRawInput] = useState(initialTitle);
  const [structuring, setStructuring] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("C001");
  const [talukaCode, setTalukaCode] = useState("IN-MH-NANDED-NANDED");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [dynamicAnswers, setDynamicAnswers] = useState<Record<string, unknown>>({});
  const [uploads, setUploads] = useState<EvidenceItem[]>([]);

  // Ext 05: Offline pending submission recovery state
  const [isOnline, setIsOnline] = useState<boolean>(() => NetworkService.isOnline());
  const [pendingSubmission, setPendingSubmission] = useState<PendingSubmissionRecord | null>(null);
  const [syncingPending, setSyncingPending] = useState(false);

  // Step 3: Advisory Review (editable; NO duplicate warning!)
  const [analysis, setAnalysis] = useState<AdvisoryAnalysis | null>(null);
  const [reviewedSummary, setReviewedSummary] = useState("");

  // Step 4: 3 Mandatory Unticked Declarations
  const [declAccuracy, setDeclAccuracy] = useState(false);
  const [declEvidence, setDeclEvidence] = useState(false);
  const [declConsequences, setDeclConsequences] = useState(false);

  // Step 5: Receipt
  const [receipt, setReceipt] = useState<(ReceiptPdfData & { guest_receipt_warning: string | null }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());
  const isDirty = step < 5 && Boolean(title || description || guestEmail || guestMobile || uploads.length > 0);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    intakeService
      .fetchCategories()
      .then((items) => {
        if (items.length > 0) {
          setCategories(items);
          setCategoryId(items[0]!.category_id);
        }
      })
      .catch(() => {});
    intakeService
      .fetchJurisdictions()
      .then((items) => {
        const list = items.filter((i) => i.type === "TALUKA");
        if (list.length > 0) setTalukas(list);
      })
      .catch(() => {});
  }, []);

  const ensureDraft = async (): Promise<{ id: string; token: string | null }> => {
    if (draftId) return { id: draftId, token: guestDraftToken };
    const res = await intakeService.createDraft({
      submission_mode: mode,
      locale: issueLang,
      guest_email: mode === "GUEST" ? guestEmail.trim().toLowerCase() : undefined,
      guest_mobile: mode === "GUEST" ? guestMobile.trim() : undefined,
      payload: { title, description, address, landmark, taluka_code: talukaCode },
    });
    const createdId = res.data?.id;
    const tok = res.data?.guest_draft_token ?? null;
    if (!createdId) throw new Error("Could not initialize complaint draft.");
    setDraftId(createdId);
    setGuestDraftToken(tok);
    return { id: createdId, token: tok };
  };

  const applyStructuredSuggestions = (res: AdvisoryAnalysis) => {
    if (res.detected_language) setIssueLang(res.detected_language);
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
      showToast("warning", "Speak or enter a short description of your issue first.");
      return;
    }
    setError(null);
    setStructuring(true);
    try {
      const res = await intakeService.structureComplaint({
        raw_text: source,
        language: issueLang,
        address: address.trim(),
        landmark: landmark.trim(),
        taluka_code: talukaCode,
        has_evidence: uploads.length > 0,
      });
      setAnalysis(res);
      applyStructuredSuggestions(res);
      showToast("success", "Structured draft ready — review & edit anything before submitting.");
    } catch (err) {
      showToast(
        "warning",
        err instanceof Error ? err.message : "Could not structure right now. Fill fields manually.",
      );
    } finally {
      setStructuring(false);
    }
  };

  const handleRequestExit = () => {
    if (isDirty) {
      setConfirmDiscard(true);
    } else {
      onExit();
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
    try {
      await ensureDraft();
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start draft.");
      throw err;
    }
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
      const msg = "Remove quarantined/rejected files before continuing.";
      setError(msg);
      throw new Error(msg);
    }

    try {
      const d = await ensureDraft();
      await intakeService.updateDraft(
        d.id,
        {
          title: title.trim(),
          description: description.trim(),
          address: address.trim(),
          landmark: landmark.trim(),
          category_id: categoryId,
          taluka_code: talukaCode,
        },
        d.token,
        issueLang,
      );
      try {
        const adv = await intakeService.analyseDraft(d.id, d.token);
        setAnalysis(adv);
        setReviewedSummary(adv.ai_summary || description.trim());
      } catch {
        setAnalysis(null);
        setReviewedSummary(description.trim());
      }
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare draft review.");
      throw err;
    }
  };

  useEffect(() => {
    void offlinePendingService.load().then((rec) => {
      if (rec) {
        setPendingSubmission(rec);
        idempotencyKeyRef.current = rec.idempotencyKey;
      }
    });
    const unsub = NetworkService.subscribe((online, recovered) => {
      setIsOnline(online);
      if (online && recovered) {
        void offlinePendingService.load().then(async (rec) => {
          if (!rec) return;
          setPendingSubmission(rec);
          try {
            const status = await citizenExtensionsService.checkSubmissionStatus(rec.idempotencyKey);
            if (status?.found && status.receipt) {
              const recoveredReceipt = status.receipt as unknown as ReceiptPdfData & {
                guest_receipt_warning: string | null;
              };
              await offlinePendingService.clear();
              setPendingSubmission(null);
              setReceipt(recoveredReceipt);
              setStep(5);
              showToast("success", `Recovered saved submission — ${recoveredReceipt.public_reference}`);
              onSubmitted?.(recoveredReceipt.public_reference);
            } else {
              showToast("info", "Back online — tap Retry Submission to send your pending report safely.");
            }
          } catch {
            // Keep pending record intact for manual retry
          }
        });
      }
    });
    return unsub;
  }, [onSubmitted, showToast]);

  const handleRetryPendingSubmission = async () => {
    const rec = pendingSubmission ?? (await offlinePendingService.load());
    if (!rec) return;
    setError(null);
    setSyncingPending(true);
    try {
      const status = await citizenExtensionsService.checkSubmissionStatus(rec.idempotencyKey);
      if (status?.found && status.receipt) {
        const recoveredReceipt = status.receipt as unknown as ReceiptPdfData & {
          guest_receipt_warning: string | null;
        };
        await offlinePendingService.clear();
        setPendingSubmission(null);
        setReceipt(recoveredReceipt);
        setStep(5);
        showToast("success", `Already saved — ${recoveredReceipt.public_reference}`);
        onSubmitted?.(recoveredReceipt.public_reference);
        return;
      }
      const res = await intakeService.submitGrievanceAtomic({
        idempotencyKey: rec.idempotencyKey,
        guestDraftToken: rec.guestDraftToken,
        captchaToken: mode === "GUEST" ? captchaToken : null,
        payload: rec.payload,
      });
      await offlinePendingService.clear();
      setPendingSubmission(null);
      setReceipt(res);
      setStep(5);
      showToast("success", `Submitted — ${res.public_reference}`);
      onSubmitted?.(res.public_reference);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Still unable to reach server. Pending submission is safe.";
      const saved = await offlinePendingService.save({
        idempotencyKey: rec.idempotencyKey,
        guestDraftToken: rec.guestDraftToken,
        payload: rec.payload,
        lastError: msg,
      });
      setPendingSubmission(saved);
      setError(msg);
      showToast("warning", msg);
    } finally {
      setSyncingPending(false);
    }
  };

  const handleFinalSubmit = async () => {
    setError(null);
    if (!(declAccuracy && declEvidence && declConsequences)) {
      const msg = "Please accept all three mandatory declarations before submitting.";
      setError(msg);
      throw new Error(msg);
    }
    try {
      const d = await ensureDraft();
      const submitPayload = {
        draft_id: d.id,
        title: title.trim(),
        description: reviewedSummary.trim() || description.trim(),
        language: issueLang,
        category_id: categoryId,
        state_code: "IN-MH",
        district_code: "IN-MH-NANDED",
        taluka_code: talukaCode,
        address: address.trim(),
        landmark: landmark.trim(),
        guest_email: mode === "GUEST" ? guestEmail.trim().toLowerCase() : undefined,
        guest_mobile: mode === "GUEST" ? guestMobile.trim() : undefined,
        accuracy_accepted: declAccuracy,
        evidence_relevance_accepted: declEvidence,
        consequences_accepted: declConsequences,
        dynamic_answers:
          Object.keys(dynamicAnswers).length > 0 ? dynamicAnswers : undefined,
      };
      const pendingRec = await offlinePendingService.save({
        idempotencyKey: idempotencyKeyRef.current,
        guestDraftToken: d.token,
        payload: submitPayload,
        lastError: null,
      });
      setPendingSubmission(pendingRec);

      const rec = await intakeService.submitGrievanceAtomic({
        idempotencyKey: idempotencyKeyRef.current,
        guestDraftToken: d.token,
        captchaToken: mode === "GUEST" ? captchaToken : null,
        payload: submitPayload,
      });
      await offlinePendingService.clear();
      setPendingSubmission(null);
      setReceipt(rec);
      setStep(5);
      showToast("success", `Submitted — ${rec.public_reference}`);
      onSubmitted?.(rec.public_reference);
    } catch (err) {
      setCaptchaReset((v) => v + 1);
      const isClientReject =
        err instanceof MobileApiError &&
        err.statusCode >= 400 &&
        err.statusCode < 500 &&
        err.statusCode !== 408 &&
        err.statusCode !== 429;
      if (isClientReject) {
        await offlinePendingService.clear();
        setPendingSubmission(null);
      }
      setError(
        err instanceof Error
          ? err.message
          : "Submission saved locally as pending. Retry once connected.",
      );
      throw err;
    }
  };

  const header = (
    <View
      style={[
        styles.wizardHeader,
        { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
      ]}
    >
      <Pressable onPress={handleRequestExit} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close intake wizard">
        <Feather name="arrow-left" size={20} color={colors.primary} />
      </Pressable>
      <View style={styles.headerCol}>
        <AutoText style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
          {mode === "GUEST" ? "Submit Without Login" : "File New Grievance"}
        </AutoText>
        <Text style={[styles.headerSub, tabularNums, { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
          <AutoText>{`Step ${step} of 5`}</AutoText> · <AutoText>No Grievance ID until submitted</AutoText>
        </Text>
      </View>
    </View>
  );

  const footer =
    step === 5 ? (
      <>
        <ActionButton
          variant="outline"
          size="sm"
          onAction={async () => {
            if (!receipt) return;
            await pdfExportService.printAndShareReceipt(receipt);
          }}
        >
          <Feather name="printer" size={14} color={colors.primary} />
          <AutoText style={{ color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold"), fontSize: 13 }}>
            PDF Receipt
          </AutoText>
        </ActionButton>
        <ActionButton size="sm" onPress={onExit}>
          Done
        </ActionButton>
      </>
    ) : (
      <>
        <ActionButton
          variant="outline"
          size="sm"
          onPress={() => {
            if (step === 1 || (mode === "REGISTERED_CITIZEN" && step === 2)) {
              handleRequestExit();
            } else {
              setError(null);
              setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
            }
          }}
        >
          {step === 1 || (mode === "REGISTERED_CITIZEN" && step === 2) ? "Cancel" : "Back"}
        </ActionButton>

        {/* Ext 05: Offline / Pending Submission Retry Banner (same Idempotency-Key) */}
        {step < 5 && (pendingSubmission || !isOnline) && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.bgGingerCream,
                borderColor: colors.statusWarning,
                marginBottom: 12,
                padding: 12,
                gap: 8,
              },
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Feather
                name={!isOnline ? "wifi-off" : "refresh-cw"}
                size={15}
                color={colors.statusWarning}
              />
              <AutoText
                style={{
                  fontSize: 13,
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "latoBold"),
                  flex: 1,
                }}
              >
                {!isOnline
                  ? "You are offline — your draft stays saved on this device."
                  : "Pending submission saved — retrying creates only one grievance."}
              </AutoText>
            </View>
            {pendingSubmission ? (
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                <ActionButton
                  size="sm"
                  isLoading={syncingPending}
                  onAction={handleRetryPendingSubmission}
                >
                  Retry Safely
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onAction={async () => {
                    await offlinePendingService.clear();
                    setPendingSubmission(null);
                    idempotencyKeyRef.current = makeIdempotencyKey();
                  }}
                >
                  Clear Pending
                </ActionButton>
              </View>
            ) : null}
          </View>
        )}

        {step === 1 && (
          <ActionButton size="sm" showArrow onAction={handleStep1Next}>
            Continue
          </ActionButton>
        )}
        {step === 2 && (
          <ActionButton size="sm" showArrow onAction={handleStep2Next}>
            Review Draft
          </ActionButton>
        )}
        {step === 3 && (
          <ActionButton size="sm" showArrow onPress={() => setStep(4)}>
            Declarations
          </ActionButton>
        )}
        {step === 4 && (
          <ActionButton
            size="sm"
            disabled={!(declAccuracy && declEvidence && declConsequences)}
            showArrow
            onAction={handleFinalSubmit}
          >
            Submit Grievance
          </ActionButton>
        )}
      </>
    );

  return (
    <>
      <FormScreenContainer header={header} footer={footer}>
        {/* Visual 5-Step Progress Bar */}
        <View style={{ flexDirection: "row", gap: 6, marginBottom: 12 }}>
          {[
            { n: 1, label: "Contact" },
            { n: 2, label: "Issue" },
            { n: 3, label: "Review" },
            { n: 4, label: "Declare" },
            { n: 5, label: "Receipt" },
          ].map((s) => {
            const active = step === s.n;
            const done = step > s.n;
            return (
              <View key={s.n} style={{ flex: 1, gap: 4 }}>
                <View
                  style={{
                    height: 5,
                    borderRadius: 99,
                    backgroundColor: active || done ? colors.primary : colors.borderSubtle,
                    opacity: done ? 0.65 : 1,
                  }}
                />
                <AutoText
                  style={{
                    fontSize: 10,
                    textAlign: "center",
                    color: active ? colors.primary : colors.textMuted,
                    fontFamily: resolveFont(fontsLoaded, active ? "latoBold" : "latoRegular"),
                  }}
                  numberOfLines={1}
                >
                  {s.label}
                </AutoText>
              </View>
            );
          })}
        </View>

        {/* Ext 05: Offline / Pending Submission Retry Banner (same Idempotency-Key) */}
        {step < 5 && (pendingSubmission || !isOnline) && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.bgGingerCream,
                borderColor: colors.statusWarning,
                marginBottom: 12,
                padding: 12,
                gap: 8,
              },
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Feather
                name={!isOnline ? "wifi-off" : "refresh-cw"}
                size={15}
                color={colors.statusWarning}
              />
              <AutoText
                style={{
                  fontSize: 13,
                  color: colors.textPrimary,
                  fontFamily: resolveFont(fontsLoaded, "latoBold"),
                  flex: 1,
                }}
              >
                {!isOnline
                  ? "You are offline — your draft stays saved on this device."
                  : "Pending submission saved — retrying creates only one grievance."}
              </AutoText>
            </View>
            {pendingSubmission ? (
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                <ActionButton
                  size="sm"
                  isLoading={syncingPending}
                  onAction={handleRetryPendingSubmission}
                >
                  Retry Safely
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onAction={async () => {
                    await offlinePendingService.clear();
                    setPendingSubmission(null);
                    idempotencyKeyRef.current = makeIdempotencyKey();
                  }}
                >
                  Clear Pending
                </ActionButton>
              </View>
            ) : null}
          </View>
        )}

        {step === 1 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <View
              style={[
                styles.badge,
                { backgroundColor: colors.statusSuccessBg, borderColor: colors.statusSuccessBorder },
              ]}
            >
              <Feather name="upload-cloud" size={14} color={colors.statusSuccess} />
              <AutoText style={[styles.badgeText, { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                Full media evidence upload enabled — no login blockage
              </AutoText>
            </View>
            <AutoText style={[styles.stepHeading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
              Contact Details (No OTP Required)
            </AutoText>
            <AutoText style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              Enter your email and 10-digit mobile number strictly to receive your official
              acknowledgement receipt. Zero login or SMS OTP is required.
            </AutoText>
            <View style={{ gap: 6 }}>
              <AutoText style={{ fontSize: 13, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                Email Address
              </AutoText>
              <TextInput
                value={guestEmail}
                onChangeText={setGuestEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
              />
            </View>
            <View style={{ gap: 6 }}>
              <AutoText style={{ fontSize: 13, color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }}>
                Mobile Number (10 digits)
              </AutoText>
              <TextInput
                value={guestMobile}
                onChangeText={setGuestMobile}
                keyboardType="phone-pad"
                maxLength={10}
                placeholder="9876543210"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, tabularNums, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
              />
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <AutoText style={[styles.stepHeading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
              Describe Issue, Location &amp; Evidence
            </AutoText>

            <View style={styles.chipRow}>
              {SUPPORTED_LOCALES.map((loc) => {
                const active = issueLang === loc.code;
                return (
                  <Pressable
                    key={loc.code}
                    onPress={() => setIssueLang(loc.code)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.bgGingerCream,
                        borderColor: active ? colors.primary : colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? "#FFFFFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold"), fontSize: 12 }}>
                      {loc.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 01 Conversational Intake Box */}
            <View
              style={[
                styles.selectorWrap,
                {
                  backgroundColor: colors.bgGingerCream,
                  borderColor: colors.borderStrong,
                  borderWidth: 1,
                  borderRadius: Radii.md,
                  padding: 12,
                  gap: 8,
                },
              ]}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <AutoText style={[styles.smallLbl, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  Speak or Type Freely (Auto-Structure)
                </AutoText>
                {analysis?.advisory_urgency ? (
                  <Text
                    style={{
                      fontSize: 11,
                      color:
                        analysis.advisory_urgency.level === "CRITICAL"
                          ? colors.statusDanger
                          : colors.primary,
                      fontFamily: resolveFont(fontsLoaded, "latoBold"),
                    }}
                  >
                    {analysis.advisory_urgency.level}
                  </Text>
                ) : null}
              </View>
              <TextInput
                value={rawInput}
                onChangeText={setRawInput}
                multiline
                placeholder="Describe in Marathi, Hindi, or English (e.g. No water near bus stand since 3 days…)"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                    color: colors.textPrimary,
                    minHeight: 74,
                    textAlignVertical: "top",
                  },
                ]}
              />
              <VoiceRecorderNative
                language={issueLang}
                onDetectedLanguage={(lang) => setIssueLang(lang)}
                onTranscript={(text) => {
                  setRawInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
                  setDescription((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
                }}
              />
              <ActionButton
                size="sm"
                isLoading={structuring}
                onAction={handleAutoStructure}
              >
                Auto-Structure Draft
              </ActionButton>
            </View>

            <CharCounterInput
              label="Issue Title"
              value={title}
              onChangeText={setTitle}
              maxLength={200}
              placeholder="Short summary (e.g. Water pipeline leakage)"
            />
            <CharCounterInput
              label="Detailed Description"
              value={description}
              onChangeText={setDescription}
              maxLength={2000}
              multiline
              placeholder="Explain what happened, since when, and exact locality…"
            />

            <VoiceRecorderNative
              language={issueLang}
              onDetectedLanguage={(lang) => setIssueLang(lang)}
              onTranscript={(text) =>
                setDescription((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
              }
            />

            {categories.length > 0 && (
              <View style={styles.selectorWrap}>
                <AutoText style={[styles.smallLbl, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  Category
                </AutoText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {categories.slice(0, 12).map((cat) => {
                    const active = categoryId === cat.category_id;
                    return (
                      <Pressable
                        key={cat.category_id}
                        onPress={() => setCategoryId(cat.category_id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surface,
                            borderColor: active ? colors.primary : colors.borderStrong,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? "#FFFFFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold"), fontSize: 12 }}>
                          {cat.category_id} · {cat.category_name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            <View style={styles.selectorWrap}>
              <AutoText style={[styles.smallLbl, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                Taluka (Maharashtra · Nanded)
              </AutoText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {talukas.map((t) => {
                  const active = talukaCode === t.code;
                  return (
                    <Pressable
                      key={t.code}
                      onPress={() => setTalukaCode(t.code)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.borderStrong,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? "#FFFFFF" : colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold"), fontSize: 12 }}>
                        {t.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="Street / Ward / Locality"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />
            <TextInput
              value={landmark}
              onChangeText={setLandmark}
              placeholder="Nearby landmark (optional)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.borderStrong, color: colors.textPrimary }]}
            />

            {/* Ext 01: Live dynamic required fields (renders nothing under V1) */}
            <DynamicSchemaFieldsNative
              categoryId={categoryId}
              talukaName={talukas.find((t) => t.code === talukaCode)?.name ?? "Nanded"}
              landmark={landmark}
              values={dynamicAnswers}
              onChange={setDynamicAnswers}
            />

            <EvidencePickerNative
              items={uploads}
              onUploadFile={async (file) => {
                const d = await ensureDraft();
                const uploaded = await intakeService.uploadEvidence(d.id, file, d.token);
                setUploads((prev) => [...prev, uploaded]);
              }}
              onRemoveFile={async (fileId) => {
                const d = await ensureDraft();
                await intakeService.deleteEvidence(d.id, fileId, d.token);
                setUploads((prev) => prev.filter((item) => item.id !== fileId));
              }}
            />
          </View>
        )}

        {step === 3 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <AutoText style={[styles.stepHeading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
              Pre-Submission Review
            </AutoText>

            {analysis?.suggested_category_id ? (
              <FeedbackNotice
                label={`AI Recommended Category: ${analysis.suggested_category_id}`}
                message={`${analysis.suggested_category_name ?? ""} — ${analysis.disclaimer}`}
              />
            ) : (
              <FeedbackNotice
                label="Advisory Only"
                message="You may edit the summary below before confirming submission. No Grievance ID or SLA starts until you submit."
              />
            )}

            {analysis ? (
              <View
                style={[
                  styles.selectorWrap,
                  {
                    backgroundColor: colors.bgGingerCream,
                    borderColor: colors.borderSubtle,
                    borderWidth: 1,
                    borderRadius: Radii.md,
                    padding: 12,
                    gap: 6,
                  },
                ]}
              >
                <AutoText style={[styles.smallLbl, { color: colors.primary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  Structured Draft Details
                </AutoText>
                <Text style={[styles.copy, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  Title: {title || analysis.suggested_title || "—"}
                </Text>
                <Text style={[styles.copy, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  Urgency: {analysis.advisory_urgency?.level ?? "MEDIUM"} (Advisory)
                  {analysis.detected_language ? ` · ${analysis.detected_language.toUpperCase()}` : ""}
                </Text>
                <Text style={[styles.copy, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  Location:{" "}
                  {analysis.extracted_location?.taluka_name ??
                    talukas.find((t) => t.code === talukaCode)?.name ??
                    "Nanded"}
                  {(address || analysis.extracted_location?.address)
                    ? ` · ${address || analysis.extracted_location?.address}`
                    : ""}
                  {(landmark || analysis.extracted_location?.landmark)
                    ? ` (near ${landmark || analysis.extracted_location?.landmark})`
                    : ""}
                </Text>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    applyStructuredSuggestions(analysis);
                    showToast("success", "All structured suggestions applied.");
                  }}
                >
                  Apply All Suggestions
                </ActionButton>
              </View>
            ) : null}

            <CharCounterInput
              label="Editable Summary"
              value={reviewedSummary}
              onChangeText={(txt) => {
                setReviewedSummary(txt);
                setDescription(txt);
              }}
              maxLength={2000}
              multiline
            />

            {analysis?.missing_details && analysis.missing_details.length > 0 ? (
              <View
                style={[
                  styles.selectorWrap,
                  {
                    backgroundColor: colors.bgCream,
                    borderColor: colors.borderSubtle,
                    borderWidth: 1,
                    borderRadius: Radii.md,
                    padding: 12,
                  },
                ]}
              >
                <AutoText style={[styles.smallLbl, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  Missing / Optional Details to Confirm
                </AutoText>
                {analysis.missing_details.map((m) => (
                  <Text
                    key={m.field}
                    style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}
                  >
                    • {m.label}: {m.prompt}
                  </Text>
                ))}
              </View>
            ) : analysis?.follow_up_questions && analysis.follow_up_questions.length > 0 ? (
              <View style={styles.selectorWrap}>
                <AutoText style={[styles.smallLbl, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
                  Optional Details to Clarify
                </AutoText>
                {analysis.follow_up_questions.map((q) => (
                  <Text key={q} style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                    • {q}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        )}

        {step === 4 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
            <AutoText style={[styles.stepHeading, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") }]}>
              Mandatory Declarations
            </AutoText>
            <AutoText style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              Tick all three declarations to submit your grievance and start the official SLA clock.
            </AutoText>

            {mode === "GUEST" && (
              <TurnstileWidgetNative
                action="guest_submit"
                onVerify={setCaptchaToken}
                resetSignal={captchaReset}
              />
            )}

            {[
              {
                key: "acc",
                checked: declAccuracy,
                toggle: () => setDeclAccuracy((v) => !v),
                text: "All details entered in this complaint are accurate to the best of my knowledge.",
              },
              {
                key: "ev",
                checked: declEvidence,
                toggle: () => setDeclEvidence((v) => !v),
                text: "Any attached photos, videos, or PDFs relate directly to this grievance.",
              },
              {
                key: "con",
                checked: declConsequences,
                toggle: () => setDeclConsequences((v) => !v),
                text: "I understand the consequences of filing false or intentionally misleading complaints.",
              },
            ].map((item) => (
              <Pressable
                key={item.key}
                onPress={item.toggle}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.checked }}
                style={[
                  styles.declRow,
                  {
                    backgroundColor: item.checked ? colors.bgGingerCream : colors.bgCream,
                    borderColor: item.checked ? colors.primary : colors.borderSubtle,
                  },
                ]}
              >
                <Feather
                  name={item.checked ? "check-square" : "square"}
                  size={20}
                  color={item.checked ? colors.primary : colors.textMuted}
                />
                <AutoText style={[styles.declText, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
                  {item.text}
                </AutoText>
              </Pressable>
            ))}
          </View>
        )}

        {step === 5 && receipt && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.statusSuccessBorder }]}>
            <View style={styles.receiptHead}>
              <Feather name="check-circle" size={28} color={colors.statusSuccess} />
              <AutoText style={[styles.stepHeading, { color: colors.statusSuccess, fontFamily: resolveFont(fontsLoaded, "manropeExtraBold") }]}>
                Grievance Submitted
              </AutoText>
            </View>
            <CopyableIdPill value={receipt.public_reference} />
            <AutoText style={[styles.copy, { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
              {receipt.title}
            </AutoText>
            <Text style={[styles.copy, { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") }]}>
              <AutoText>Department:</AutoText> <AutoText>{receipt.department_name}</AutoText> ·{" "}
              <AutoText>{`SLA: ${receipt.sla_days} day(s)`}</AutoText>
            </Text>
            {receipt.guest_receipt_warning ? (
              <FeedbackNotice label="Save Receipt Now" message={receipt.guest_receipt_warning} />
            ) : null}
          </View>
        )}

        {error ? (
          <Text accessibilityLiveRegion="polite" style={[styles.err, { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") }]}>
            {error}
          </Text>
        ) : null}
      </FormScreenContainer>

      <ConfirmationModal
        visible={confirmDiscard}
        title="Discard unsaved changes?"
        message="Closing now will discard your current unsaved complaint entries."
        confirmLabel="Discard"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onExit();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  wizardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
  },
  headerSub: {
    fontSize: 12,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
  },
  stepHeading: {
    fontSize: 18,
  },
  copy: {
    fontSize: 13,
    lineHeight: 19,
  },
  smallLbl: {
    fontSize: 13,
  },
  input: {
    minHeight: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  selectorWrap: {
    gap: 6,
  },
  chipRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  chip: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  declRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
  },
  declText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  receiptHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  err: {
    fontSize: 13,
  },
});
