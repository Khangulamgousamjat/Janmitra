import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FooterBar } from "@/components/layout/FooterBar";
import { AppUiProvider } from "@/components/providers/AppUiProvider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("FooterBar Policy Popup Modal", () => {
  it("shows only clean official footer links and opens Privacy policy popup modal on click", async () => {
    const user = userEvent.setup();
    render(
      <AppUiProvider>
        <FooterBar />
      </AppUiProvider>,
    );

    expect(screen.queryByText(/hackfusion/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^security$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^accessibility$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^privacy$/i }));
    expect(await screen.findByRole("dialog", { name: /data protection & privacy notice/i })).toBeInTheDocument();
    expect(screen.getByText(/what information we collect/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^close$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
