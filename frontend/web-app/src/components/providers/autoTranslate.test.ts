import { describe, expect, it } from "vitest";
import { shouldAutoTranslateText } from "@/components/providers/AutoPageTranslator";

describe("AutoPageTranslator text filter", () => {
  it("translates English UI labels and sentences", () => {
    expect(shouldAutoTranslateText("Your Grievance Workspace")).toBe(true);
    expect(shouldAutoTranslateText("Saved Drafts")).toBe(true);
    expect(shouldAutoTranslateText("No grievances submitted yet.")).toBe(true);
  });

  it("skips Grievance IDs, emails, URLs, pure numbers, and Devanagari text", () => {
    expect(shouldAutoTranslateText("GRV-2026-A1B2C3D4")).toBe(false);
    expect(shouldAutoTranslateText("citizen@example.com")).toBe(false);
    expect(shouldAutoTranslateText("https://janmitra-gk.vercel.app")).toBe(false);
    expect(shouldAutoTranslateText("42 / 100")).toBe(false);
    expect(shouldAutoTranslateText("नमस्कार नागरिक")).toBe(false);
    expect(shouldAutoTranslateText("C001")).toBe(false);
    expect(shouldAutoTranslateText("D012")).toBe(false);
    expect(shouldAutoTranslateText("HI")).toBe(false);
    expect(shouldAutoTranslateText("MR")).toBe(false);
    expect(shouldAutoTranslateText("EN")).toBe(false);
    expect(shouldAutoTranslateText("English")).toBe(false);
  });
});
