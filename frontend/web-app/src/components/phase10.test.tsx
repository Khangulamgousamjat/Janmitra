import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StaffGrievanceDetailPage from "@/app/admin/local/grievances/[id]/page";
import LocalAdminDashboardPage from "@/app/admin/local/page";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

import { clearCsrfToken } from "@/lib/csrfStore";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/local",
  useParams: () => ({ id: "GRV-2026-TEST01" }),
}));

function renderWithUi(ui: React.ReactElement) {
  return render(
    <AppUiProvider>
      {ui}
      <ToastHost />
    </AppUiProvider>,
  );
}

describe("Phase 10 District / Municipal Admin Workspace (/admin/local)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it("displays Personal KPIs Only badge for worker-scoped accounts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes("/api/v1/auth/me")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                csrf_token: "csrf-w1",
                user: {
                  display_name: "Worker One",
                  role: "district_municipal_admin",
                  workspace_path: "/admin/local",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
            JSON.stringify({
              status: "success",
              data: {
                scope_mode: "PERSONAL_ONLY",
                kpis: { assigned_total: 2, pending_review: 1, in_progress: 1, resolved: 0 },
                permissions: ["grievance.work.assigned", "grievance.reject.recommend", "stats.personal.only"],
                role: "district_municipal_admin",
              },
              message: "ok",
              metadata: { correlation_id: "c1", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
      }),
    );

    renderWithUi(<LocalAdminDashboardPage />);
    expect(await screen.findByText(/Personal KPIs Only \(Field Worker Mode\)/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Area & Duplicates/i })).not.toBeInTheDocument();
  });

  it("shows Recommend Rejection (NOT Approve Rejection or Assign) for worker accounts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes("/api/v1/auth/me")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                csrf_token: "csrf-w1",
                user: {
                  display_name: "Worker One",
                  role: "district_municipal_admin",
                  workspace_path: "/admin/local",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
            JSON.stringify({
              status: "success",
              data: {
                public_reference: "GRV-2026-TEST01",
                title: "Broken manhole cover",
                description: "Open manhole cover near market entrance.",
                status: "ASSIGNED",
                priority: "HIGH",
                sensitive: false,
                identity_hiding: false,
                department_name: "Roads & Bridges",
                category_name: "Road Safety",
                version: 2,
                active_assignee: { id: "u1", display_name: "Worker One" },
                ai_advisory: { rationale_summary: "Human review recommended.", duplicate_candidates_count: 0 },
                internal_notes: [],
                clarifications: [],
                permissions: ["grievance.work.assigned", "grievance.reject.recommend", "stats.personal.only"],
              },
              message: "ok",
              metadata: { correlation_id: "c2", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
      }),
    );

    renderWithUi(<StaffGrievanceDetailPage />);
    expect(await screen.findByRole("button", { name: "Recommend Rejection" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve Rejection" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Assign \/ Reassign/i)).not.toBeInTheDocument();
  });
});
