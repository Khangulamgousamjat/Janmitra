import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EvidenceUploader } from "@/components/intake/EvidenceUploader";
import { GrievanceIntakeWizard } from "@/components/intake/GrievanceIntakeWizard";
import { dedupeAndMergeSpeech, VoiceNoteRecorder } from "@/components/intake/VoiceNoteRecorder";
import { AppUiProvider } from "@/components/providers/AppUiProvider";
import { ToastHost } from "@/components/ui/ToastHost";

vi.mock("next/navigation", () => ({
  usePathname: () => "/submit/guest",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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

describe("Phase 6 Grievance Intake Wizard & 10/3/3 Evidence Uploader", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders EvidenceUploader 10/3/3 counters, scan badges, and triggers remove", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn(async () => {});
    const onUpload = vi.fn(async () => {});

    renderWithUi(
      <EvidenceUploader
        items={[
          {
            id: "f1",
            original_filename: "leak.jpg",
            file_kind: "IMAGE",
            mime_detected: "image/jpeg",
            size_bytes: 2048,
            sha256: "abc",
            scan_status: "CLEAN",
            quarantine_reason: null,
          },
          {
            id: "f2",
            original_filename: "bad.pdf",
            file_kind: "PDF",
            mime_detected: "application/pdf",
            size_bytes: 1024,
            sha256: "def",
            scan_status: "REJECTED",
            quarantine_reason: "Malware test signature detected.",
          },
        ]}
        onUploadFile={onUpload}
        onRemoveFile={onRemove}
      />,
    );

    expect(screen.getByText(/Images: 1\/10 · Videos: 0\/3 · PDFs: 1\/3/i)).toBeInTheDocument();
    expect(screen.getByText("VERIFIED CLEAN")).toBeInTheDocument();
    expect(screen.getByText("QUARANTINED")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove bad.pdf" }));
    expect(onRemove).toHaveBeenCalledWith("f2");
  });

  it("walks Guest through Step 1 (zero login/OTP) -> Step 2 (evidence enabled) -> Step 3 (NO duplicate prompt) -> Step 4 (3 unticked declarations)", async () => {
    const user = userEvent.setup({ delay: null });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/categories")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                items: [
                  {
                    category_id: "C001",
                    category_name: "Water Supply",
                    subcategory_name: "No water",
                    department_id: "D001",
                    sla_days: 3,
                    sensitive: false,
                    identity_hiding: false,
                    default_priority: "HIGH",
                    auto_resolution_allowed: true,
                  },
                ],
                total: 1,
              },
              message: "ok",
              metadata: { correlation_id: "t1", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/jurisdictions")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                items: [
                  { code: "IN-MH-NANDED-NANDED", name: "Nanded", type: "TALUKA", parent_code: null },
                ],
                total: 1,
              },
              message: "ok",
              metadata: { correlation_id: "t2", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.endsWith("/drafts") && init?.method === "POST") {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                id: "11111111-1111-1111-1111-111111111111",
                submission_mode: "GUEST",
                locale: "en",
                payload: {},
                guest_draft_token: "guest-tok-xyz",
              },
              message: "ok",
              metadata: { correlation_id: "t3", schema_version: "v1" },
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url.includes("/analyse")) {
          return new Response(
            JSON.stringify({
              status: "success",
              data: {
                ai_status: "advisory_keyword_fallback",
                disclaimer: "Advisory only.",
                suggested_category_id: "C001",
                suggested_category_name: "Water Supply",
                ai_summary: "No drinking water supply in Ward 4.",
                follow_up_questions: [],
              },
              message: "ok",
              metadata: { correlation_id: "t4", schema_version: "v1" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            status: "success",
            data: { id: "11111111-1111-1111-1111-111111111111", payload: {} },
            message: "ok",
            metadata: { correlation_id: "t5", schema_version: "v1" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    renderWithUi(<GrievanceIntakeWizard mode="GUEST" />);
    expect(screen.getByText(/no login · no otp required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/mobile number/i), "9876543210");
    await user.type(screen.getByLabelText(/email address/i), "guest@example.com");
    await user.click(screen.getByRole("button", { name: /continue to issue & evidence/i }));

    expect(await screen.findByText(/step 2 — issue, location & evidence/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Issue Title"), "No drinking water");
    await user.type(
      screen.getByLabelText("Detailed Description"),
      "No drinking water supply in Ward 4 since Monday morning.",
    );
    await user.click(screen.getByRole("button", { name: /review draft/i }));

    expect(await screen.findByText(/step 3 — review your summary/i)).toBeInTheDocument();
    // PRD v6.0 HARD RULE: NEVER show duplicate prompt on citizen review screen!
    expect(screen.queryByText(/duplicate/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /continue to declarations/i }));
    const submitBtn = await screen.findByRole("button", { name: /submit grievance officially/i });
    expect(submitBtn).toBeDisabled();

    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(3);
    for (const box of boxes) {
      expect(box).not.toBeChecked();
      await user.click(box);
    }
    expect(submitBtn).not.toBeDisabled();
  }, 30000);

  it("shows honest manual-typing fallback in VoiceNoteRecorder when mic API is unavailable", async () => {
    const user = userEvent.setup();
    renderWithUi(<VoiceNoteRecorder onTranscript={() => {}} />);

    await user.click(screen.getByRole("button", { name: /voice note/i }));
    expect(
      await screen.findByText(/voice recording is not supported/i),
    ).toBeInTheDocument();
  });

  it("deduplicates cumulative Android Web Speech segments without repeating sentences", () => {
    let text = "";
    text = dedupeAndMergeSpeech(text, "there");
    text = dedupeAndMergeSpeech(text, "there is");
    text = dedupeAndMergeSpeech(text, "there is no water");
    text = dedupeAndMergeSpeech(text, "there is no water");
    text = dedupeAndMergeSpeech(text, "no water from Monday");
    expect(text).toBe("there is no water from Monday");
  });
});
