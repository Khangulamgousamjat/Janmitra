import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AnnouncementsManagerPage from "@/app/admin/state/announcements/page";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

import { clearCsrfToken } from "@/lib/csrfStore";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/state/announcements",
}));

describe("Phase 11 State Admin Updates Ticker Manager (APR-050)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it("renders ticker items with LIVE/HIDDEN badges and Publish Update form", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/v1/auth/me")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                csrf_token: "csrf-state",
                user: {
                  display_name: "State Admin",
                  role: "state_admin",
                  workspace_path: "/admin/state",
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
              data: { permissions: ["announcements.manage", "account.district.manage"] },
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
              items: [
                {
                  id: "a1",
                  message_en: "Scheduled maintenance tonight.",
                  message_hi: null,
                  message_mr: "आज रात्री देखभाल कार्य.",
                  link_url: "/help",
                  is_pinned: true,
                  is_active: true,
                  display_order: 1,
                  version: 1,
                },
              ],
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
        <AnnouncementsManagerPage />
        <ToastHost />
      </AppUiProvider>,
    );

    expect(await screen.findByText("Scheduled maintenance tonight.")).toBeInTheDocument();
    expect(screen.getByText("LIVE")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish Update" })).toBeDisabled();
  });
});
