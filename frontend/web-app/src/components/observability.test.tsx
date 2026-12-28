import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import AgentObservabilityPage from "@/app/admin/observability/page";

import { clearCsrfToken } from "@/lib/csrfStore";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/observability",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("AgentObservabilityPage legacy v1 AiRun safety", () => {
  it("renders legacy v1 AiRun rows missing decision/forecast_factors without crashing", async () => {
    clearCsrfToken();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/v1/auth/me")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                csrf_token: "csrf-obs",
                user: {
                  display_name: "Main Admin",
                  role: "developer_main_admin",
                  workspace_path: "/admin/main",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/v1/agents/status")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                llm_provider: "gemini",
                llm_model: "gemini-2.5-flash",
                observability_configured: false,
                observability_message: "Observability not configured",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/api/v1/agents/runs/run-legacy-v1")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                id: "run-legacy-v1",
                grievance_public_reference: "GRV-2026-LEGACY01",
                workflow_version: "v1",
                provider: "gemini",
                model: "gemini-2.5-flash",
                status: "COMPLETED",
                observability_configured: false,
                trace_id: null,
                trace_url: null,
                policy_gate: {
                  sensitive: true,
                  identity_hiding: true,
                  human_review_required: true,
                  rule_ids: ["POL-SENSITIVE-C017"],
                },
                delay_forecast: {
                  advisory_priority: "CRITICAL",
                  breach_risk_forecast: "HIGH",
                },
                steps: [
                  {
                    sequence_no: 5,
                    step_name: "policy_gate",
                    agent_name: "policy_gate_node",
                    status: "COMPLETED",
                    confidence: 1.0,
                    output: { summary: "Legacy policy step." },
                  },
                ],
                rag_retrievals: [],
                duplicate_candidates_count: 0,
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
                  id: "run-legacy-v1",
                  grievance_public_reference: "GRV-2026-LEGACY01",
                  workflow_version: "v1",
                  provider: "gemini",
                  status: "COMPLETED",
                  started_at: "2026-12-27T00:00:00Z",
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    render(
      <AppUiProvider>
        <AgentObservabilityPage />
      </AppUiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/SENSITIVE NEVER AUTO CLOSE/i)).toBeInTheDocument();
      expect(screen.getByText(/IDENTITY HIDDEN/i)).toBeInTheDocument();
      expect(screen.getByText(/Legacy policy step\./i)).toBeInTheDocument();
    });
  });
});
