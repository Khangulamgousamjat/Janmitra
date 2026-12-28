import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PublicMainPage from "@/app/page";
import { InFocusPortalGrid } from "@/components/home/InFocusPortalGrid";
import { LeadershipBanner } from "@/components/home/LeadershipBanner";
import { MonumentHeroBanner } from "@/components/home/MonumentHeroBanner";
import { PortalEntryHub } from "@/components/home/PortalEntryHub";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  usePathname: () => "/",
}));

function renderWithUi(ui: React.ReactElement) {
  return render(
    <AppUiProvider>
      {ui}
      <ToastHost />
    </AppUiProvider>,
  );
}

describe("Phase 4 Public Main Page (CIT-01)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Red Fort hero banner with solid pill search bar and mic trigger", async () => {
    const user = userEvent.setup();
    renderWithUi(<MonumentHeroBanner />);

    const img = screen.getByRole("img", { name: /red fort/i });
    expect(img).toHaveAttribute("src", "/assets/brand/red-fort-banner.jpg");

    const input = screen.getByRole("textbox");
    await user.type(input, "GRV-2026-004512");
    await user.click(screen.getByRole("button", { name: /search \/ continue/i }));
    expect(pushMock).toHaveBeenCalledWith("/track?id=GRV-2026-004512");
  });

  it("renders PM of India and CM of Maharashtra with honest placeholder notice", () => {
    renderWithUi(<LeadershipBanner />);

    expect(screen.getByText("Shri Narendra Modi")).toBeInTheDocument();
    expect(screen.getByText("Shri Devendra Fadnavis")).toBeInTheDocument();
    expect(screen.getByText(/authorised portrait slots/i)).toBeInTheDocument();
  });

  it("renders real portrait img when LeadershipBanner item is authorised_for_prod", () => {
    renderWithUi(
      <LeadershipBanner
        items={[
          {
            slot_key: "pm_india",
            office_en: "Hon'ble Prime Minister of India",
            leader_name: "Shri Narendra Modi",
            organization_en: "Government of India",
            portrait_asset_path: "/assets/brand/leader-pm-india.jpg",
            display_order: 1,
            authorised_for_prod: true,
          },
        ]}
      />,
    );
    const img = screen.getByRole("img", { name: "Shri Narendra Modi" });
    expect(img).toHaveAttribute("src", "/assets/brand/leader-pm-india.jpg");
    expect(screen.queryByText(/authorised portrait slots/i)).not.toBeInTheDocument();
  });

  it("highlights Guest submission with full 10/3/3 media evidence and zero login blockage", () => {
    renderWithUi(<PortalEntryHub />);

    expect(screen.getByText("Submit Without Login (Guest)")).toBeInTheDocument();
    expect(screen.getByText("No login required")).toBeInTheDocument();
    expect(screen.getByText(/full media evidence with zero blockage/i)).toBeInTheDocument();
    expect(screen.getByText(/10 photos/i)).toBeInTheDocument();
    expect(screen.getByText(/3 videos/i)).toBeInTheDocument();
    expect(screen.getByText(/3 PDFs/i)).toBeInTheDocument();
    expect(screen.queryByText(/staff \/ admin login/i)).not.toBeInTheDocument();
  });

  it("handles InFocusPortalGrid loading, error retry, and loaded department rows", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = renderWithUi(
      <InFocusPortalGrid departments={[]} loading={true} error={null} onRetry={onRetry} />,
    );
    expect(screen.getByText("Supported Departments (0)")).toBeInTheDocument();

    rerender(
      <AppUiProvider>
        <InFocusPortalGrid
          departments={[]}
          loading={false}
          error="Backend unavailable"
          onRetry={onRetry}
        />
        <ToastHost />
      </AppUiProvider>,
    );
    expect(screen.getByText("Backend unavailable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <AppUiProvider>
        <InFocusPortalGrid
          departments={[
            {
              department_id: "D001",
              name: "Water Supply",
              service_scope: "Drinking water & pipeline repairs",
              jurisdiction_type: "Municipal",
              is_mock_data: true,
            },
          ]}
          loading={false}
          error={null}
          onRetry={onRetry}
        />
        <ToastHost />
      </AppUiProvider>,
    );
    expect(screen.getByText("Supported Departments (1)")).toBeInTheDocument();
    expect(screen.getByText("Water Supply")).toBeInTheDocument();
    expect(screen.getByText("D001")).toBeInTheDocument();
  });

  it("loads live public API payloads cleanly into CIT-01 page.tsx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/departments")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                items: [
                  {
                    department_id: "D001",
                    name: "Water Supply Department",
                    service_scope: "Pipelines & supply",
                    jurisdiction_type: "Municipal",
                    is_mock_data: true,
                  },
                ],
                total: 1,
                source: "csv_reference",
              },
              message: "ok",
              correlation_id: "t1",
              schema_version: "1.0",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/announcements")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                items: [
                  {
                    id: "a-1",
                    message_en: "Live API Ticker Notice",
                    message_hi: "लाइव एपीआई सूचना",
                    message_mr: "थेट एपीआय सूचना",
                    link_url: "/help",
                  },
                ],
                total: 1,
              },
              message: "ok",
              correlation_id: "t2",
              schema_version: "1.0",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            status: "success",
            data: {
              assets: [],
              leadership: [
                {
                  slot_key: "pm_india",
                  office_en: "Hon'ble Prime Minister of India",
                  leader_name: "Shri Narendra Modi",
                  organization_en: "Government of India",
                  portrait_asset_path: "/assets/brand/leader-pm-india.jpg",
                  display_order: 1,
                  authorised_for_prod: false,
                },
              ],
              source: "demo_default",
              profile: "hackfusion_demo",
            },
            message: "ok",
            correlation_id: "t3",
            schema_version: "1.0",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    renderWithUi(<PublicMainPage />);

    await waitFor(() => {
      expect(screen.getByText("Water Supply Department")).toBeInTheDocument();
    });
    expect(screen.getAllByText("Live API Ticker Notice").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Shri Narendra Modi")).toBeInTheDocument();
  });
});
