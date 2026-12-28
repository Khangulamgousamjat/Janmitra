import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { AdminWorkspaceShell } from "@/components/admin/AdminWorkspaceShell";
import AgentObservabilityPage from "@/app/admin/observability/page";
import { StaffIdleGuard } from "@/components/auth/StaffIdleGuard";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { clearCsrfToken, setSessionPreview } from "@/lib/csrfStore";
import {
  buildStaffLoginRedirect,
  clearStaffActivity,
  sanitizeNextPath,
  STAFF_IDLE_TIMEOUT_MS,
  touchStaffActivity,
} from "@/lib/safeRedirect";

const replaceMock = vi.fn();
let currentPathname = "/admin/observability";

vi.mock("next/navigation", () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Staff/Admin security: ?next= redirect, auth gates & 30m idle timeout", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    replaceMock.mockReset();
    clearCsrfToken();
    clearStaffActivity();
    currentPathname = "/admin/observability";
  });

  afterEach(() => {
    vi.useRealTimers();
    clearCsrfToken();
    clearStaffActivity();
  });

  it("sanitizes ?next= strictly against open redirects", () => {
    expect(sanitizeNextPath("/admin/observability")).toBe("/admin/observability");
    expect(sanitizeNextPath("/admin/main/users?role=citizen")).toBe(
      "/admin/main/users?role=citizen",
    );
    expect(sanitizeNextPath("//evil.example/admin")).toBeNull();
    expect(sanitizeNextPath("https://evil.example")).toBeNull();
    expect(sanitizeNextPath("/admin\\evil")).toBeNull();
    expect(sanitizeNextPath("/admin\r\nLocation: evil")).toBeNull();
    expect(buildStaffLoginRedirect("/admin/observability", "idle")).toBe(
      "/staff/login?reason=idle&next=%2Fadmin%2Fobservability",
    );
    expect(buildStaffLoginRedirect("https://evil.example")).toBe("/staff/login");
  });

  it("redirects unauthenticated /admin/observability directly to /staff/login?next=...", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: "error",
            message: "Authentication required.",
            error_code: "UNAUTHORIZED",
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    window.history.replaceState({}, "", "/admin/observability");
    render(
      <AppUiProvider>
        <AgentObservabilityPage />
      </AppUiProvider>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(
        "/staff/login?next=%2Fadmin%2Fobservability",
      );
    });
    expect(screen.queryByRole("link", { name: /staff \/ admin login/i })).not.toBeInTheDocument();
  });

  it("blocks citizen accounts from AdminWorkspaceShell without flashing admin children", async () => {
    currentPathname = "/admin/main/users";
    window.history.replaceState({}, "", "/admin/main/users");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: "success",
            data: {
              csrf_token: "csrf-cit",
              user: {
                display_name: "Citizen User",
                role: "citizen",
                workspace_path: "/citizen",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    render(
      <AppUiProvider>
        <AdminWorkspaceShell title="Main Users" subtitle="Protected">
          <div>SENSITIVE_ADMIN_SECRET</div>
        </AdminWorkspaceShell>
      </AppUiProvider>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(
        "/staff/login?next=%2Fadmin%2Fmain%2Fusers",
      );
    });
    expect(screen.queryByText("SENSITIVE_ADMIN_SECRET")).not.toBeInTheDocument();
  });

  it("auto-logs out staff after 30 minutes of inactivity and redirects with reason=idle", async () => {
    vi.useFakeTimers();
    currentPathname = "/admin/main/ops";
    window.history.replaceState({}, "", "/admin/main/ops");

    const fetchMock = vi.fn(async (_input: RequestInfo | URL) =>
      new Response(JSON.stringify({ status: "success", data: { logged_out: true } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    touchStaffActivity(Date.now() - STAFF_IDLE_TIMEOUT_MS - 1_000);
    setSessionPreview({
      display_name: "Main Admin",
      role: "developer_main_admin",
      workspace_path: "/admin/main",
    });

    const onIdleLogout = vi.fn();
    await act(async () => {
      render(<StaffIdleGuard onIdleLogout={onIdleLogout} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes("/api/v1/auth/logout")),
    ).toBe(true);
    expect(onIdleLogout).toHaveBeenCalledTimes(1);
    expect(replaceMock).toHaveBeenCalledWith(
      "/staff/login?reason=idle&next=%2Fadmin%2Fmain%2Fops",
    );
  });

  it("NEVER logs out citizen accounts even after 3 hours of inactivity", async () => {
    vi.useFakeTimers();
    currentPathname = "/citizen";
    window.history.replaceState({}, "", "/citizen");

    const fetchMock = vi.fn(async (_input: RequestInfo | URL) =>
      new Response(JSON.stringify({ status: "success", data: { logged_out: true } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    touchStaffActivity(Date.now() - 3 * 60 * 60 * 1000);
    setSessionPreview({
      display_name: "Citizen User",
      role: "citizen",
      workspace_path: "/citizen",
    });

    const onIdleLogout = vi.fn();
    render(<StaffIdleGuard onIdleLogout={onIdleLogout} />);
    await act(async () => {
      vi.advanceTimersByTime(3 * 60 * 60 * 1000);
      await Promise.resolve();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onIdleLogout).not.toHaveBeenCalled();
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
