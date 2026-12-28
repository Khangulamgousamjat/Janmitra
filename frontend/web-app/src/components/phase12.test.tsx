import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MainOpsPage from "@/app/admin/main/ops/page";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

import { clearCsrfToken } from "@/lib/csrfStore";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/main/ops",
}));

describe("Phase 12 Developer Main Admin Tech & AI Ops (DEV-01..06)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it("renders honest Observability not configured fallback and component health", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/v1/auth/me")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                csrf_token: "csrf-main",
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
        if (url.includes("/overview")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: { permissions: ["platform.ops.manage", "audit.read"] },
              message: "ok",
              metadata: { correlation_id: "c1", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            status: "success",
            data: {
              components: [
                { name: "FastAPI Backend", status: "UP", detail: "v0.1.0 (hackfusion_demo)" },
                { name: "Observability (Langfuse)", status: "UNSET", detail: "Observability not configured" },
              ],
              observability_configured: false,
              observability_message: "Observability not configured",
              dataset_imports: [],
              backup_recovery: { status: "LOCAL_DEV_NO_AUTOMATED_BACKUP_CONFIGURED", retention_job_count: 0, note: "Configure backups." },
              release_info: { app_version: "0.1.0", schema_version: "v1", app_profile: "hackfusion_demo", app_env: "development", cert_in_6h_tracking: true },
              incidents: [],
            },
            message: "ok",
            metadata: { correlation_id: "c2", schema_version: "v1" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    render(
      <AppUiProvider>
        <MainOpsPage />
        <ToastHost />
      </AppUiProvider>,
    );

    expect(await screen.findByText("FastAPI Backend")).toBeInTheDocument();
    expect(screen.getAllByText("Observability not configured").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: "Record Incident" })).toBeDisabled();
  });
});
