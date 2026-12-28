import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DistrictHotspotMap } from "@/components/admin/DistrictHotspotMap";
import { CitizenChatPortal } from "@/components/intake/CitizenChatPortal";
import { AppUiProvider } from "@/components/providers/AppUiProvider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/chat",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Parts D & E UI: CitizenChatPortal (Hinglish + Track) & DistrictHotspotMap", () => {
  it("switches to Hinglish in Chat and handles complaint structuring & Grievance ID tracking", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/v1/intake/structure")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                ai_status: "advisory_keyword_fallback",
                detected_language: "hinglish",
                disclaimer: "Advisory only.",
                suggested_category_id: "C001",
                suggested_category_name: "Water Supply",
                suggested_title: "Bhokar ward 5 mein paani band",
                ai_summary: "Ward 5 Bhokar mein 3 din se paani supply nahi aa raha.",
                extracted_location: {
                  taluka_code: "IN-MH-NANDED-BHOKAR",
                  taluka_name: "Bhokar",
                  address: "Ward 5, Bhokar",
                  landmark: null,
                },
                advisory_urgency: { level: "HIGH", rationale: "3 days outage", advisory_only: true },
                missing_details: [],
                follow_up_questions: [],
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/public-status")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                public_reference: "GRV-2026-TRACK99",
                status: "IN_PROGRESS",
                department_name: "Water Supply Department",
                category_name: "Water Supply",
                submitted_at: "2026-12-27T00:00:00Z",
                resolution_due_at: "2026-12-30T00:00:00Z",
                timeline: [],
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ status: "error", message: "unauth" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );

    render(
      <AppUiProvider>
        <CitizenChatPortal />
      </AppUiProvider>,
    );

    // Initial English greeting updates immediately on EN -> मराठी -> हिंदी -> Hinglish!
    expect(screen.getByText(/Describe your complaint in your own words/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "मराठी" }));
    expect(screen.getByText(/तुमची तक्रार तुमच्या शब्दांत लिहा किंवा बोला/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "हिंदी" }));
    expect(screen.getByText(/अपनी शिकायत अपने शब्दों में लिखें या बोलें/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hinglish" }));
    expect(screen.getByText(/Apni complaint simple Hinglish mein likhiye ya boliye/i)).toBeInTheDocument();
    const input = screen.getByPlaceholderText(/Complaint ya Grievance ID likho/i);
    await user.type(input, "Mere ward 5 Bhokar mein 3 din se paani nahi aa raha");
    await user.click(screen.getByRole("button", { name: /Bhejo/i }));

    await waitFor(() => {
      expect(screen.getByText(/Submit karne se pehle detail check kar lo/i)).toBeInTheDocument();
      expect(screen.getByText(/Water Supply/)).toBeInTheDocument();
      expect(screen.getByText(/Taluka: Bhokar/)).toBeInTheDocument();
    });

    await user.type(input, "GRV-2026-TRACK99");
    await user.click(screen.getByRole("button", { name: /Bhejo/i }));
    await waitFor(() => {
      expect(screen.getByText(/Water Supply Department/)).toBeInTheDocument();
      expect(screen.getAllByText(/IN PROGRESS/).length).toBeGreaterThanOrEqual(1);
    });
  });

  it("renders interactive Nanded taluka hotspot map and updates detail panel on click", async () => {
    const user = userEvent.setup();
    render(
      <DistrictHotspotMap
        areas={[
          {
            area_name: "Nanded",
            grievance_count: 2,
            open_escalations: 0,
            incident_count: 0,
            intensity: "MEDIUM",
            lat: 19.1383,
            lng: 77.321,
            x_pct: 42,
            y_pct: 48,
          },
          {
            area_name: "Bhokar",
            grievance_count: 11,
            open_escalations: 3,
            incident_count: 2,
            intensity: "HOTSPOT",
            lat: 19.2167,
            lng: 77.6667,
            x_pct: 68,
            y_pct: 40,
          },
        ]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Bhokar: 11 complaints/i }));
    await waitFor(() => {
      expect(screen.getByText("HOTSPOT")).toBeInTheDocument();
      expect(screen.getByText("11")).toBeInTheDocument();
      expect(screen.getByText("3")).toBeInTheDocument();
    });
  });
});
