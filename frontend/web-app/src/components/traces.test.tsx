import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import PublicTracesPage from "@/app/traces/page";
import { AppUiProvider } from "@/components/providers/AppUiProvider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/traces",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("PublicTracesPage (/traces) live judge dashboard", () => {
  it("renders 5-stage pipeline, inter-agent handoffs, redaction badge, and Langfuse link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/v1/public/traces/run-pub-1")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                id: "run-pub-1",
                grievance_public_reference: "GRV-2026-TRACE01",
                provider: "gemini",
                model: "gemini-2.5-flash",
                status: "HUMAN_REVIEW_REQUIRED",
                trace_id: "jm-trace-abc123",
                trace_url: "https://cloud.langfuse.com/trace/jm-trace-abc123",
                observability_configured: true,
                redacted_for_privacy: true,
                ai_actor_log: {
                  actor: "AI_SYSTEM",
                  model: "gemini-2.5-flash",
                  confidence: 1.0,
                  timestamp: "2026-12-28T07:50:00Z",
                  reasoning: "[Protected content redacted — sensitive/identity-hidden policy enforced.]",
                },
                pipeline_flow: [
                  {
                    stage: 1,
                    key: "INTAKE",
                    title: "Intake Agent (Audio/Text)",
                    status: "COMPLETED",
                    summary: "Normalized EN payload.",
                    details: ["Language: en"],
                  },
                  {
                    stage: 2,
                    key: "VECTOR_RAG",
                    title: "Vector RAG Retrieval",
                    status: "COMPLETED",
                    summary: "Retrieved 5 precedents.",
                    details: ["Method: semantic_pgvector"],
                  },
                  {
                    stage: 3,
                    key: "POLICY_GATE",
                    title: "Policy Agent (Master Gate)",
                    status: "COMPLETED",
                    summary: "Auto-resolution REJECTED: Sensitive category.",
                    details: ["Rules: POL-SENSITIVE-C017"],
                  },
                  {
                    stage: 4,
                    key: "DECISION",
                    title: "Decision (Auto-Route / Human Queue)",
                    status: "HUMAN_QUEUE",
                    summary: "ROUTE_TO_HUMAN_REVIEW (PROPOSED_SAFE)",
                    details: ["Actor: AI_SYSTEM"],
                  },
                  {
                    stage: 5,
                    key: "ACTION",
                    title: "Webhook / Notification Action",
                    status: "COMPLETED",
                    summary: "1 WorkOrder (MOCK)",
                    details: ["Tools executed: 1"],
                  },
                ],
                handoff_chain: [
                  {
                    seq: 1,
                    from_agent: "intake_agent",
                    to_agent: "policy_gate_agent",
                    payload_summary: "Handed off classification flags.",
                    decision_note: "Auto-resolution REJECTED by Master Sheet.",
                    rule_ids: ["POL-SENSITIVE-C017"],
                    confidence: 1.0,
                  },
                ],
                rag_retrievals: [
                  {
                    source_record_id: "HIST-0042",
                    rank: 1,
                    similarity_score: 0.91,
                    evidence_summary: "[Redacted — sensitive case reference]",
                  },
                ],
                executed_tools: [],
                work_orders: [],
                notifications_sent: [],
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            status: "success",
            data: {
              items: [
                {
                  id: "run-pub-1",
                  grievance_public_reference: "GRV-2026-TRACE01",
                  workflow_version: "v2",
                  provider: "gemini",
                  model: "gemini-2.5-flash",
                  status: "HUMAN_REVIEW_REQUIRED",
                  started_at: "2026-12-28T07:50:00Z",
                  redacted_for_privacy: true,
                  policy_decision: "SENSITIVE_NEVER_AUTO_CLOSE",
                  rag_hits_count: 5,
                  retrieval_method: "semantic_pgvector",
                  autonomous_action_outcome: "PROPOSED_SAFE",
                  trace_id: "jm-trace-abc123",
                  trace_url: "https://cloud.langfuse.com/trace/jm-trace-abc123",
                },
              ],
              total: 1,
              observability_configured: true,
              observability_message: "Langfuse connected — live per-span traces active.",
              privacy_policy: "Zero citizen PII exposed.",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    render(
      <AppUiProvider>
        <PublicTracesPage />
      </AppUiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Intake Agent (Audio/Text)")).toBeInTheDocument();
      expect(screen.getByText("Policy Agent (Master Gate)")).toBeInTheDocument();
      expect(screen.getByText(/Sensitive Content Redacted/i)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /open langfuse trace/i })).toHaveAttribute(
        "href",
        "https://cloud.langfuse.com/trace/jm-trace-abc123",
      );
      expect(screen.getByText(/HIST-0042/)).toBeInTheDocument();
      expect(screen.getByText(/AI_SYSTEM Audit Actor Log/i)).toBeInTheDocument();
    });
  });
});
