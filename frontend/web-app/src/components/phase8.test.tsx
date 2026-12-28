import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AgentObservabilityPage from "@/app/admin/observability/page";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/observability",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithUi(ui: React.ReactElement) {
  return render(
    <AppUiProvider>
      {ui}
      <ToastHost />
    </AppUiProvider>,
  );
}

describe("Phase 8 Agent Observability View (ADM-09)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("displays honest Observability not configured notice and renders 8-node trace", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/auth/me")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                user: { id: "u-adm", display_name: "State Admin", role: "state_admin" },
                csrf_token: "csrf-test",
              },
              message: "ok",
              metadata: { correlation_id: "c0", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.endsWith("/status")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                workflow_version: "langgraph-8node-v1",
                llm_provider: "deterministic_fallback",
                observability_configured: false,
                observability_message: "Observability not configured",
              },
              message: "ok",
              metadata: { correlation_id: "c1", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.endsWith("/runs")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                items: [
                  {
                    id: "run-12345678",
                    workflow_version: "langgraph-8node-v1",
                    provider: "deterministic_fallback",
                    status: "HUMAN_REVIEW_REQUIRED",
                    started_at: "2026-12-23T12:00:00Z",
                  },
                ],
                total: 1,
              },
              message: "ok",
              metadata: { correlation_id: "c2", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            status: "success",
            data: {
              id: "run-12345678",
              grievance_public_reference: "GRV-2026-1234",
              workflow_version: "langgraph-8node-v1",
              provider: "deterministic_fallback",
              model: "rule-engine-v1",
              status: "HUMAN_REVIEW_REQUIRED",
              observability_configured: false,
              trace_id: null,
              trace_url: null,
              duplicate_candidates_count: 1,
              rag_retrievals: [],
              steps: [
                {
                  sequence_no: 5,
                  step_name: "policy_gate",
                  agent_name: "policy_gate_node",
                  status: "COMPLETED",
                  confidence: 1.0,
                  output: {
                    summary: "Policy Gate requires mandatory human review.",
                    uncertainty_flags: ["human_review_required"],
                    references: ["POL-SENSITIVE-C010"],
                  },
                },
              ],
            },
            message: "ok",
            metadata: { correlation_id: "c3", schema_version: "v1" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    renderWithUi(<AgentObservabilityPage />);
    expect(await screen.findByText("Observability not configured")).toBeInTheDocument();
    expect(screen.getByText(/policy_gate_node/i)).toBeInTheDocument();
    expect(screen.getByText(/POL-SENSITIVE-C010/i)).toBeInTheDocument();
    expect(screen.getByText(/Duplicates \(staff-only\): 1/i)).toBeInTheDocument();
  });
});
