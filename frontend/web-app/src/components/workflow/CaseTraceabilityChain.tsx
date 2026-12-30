"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  GitBranch,
  Scale,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { formatStatusLabel } from "@/lib/formatLabels";

export interface CaseTraceabilityInput {
  public_reference: string;
  status: string;
  version: number;
  category_name: string;
  department_name: string;
  sensitive: boolean;
  identity_hiding: boolean;
  active_assignee: { id: string; display_name: string } | null;
  evidence_count: number;
  before_count: number;
  after_count: number;
  work_orders_count: number;
  notifications_count: number;
  policy_rule_ref?: string | null;
  ai_confidence?: number | null;
  rag_count: number;
  exact_rules_count: number;
  incident_ref?: string | null;
}

interface ChainStep {
  step: string;
  title: string;
  value: string;
  meta: string;
  href?: string;
  linkLabel?: string;
  icon: typeof FileText;
  ok: boolean;
}

/**
 * Connected end-to-end artifact traceability chain for a single grievance:
 * Complaint -> Policy Rule -> AI & RAG Trace -> Officer & Tasks -> Photo Proof -> Status & Audit.
 * Renders instantaneously from already-loaded case detail data (zero extra API latency).
 */
export function CaseTraceabilityChain({
  data,
  role,
}: {
  data: CaseTraceabilityInput;
  role?: string | null;
}) {
  const isMainAdmin = role === "developer_main_admin";
  const hasProof = data.before_count > 0 || data.after_count > 0 || data.evidence_count > 0;
  const confText =
    typeof data.ai_confidence === "number"
      ? `${Math.round(data.ai_confidence * 100)}% confidence`
      : "Rule-based check";

  const steps: ChainStep[] = [
    {
      step: "1",
      title: "Citizen Case",
      value: data.public_reference,
      meta: data.identity_hiding
        ? "Identity protected · Public link safe"
        : `${data.evidence_count} file(s) attached`,
      href: `/track?id=${encodeURIComponent(data.public_reference)}`,
      linkLabel: "Public Track",
      icon: FileText,
      ok: true,
    },
    {
      step: "2",
      title: "Policy Rule",
      value: data.policy_rule_ref || data.category_name,
      meta: `${data.department_name}${data.exact_rules_count > 0 ? ` · ${data.exact_rules_count} rule(s)` : ""}`,
      href: isMainAdmin ? "/admin/main/policy-live" : undefined,
      linkLabel: isMainAdmin ? "Rule Updates" : undefined,
      icon: Scale,
      ok: Boolean(data.policy_rule_ref || data.category_name),
    },
    {
      step: "3",
      title: "AI & RAG Trace",
      value: confText,
      meta: `${data.rag_count} past case(s) checked${data.incident_ref ? ` · ${data.incident_ref}` : ""}`,
      href: "/traces",
      linkLabel: "Live AI Traces",
      icon: Activity,
      ok: data.ai_confidence !== undefined || data.rag_count > 0,
    },
    {
      step: "4",
      title: "Owner & Orders",
      value: data.active_assignee?.display_name ?? "Unassigned",
      meta: `${data.work_orders_count} work order(s) · ${data.notifications_count} alert(s)`,
      href: "#task-coordination",
      linkLabel: "Dept Tasks",
      icon: Wrench,
      ok: Boolean(data.active_assignee) || data.work_orders_count > 0,
    },
    {
      step: "5",
      title: "Field Proof",
      value:
        data.before_count > 0 || data.after_count > 0
          ? `${data.before_count} Before · ${data.after_count} After`
          : `${data.evidence_count} Evidence`,
      meta: hasProof ? "Human review required" : "Awaiting field photo",
      href: "#field-verification",
      linkLabel: "Photo Check",
      icon: Camera,
      ok: data.after_count > 0,
    },
    {
      step: "6",
      title: "Status & Audit",
      value: formatStatusLabel(data.status),
      meta: `Version v${data.version} · Immutable log`,
      href: isMainAdmin ? "/admin/main/audit" : "#escalation-ladder",
      linkLabel: isMainAdmin ? "Audit Log" : "Escalation",
      icon: ShieldCheck,
      ok: data.status === "RESOLVED" || data.status === "CLOSED",
    },
  ];

  return (
    <section
      aria-label="Case Traceability Chain"
      className="space-y-3 rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-primary)",
        boxShadow: "var(--jm-shadow-sm)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: "var(--jm-primary)" }}
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-extrabold sm:text-base">
              Traceability Chain (Complaint → Rule → AI → Proof → Audit)
            </h2>
            <p className="text-[11px]" style={{ color: "var(--jm-text-muted)" }}>
              Click any step to follow the full connected record from filing to verification.
            </p>
          </div>
        </div>
        <Link
          href="/admin/observability"
          className="inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-[11px] font-bold hover:bg-[#f4e9dc]"
          style={{ borderColor: "var(--jm-border-strong)", color: "var(--jm-primary)" }}
        >
          <span>AI Decision Steps</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {steps.map((s) => {
          const Icon = s.icon;
          const isAnchor = Boolean(s.href?.startsWith("#"));
          return (
            <div
              key={s.step}
              className="flex min-w-0 flex-col justify-between rounded-xl border p-3"
              style={{
                backgroundColor: s.ok ? "var(--jm-bg-cream)" : "var(--jm-surface)",
                borderColor: s.ok ? "var(--jm-border-strong)" : "var(--jm-border-subtle)",
              }}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider"
                    style={{ color: "var(--jm-primary)" }}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {s.step}. {s.title}
                    </span>
                  </span>
                  {s.ok && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: "var(--jm-status-ok)" }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p
                  className="break-words text-xs font-extrabold leading-snug"
                  style={{ color: "var(--jm-text-primary)" }}
                >
                  {s.value}
                </p>
                <p
                  className="text-[11px] leading-snug"
                  style={{ color: "var(--jm-text-muted)" }}
                >
                  {s.meta}
                </p>
              </div>

              {s.href && s.linkLabel && (
                isAnchor ? (
                  <a
                    href={s.href}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold underline"
                    style={{ color: "var(--jm-primary)" }}
                  >
                    <span>{s.linkLabel}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    href={s.href}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold underline"
                    style={{ color: "var(--jm-primary)" }}
                  >
                    <span>{s.linkLabel}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
