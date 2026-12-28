import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StaffLoginPage from "@/app/staff/login/page";
import { ActiveSessionsCard } from "@/components/auth/ActiveSessionsCard";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";
import { CitizenAuthCard } from "@/components/auth/CitizenAuthCard";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  usePathname: () => "/login",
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

describe("Phase 5 Auth & Account Security UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
  });

  it("renders Staff / Admin Login with NO signup link, NO role dropdown, handles 423 lockout, and submits ONCE", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      async (_url: RequestInfo | URL, _init?: RequestInit) =>
        new Response(
          JSON.stringify({
            status: "error",
            message: "Too many failed attempts. Try again in 300 seconds.",
            error_code: "RATE_LIMIT",
            data: { retry_after_seconds: 300 },
            metadata: { timestamp: "", correlation_id: "c1", schema_version: "v1" },
          }),
          { status: 423, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderWithUi(<StaffLoginPage />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /register/i })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Official Email"), "admin@gov.invalid");
    await user.type(screen.getByLabelText("Password"), "wrongpass");
    await user.click(screen.getByRole("button", { name: /continue to email otp/i }));

    expect(
      await screen.findByText(/account temporarily locked — retry in 05:00/i),
    ).toBeInTheDocument();
    // Regression guard: button click must NOT fire both onAction + form onSubmit!
    const loginCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/v1/auth/login"),
    );
    expect(loginCalls).toHaveLength(1);
  });

  it("transitions Staff Login into mandatory Email OTP step on 202 MFA_REQUIRED", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: "success",
              message: "OTP sent",
              data: {
                mfa_required: true,
                email_masked: "a***n@gov.invalid",
                resend_cooldown_seconds: 60,
              },
              error_code: null,
              metadata: { timestamp: "", correlation_id: "c2", schema_version: "v1" },
            }),
            { status: 202, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    renderWithUi(<StaffLoginPage />);
    await user.type(screen.getByLabelText("Official Email"), "admin@gov.invalid");
    await user.type(screen.getByLabelText("Password"), "StrongPass1!");
    await user.click(screen.getByRole("button", { name: /continue to email otp/i }));

    expect(await screen.findByLabelText("6-Digit Email OTP")).toBeInTheDocument();
    expect(screen.getByText("a***n@gov.invalid")).toBeInTheDocument();
  });

  it("switches Citizen Auth tabs and validates password mismatch in ChangePasswordModal", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithUi(<CitizenAuthCard />);

    await user.click(screen.getByRole("tab", { name: "Register" }));
    expect(screen.getByRole("button", { name: /register & send email otp/i })).toBeInTheDocument();

    rerender(
      <AppUiProvider>
        <ChangePasswordModal open onClose={() => {}} />
        <ToastHost />
      </AppUiProvider>,
    );

    await user.type(screen.getByLabelText("Current Password"), "OldPass1!");
    await user.type(screen.getByLabelText("New Password"), "NewPass1!");
    await user.type(screen.getByLabelText("Confirm New Password"), "Mismatch2!");
    await user.click(screen.getByRole("button", { name: "Update Password" }));

    await waitFor(() => {
      expect(
        screen.getByText("New password and confirm password do not match."),
      ).toBeInTheDocument();
    });
  });

  it("renders ActiveSessionsCard with Current badge and triggers revoke", async () => {
    const user = userEvent.setup();
    const onRevoke = vi.fn(async () => {});
    const onRevokeOthers = vi.fn(async () => {});

    renderWithUi(
      <ActiveSessionsCard
        sessions={[
          {
            id: "s1",
            device_label: "Desktop Chrome",
            client_type: "WEB_COOKIE",
            issued_at: "2026-12-23T10:00:00Z",
            last_active_at: "2026-12-23T11:00:00Z",
            is_current: true,
          },
          {
            id: "s2",
            device_label: "Mobile Safari",
            client_type: "WEB_COOKIE",
            issued_at: "2026-12-22T10:00:00Z",
            last_active_at: "2026-12-22T11:00:00Z",
            is_current: false,
          },
        ]}
        onRevoke={onRevoke}
        onRevokeOthers={onRevokeOthers}
      />,
    );

    expect(screen.getByText("Current")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /revoke/i }));
    expect(onRevoke).toHaveBeenCalledWith("s2");
  });
});
