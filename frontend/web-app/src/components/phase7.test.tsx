import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CitizenDashboardPage from "@/app/citizen/page";
import PublicTrackPage from "@/app/track/page";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/citizen",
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

describe("Phase 7 Public Tracking & Citizen Dashboard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders public tracker with NO mobile lookup and displays public-safe timeline", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "success",
              data: {
                public_reference: "GRV-2026-AABBCCDD",
                status: "IN_PROGRESS",
                department_name: "Water Supply",
                category_name: "No Water",
                submitted_at: "2026-12-20T10:00:00Z",
                resolution_due_at: "2026-12-23T10:00:00Z",
                timeline: [
                  {
                    status: "SUBMITTED",
                    created_at: "2026-12-20T10:00:00Z",
                    note: "Status updated to Submitted",
                  },
                ],
              },
              message: "ok",
              metadata: { correlation_id: "t1", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    renderWithUi(<PublicTrackPage />);
    expect(screen.queryByPlaceholderText(/mobile/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Grievance ID"), "grv-2026-aabbccdd");
    await user.click(screen.getByRole("button", { name: /track status/i }));

    expect(await screen.findByText("GRV-2026-AABBCCDD")).toBeInTheDocument();
    expect(screen.getByText("Water Supply")).toBeInTheDocument();
    expect(screen.getByText("Status updated to Submitted")).toBeInTheDocument();
  });

  it("renders Citizen Dashboard 5 KPI cards and recent grievance rows", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "success",
              data: {
                summary: { total: 4, pending: 1, in_progress: 1, resolved: 2, rejected: 0 },
                items: [
                  {
                    public_reference: "GRV-2026-11223344",
                    title: "Broken footpath tiles",
                    status: "IN_PROGRESS",
                    priority: "MEDIUM",
                    department_name: "Roads & Bridges",
                    submitted_at: "2026-12-21T08:00:00Z",
                    resolution_due_at: "2026-12-28T08:00:00Z",
                  },
                ],
                total: 1,
                page: 1,
                page_size: 5,
              },
              message: "ok",
              metadata: { correlation_id: "t2", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    renderWithUi(<CitizenDashboardPage />);
    expect(await screen.findByText("Broken footpath tiles")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("In Progress")).toBeInTheDocument();
    expect(screen.getByText("Resolved")).toBeInTheDocument();
    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });
});
