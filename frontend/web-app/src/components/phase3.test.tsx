import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LanguageShutterDropdown } from "@/components/brand/LanguageShutterDropdown";
import { ThemeSwatchPicker } from "@/components/brand/ThemeSwatchPicker";
import { UpdatesTickerBar } from "@/components/brand/UpdatesTickerBar";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { FormErrorSummary, PermissionDeniedState } from "@/components/state/DefensiveStates";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { PasswordInput } from "@/components/ui/PasswordInput";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithProvider(ui: React.ReactElement) {
  return render(<AppUiProvider>{ui}</AppUiProvider>);
}

describe("Phase 3 Design System & Primitives", () => {
  it("renders 4 color-only theme circles with NO visible text names and persists selection", async () => {
    const user = userEvent.setup();
    renderWithProvider(<ThemeSwatchPicker />);

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    // Zero visible text inside any swatch button
    for (const btn of buttons) {
      expect(btn.textContent?.trim()).toBe("");
    }
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");

    await user.click(buttons[1]!);
    expect(document.documentElement.getAttribute("data-theme")).toBe("maroon");
    expect(window.localStorage.getItem("janmitra_theme_v1")).toBe("maroon");
  });

  it("opens LanguageShutterDropdown and switches to Marathi", async () => {
    const user = userEvent.setup();
    renderWithProvider(<LanguageShutterDropdown />);

    const trigger = screen.getByRole("button", { name: /select language/i });
    await user.click(trigger);
    await user.click(screen.getByRole("option", { name: "मराठी" }));

    expect(document.documentElement.lang).toBe("mr");
    expect(window.localStorage.getItem("janmitra_locale_v1")).toBe("mr");
  });

  it("toggles UpdatesTickerBar pause/play state", async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <UpdatesTickerBar
        items={[{ id: "1", messageEn: "Portal update active." }]}
      />,
    );

    const pauseBtn = screen.getByRole("button", { name: /pause updates/i });
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    await user.click(pauseBtn);
    expect(screen.getByRole("button", { name: /play updates/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("guards ActionButton against synchronous double-clicks", async () => {
    const user = userEvent.setup();
    let resolveFn!: () => void;
    const asyncAction = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveFn = resolve;
        }),
    );

    render(<ActionButton onAction={asyncAction}>Save</ActionButton>);
    const btn = screen.getByRole("button", { name: "Save" });
    await user.click(btn);
    await user.click(btn);

    expect(asyncAction).toHaveBeenCalledTimes(1);
    expect(btn).toBeDisabled();

    resolveFn();
    await waitFor(() => expect(btn).not.toBeDisabled());
  });

  it("never trims PasswordInput and toggles visibility cleanly", async () => {
    const user = userEvent.setup();
    render(<PasswordInput label="Secret" defaultValue="" />);
    const input = screen.getByLabelText("Secret") as HTMLInputElement;
    await user.type(input, "  pass  ");
    expect(input.value).toBe("  pass  ");
    expect(input.type).toBe("password");

    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(input.type).toBe("text");
  });

  it("renders PermissionDeniedState and jumps focus from FormErrorSummary", async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <>
        <input id="target-field" />
        <FormErrorSummary
          errors={[{ fieldId: "target-field", label: "Title", message: "Required" }]}
        />
        <PermissionDeniedState />
      </>,
    );

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /title: required/i }));
    expect(document.getElementById("target-field")).toHaveFocus();
  });

  it("keeps input focus inside ModalPortal when parent re-renders with inline onClose (CMP-T16)", async () => {
    const user = userEvent.setup();
    function Wrapper() {
      const [val, setVal] = useState("");
      return (
        <ModalPortal open title="Focus Test" onClose={() => {}}>
          <input
            aria-label="Modal Input"
            value={val}
            onChange={(e) => setVal(e.target.value)}
          />
        </ModalPortal>
      );
    }

    render(<Wrapper />);
    const input = screen.getByLabelText("Modal Input");
    await user.click(input);
    await user.type(input, "hello");
    expect(input).toHaveValue("hello");
    expect(input).toHaveFocus();
  });

  it("renders ActionButton icon + label inline on one horizontal row (no vertical stacking)", () => {
    render(
      <ActionButton>
        <svg aria-hidden="true" className="h-4 w-4" />
        <span>Track Status</span>
      </ActionButton>,
    );
    const btn = screen.getByRole("button", { name: "Track Status" });
    expect(btn.className).toContain("whitespace-nowrap");
    expect(btn.className).toContain("shrink-0");
    const innerSpan = btn.firstElementChild;
    expect(innerSpan).not.toBeNull();
    expect(innerSpan!.className).toContain("inline-flex");
    expect(innerSpan!.className).toContain("items-center");
    expect(innerSpan!.className).toContain("gap-2");
    expect(innerSpan!.className).toContain("whitespace-nowrap");
  });
});
