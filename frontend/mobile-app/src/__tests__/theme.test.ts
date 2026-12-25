import { describe, expect, it } from "vitest";
import { buildThemeColors, DEFAULT_THEME_ID, Elevations, Timings } from "../theme/colors";

describe("Phase M2 theme tokens & timings", () => {
  it("defaults to Peacock Blue #14475A and maps all 4 locked themes cleanly", () => {
    expect(DEFAULT_THEME_ID).toBe("peacock");
    expect(buildThemeColors("peacock").primary).toBe("#14475A");
    expect(buildThemeColors("maroon").primary).toBe("#6E1F2E");
    expect(buildThemeColors("black").primary).toBe("#1A1A1A");
    expect(buildThemeColors("navy").primary).toBe("#14233F");
    expect(buildThemeColors("peacock").bgCream).toBe("#FCF8F3");
    expect(buildThemeColors("maroon").surface).toBe("#FFFFFF");
  });

  it("enforces solid no-glass elevations and locked UX timing constants", () => {
    expect(Elevations.none.elevation).toBe(0);
    expect(Elevations.sm.shadowColor).toBe("#4A121C");
    expect(Timings.actionSuccessHoldMs).toBe(1200);
    expect(Timings.copyFeedbackMs).toBe(1500);
    expect(Timings.slowNetworkMs).toBe(4000);
    expect(Timings.splashTimeoutMs).toBe(10000);
    expect(Timings.doubleBackExitMs).toBe(2000);
    expect(Timings.sessionCheckCooldownMs).toBe(60000);
  });
});
