import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActionButton } from "@/components/inputs/ActionButton";
import { AutoText } from "@/components/ui/AutoText";
import { useToast } from "@/components/notification/BrandToast";
import {
  citizenExtensionsService,
  type CaseRequirementsPayload,
  type CitizenFieldVerificationItem,
  type CitizenTasksPayload,
  type EscalationTimelinePayload,
  type PolicyFieldSpec,
  type ResolvedLocalRule,
} from "@/services/citizenExtensionsService";
import { Radii, resolveFont, tabularNums, useAppTheme } from "@/theme";

function parseTypedValue(spec: PolicyFieldSpec, raw: string): unknown {
  if (raw === "") return "";
  if (spec.type === "boolean") return raw === "true";
  if (spec.type === "integer") {
    const n = Number.parseInt(raw, 10);
    return Number.isNaN(n) ? raw : n;
  }
  return raw;
}

function DynamicFieldInput({
  spec,
  rawValue,
  onChangeRaw,
}: {
  spec: PolicyFieldSpec;
  rawValue: string;
  onChangeRaw: (next: string) => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  const enumOptions =
    spec.type === "enum" && spec.constraint
      ? spec.constraint.split("|").map((s) => s.trim()).filter(Boolean)
      : [];

  return (
    <View style={styles.fieldGroup}>
      <AutoText
        style={[
          styles.fieldLabel,
          { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
        ]}
      >
        {spec.prompt} *
        {spec.type === "integer" && spec.constraint ? ` (${spec.constraint})` : ""}
      </AutoText>
      {spec.error ? (
        <Text
          style={[
            styles.metaText,
            { color: colors.statusWarning, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          {spec.error}
        </Text>
      ) : null}

      {spec.type === "boolean" ? (
        <View style={styles.chipRow}>
          {[
            { val: "true", label: "Yes" },
            { val: "false", label: "No" },
          ].map((opt) => {
            const active = rawValue === opt.val;
            return (
              <Pressable
                key={opt.val}
                onPress={() => onChangeRaw(opt.val)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.bgCream,
                    borderColor: active ? colors.primary : colors.borderStrong,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? "#FFFFFF" : colors.textPrimary,
                    fontFamily: resolveFont(fontsLoaded, "latoBold"),
                    fontSize: 12,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : spec.type === "enum" && enumOptions.length > 0 ? (
        <View style={styles.chipRow}>
          {enumOptions.map((opt) => {
            const active = rawValue === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => onChangeRaw(opt)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.bgCream,
                    borderColor: active ? colors.primary : colors.borderStrong,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? "#FFFFFF" : colors.textPrimary,
                    fontFamily: resolveFont(fontsLoaded, "latoBold"),
                    fontSize: 12,
                  }}
                >
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <TextInput
          value={rawValue}
          onChangeText={onChangeRaw}
          keyboardType={spec.type === "integer" ? "number-pad" : "default"}
          placeholder={spec.constraint ? `e.g. ${spec.constraint}` : "Enter required answer…"}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
              color: colors.textPrimary,
            },
          ]}
        />
      )}
    </View>
  );
}

/**
 * Extension 01 (Citizen): Dynamic required fields inside mobile intake wizard.
 * Renders NOTHING under V1 (when no live V2+ policy bundle is active).
 */
export function DynamicSchemaFieldsNative({
  categoryId,
  talukaName,
  landmark,
  values,
  onChange,
}: {
  categoryId: string;
  talukaName: string;
  landmark: string;
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  const [rule, setRule] = useState<ResolvedLocalRule | null>(null);
  const [version, setVersion] = useState("V1");

  useEffect(() => {
    let cancelled = false;
    void citizenExtensionsService
      .fetchActivePolicy(categoryId, talukaName)
      .then((data) => {
        if (cancelled || !data) return;
        setVersion(data.active_version);
        setRule(data.bundle_active ? data.resolved_rule : null);
      })
      .catch(() => {
        if (!cancelled) setRule(null);
      });
    return () => {
      cancelled = true;
    };
  }, [categoryId, talukaName]);

  if (!rule) return null;

  const extraSpecs = rule.required_field_specs.filter(
    (s) => !(s.field_id === "landmark" && landmark.trim().length > 0),
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.bgGingerCream, borderColor: colors.borderStrong },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={styles.iconRow}>
          <Feather name="shield" size={14} color={colors.statusSuccess} />
          <AutoText
            style={[
              styles.cardTitleSm,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {`Live Rule (${version}${rule.rule_source === "LOCAL_RULE" && rule.taluka ? ` · ${rule.taluka}` : ""})`}
          </AutoText>
        </View>
        <Text
          style={[
            styles.metaText,
            tabularNums,
            { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          {`${rule.department_id} · ${rule.sla_days}d SLA`}
        </Text>
      </View>

      {extraSpecs.map((spec) => {
        const raw =
          values[spec.field_id] === undefined || values[spec.field_id] === null
            ? ""
            : String(values[spec.field_id]);
        return (
          <DynamicFieldInput
            key={spec.field_id}
            spec={spec}
            rawValue={raw}
            onChangeRaw={(nextRaw) =>
              onChange({ ...values, [spec.field_id]: parseTypedValue(spec, nextRaw) })
            }
          />
        );
      })}
    </View>
  );
}

/**
 * Extension 01 (Citizen): Follow-up card asking ONLY missing/invalid fields
 * after a live policy update. Keeps same Case ID, history, and SLA deadline.
 */
export function DynamicFollowUpCardNative({
  publicRef,
  onUpdated,
}: {
  publicRef: string;
  onUpdated?: () => void;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  const { showToast } = useToast();
  const [req, setReq] = useState<CaseRequirementsPayload | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await citizenExtensionsService.fetchCasePolicyRequirements(publicRef);
      setReq(data);
      if (data) {
        const init: Record<string, string> = {};
        for (const f of data.invalid_fields) {
          init[f.field_id] = f.current_value !== undefined ? String(f.current_value) : "";
        }
        setDraft(init);
      }
    } catch {
      setReq(null);
    }
  }, [publicRef]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!req) return null;
  const needed = [...req.missing_fields, ...req.invalid_fields];
  if (needed.length === 0 && req.migrations.length === 0) return null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: needed.length > 0 ? colors.statusWarning : colors.borderSubtle,
        },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={styles.iconRow}>
          <Feather
            name={needed.length > 0 ? "alert-triangle" : "check-circle"}
            size={15}
            color={needed.length > 0 ? colors.statusWarning : colors.statusSuccess}
          />
          <AutoText
            style={[
              styles.cardTitle,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
            ]}
          >
            {`Policy Update (${req.active_policy_version})`}
          </AutoText>
        </View>
        {req.department_name ? (
          <Text
            style={[
              styles.metaText,
              { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {req.department_name}
          </Text>
        ) : null}
      </View>

      <AutoText
        style={[
          styles.metaText,
          { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
        ]}
      >
        {`Your Case ID (${req.public_reference}) and history are unchanged.${
          req.resolution_due_at ? ` Current deadline: ${req.resolution_due_at.slice(0, 10)}.` : ""
        }`}
      </AutoText>

      {needed.length > 0 ? (
        <View style={{ gap: 10 }}>
          <AutoText
            style={[
              styles.fieldLabel,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            Only these missing or updated details are needed:
          </AutoText>
          {error ? (
            <Text
              style={[
                styles.metaText,
                { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
              ]}
            >
              {error}
            </Text>
          ) : null}
          {needed.map((spec) => (
            <DynamicFieldInput
              key={spec.field_id}
              spec={spec}
              rawValue={draft[spec.field_id] ?? ""}
              onChangeRaw={(nextRaw) =>
                setDraft((prev) => ({ ...prev, [spec.field_id]: nextRaw }))
              }
            />
          ))}
          <ActionButton
            size="sm"
            onAction={async () => {
              setError(null);
              const payload: Record<string, unknown> = {};
              for (const spec of needed) {
                const raw = (draft[spec.field_id] ?? "").trim();
                if (!raw) {
                  setError(`Please answer "${spec.prompt}".`);
                  return;
                }
                payload[spec.field_id] = parseTypedValue(spec, raw);
              }
              try {
                const updated = await citizenExtensionsService.submitCaseDynamicAnswers(
                  publicRef,
                  payload,
                );
                setReq(updated);
                setDraft({});
                showToast("success", "Missing details saved. Same Case ID preserved.");
                onUpdated?.();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not save details.");
              }
            }}
          >
            Save Missing Details
          </ActionButton>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Extension 03 (Citizen): Read-only linked multi-department task progress card.
 * Hides internal notes and renders NOTHING when the case has no linked tasks.
 */
export function LinkedTasksCitizenCardNative({ publicRef }: { publicRef: string }) {
  const { colors, fontsLoaded } = useAppTheme();
  const [data, setData] = useState<CitizenTasksPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    void citizenExtensionsService
      .fetchLinkedTasks(publicRef)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [publicRef]);

  if (!data || data.total_tasks === 0) return null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={styles.iconRow}>
          <Feather name="git-branch" size={15} color={colors.primary} />
          <AutoText
            style={[
              styles.cardTitle,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
            ]}
          >
            Department Work Progress
          </AutoText>
        </View>
        <Text
          style={[
            styles.metaText,
            tabularNums,
            { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          {`${data.total_tasks - data.incomplete_required_count}/${data.total_tasks} done`}
        </Text>
      </View>

      {data.tasks.map((t) => {
        const tone =
          t.status === "COMPLETED"
            ? colors.statusSuccess
            : t.status === "ESCALATED_LOOP_STOPPED"
              ? colors.statusDanger
              : t.status === "BLOCKED"
                ? colors.statusWarning
                : colors.primary;
        return (
          <View
            key={t.id}
            style={[
              styles.subRow,
              { borderColor: colors.borderSubtle, backgroundColor: colors.bgCream },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text
                style={[
                  styles.fieldLabel,
                  { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {`${t.task_code} · ${t.title}`}
              </Text>
              <Text
                style={[
                  styles.badgeText,
                  { color: tone, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {t.status.replace(/_/g, " ")}
              </Text>
            </View>
            <Text
              style={[
                styles.metaText,
                { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
              ]}
            >
              {`${t.owner_department_name}${t.due_at ? ` · Due ${t.due_at.slice(0, 10)}` : ""}`}
            </Text>
            {t.waiting_on.length > 0 ? (
              <Text
                style={[
                  styles.metaText,
                  { color: colors.statusWarning, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {`Waiting on: ${t.waiting_on.join(", ")}`}
              </Text>
            ) : null}
            {t.loop_detected && t.senior_owner_name ? (
              <Text
                style={[
                  styles.metaText,
                  { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
                ]}
              >
                {`Assigned to senior officer: ${t.senior_owner_name}`}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Extension 04 (Citizen): Citizen-safe repair verification status card.
 * Never displays internal fraud flags or spoofing scores — backend strips them.
 * Renders NOTHING when no verification check exists for this case.
 */
export function VerificationStatusCitizenCardNative({ publicRef }: { publicRef: string }) {
  const { colors, fontsLoaded } = useAppTheme();
  const [latest, setLatest] = useState<CitizenFieldVerificationItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    void citizenExtensionsService
      .fetchFieldVerification(publicRef)
      .then((res) => {
        if (!cancelled) setLatest(res?.latest ?? null);
      })
      .catch(() => {
        if (!cancelled) setLatest(null);
      });
    return () => {
      cancelled = true;
    };
  }, [publicRef]);

  if (!latest) return null;

  const isApproved = latest.human_review_status === "APPROVED_REPAIR";
  const statusColor = isApproved ? colors.statusSuccess : colors.statusWarning;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: statusColor },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={styles.iconRow}>
          <Feather name="camera" size={15} color={statusColor} />
          <AutoText
            style={[
              styles.cardTitle,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
            ]}
          >
            Repair Verification Status
          </AutoText>
        </View>
        <Text
          style={[
            styles.badgeText,
            { color: statusColor, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          {(latest.human_review_status || latest.recommended_outcome).replace(/_/g, " ")}
        </Text>
      </View>

      <AutoText
        style={[
          styles.metaText,
          { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
        ]}
      >
        {latest.explanation_summary}
      </AutoText>

      <AutoText
        style={[
          styles.metaText,
          { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
        ]}
      >
        Final repair approval always requires review by an authorized officer.
      </AutoText>
    </View>
  );
}

/**
 * Extension 07 (Citizen): Read-only escalation ladder timeline card.
 * Shows current owner tier, preserved case age/evidence, and every escalation step.
 * No simulated clock controls (staff/demo-only). Hidden when no escalations exist.
 */
export function EscalationTimelineCitizenCardNative({
  publicRef,
  refreshToken = 0,
}: {
  publicRef: string;
  refreshToken?: number;
}) {
  const { colors, fontsLoaded } = useAppTheme();
  const [data, setData] = useState<EscalationTimelinePayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    void citizenExtensionsService
      .fetchEscalationTimeline(publicRef)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [publicRef, refreshToken]);

  if (!data || data.total_escalations === 0) return null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: data.flagged_human_intervention ? colors.statusDanger : colors.statusWarning,
        },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={styles.iconRow}>
          <Feather
            name="arrow-up-right"
            size={15}
            color={data.flagged_human_intervention ? colors.statusDanger : colors.statusWarning}
          />
          <AutoText
            style={[
              styles.cardTitle,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "manropeBold") },
            ]}
          >
            {`Escalation Timeline (${data.current_level.replace(/_/g, " ")})`}
          </AutoText>
        </View>
      </View>

      <Text
        style={[
          styles.metaText,
          tabularNums,
          { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
        ]}
      >
        {`Owner: ${data.current_owner_name} · Age preserved: ${data.original_age_days}d · Evidence kept: ${data.evidence_count_preserved}`}
      </Text>

      {data.flagged_human_intervention ? (
        <AutoText
          style={[
            styles.metaText,
            { color: colors.statusDanger, fontFamily: resolveFont(fontsLoaded, "latoBold") },
          ]}
        >
          Flagged for senior human intervention — same Case ID preserved.
        </AutoText>
      ) : null}

      {data.steps.map((step) => (
        <View
          key={step.step_no}
          style={[
            styles.subRow,
            { borderColor: colors.borderSubtle, backgroundColor: colors.bgCream },
          ]}
        >
          <Text
            style={[
              styles.fieldLabel,
              { color: colors.textPrimary, fontFamily: resolveFont(fontsLoaded, "latoBold") },
            ]}
          >
            {`#${step.step_no} ${step.trigger_type.replace(/_/g, " ")}: ${step.from_level} → ${step.to_level}`}
          </Text>
          <Text
            style={[
              styles.metaText,
              { color: colors.textSecondary, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
            ]}
          >
            {`${step.to_owner_name} · ${step.reason}`}
          </Text>
          {step.next_due_at ? (
            <Text
              style={[
                styles.metaText,
                tabularNums,
                { color: colors.textMuted, fontFamily: resolveFont(fontsLoaded, "latoRegular") },
              ]}
            >
              {`Next deadline: ${step.next_due_at.slice(0, 10)}`}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardTitle: {
    fontSize: 15,
  },
  cardTitleSm: {
    fontSize: 13,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 17,
  },
  badgeText: {
    fontSize: 11,
  },
  subRow: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 3,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  input: {
    minHeight: 42,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
});
