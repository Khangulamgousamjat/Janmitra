import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}));

vi.mock("expo-print", () => ({
  printToFileAsync: vi.fn(async () => ({ uri: "file:///tmp/receipt.pdf" })),
}));

vi.mock("expo-sharing", () => ({
  isAvailableAsync: vi.fn(async () => true),
  shareAsync: vi.fn(async () => {}),
}));

vi.mock("@react-native-community/netinfo", () => ({
  default: {
    addEventListener: vi.fn(() => () => {}),
    fetch: vi.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  },
}));

import { intakeService } from "../services/intakeService";
import { NetworkService, OfflineGuardError } from "../services/networkService";
import { pdfExportService } from "../services/pdfExportService";

describe("Phase M6 Intake & Receipt PDF Services", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    NetworkService.setOnlineForTest(true);
  });

  it("blocks final submit offline and forwards Idempotency-Key + X-Guest-Draft-Token online", async () => {
    NetworkService.setOnlineForTest(false);
    await expect(
      intakeService.submitGrievanceAtomic({
        idempotencyKey: "idem-m6-1234",
        guestDraftToken: "gtok-1",
        payload: {
          draft_id: "d-1",
          title: "Water issue",
          description: "No drinking water for three days.",
          language: "en",
          category_id: "C003",
          accuracy_accepted: true,
          evidence_relevance_accepted: true,
          consequences_accepted: true,
        },
      }),
    ).rejects.toBeInstanceOf(OfflineGuardError);

    NetworkService.setOnlineForTest(true);
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: "success",
            message: "submitted",
            data: {
              grievance_id: "uuid-1",
              public_reference: "GRV-2026-ABCD1234",
              submission_mode: "GUEST",
              status: "Submitted",
              title: "Water issue",
              category_id: "C003",
              category_name: "Water Supply",
              department_name: "Water Dept",
              sla_days: 3,
              submitted_at: "2026-12-26T10:00:00Z",
              resolution_due_at: "2026-12-29T10:00:00Z",
              evidence_counts: { IMAGE: 1, VIDEO: 0, PDF: 0 },
              guest_receipt_warning: "Save this receipt now.",
            },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c-sub" },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const receipt = await intakeService.submitGrievanceAtomic({
      idempotencyKey: "idem-m6-1234",
      guestDraftToken: "gtok-1",
      payload: {
        draft_id: "d-1",
        title: "Water issue",
        description: "No drinking water for three days.",
        language: "en",
        category_id: "C003",
        accuracy_accepted: true,
        evidence_relevance_accepted: true,
        consequences_accepted: true,
      },
    });
    const headers = (fetchMock.mock.calls[0] as [string, RequestInit])[1].headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe("idem-m6-1234");
    expect(headers["X-Guest-Draft-Token"]).toBe("gtok-1");
    expect(receipt.public_reference).toBe("GRV-2026-ABCD1234");
  });

  it("escapes HTML safely in official receipt PDF and warns Guests without leaking officer identity", () => {
    const html = pdfExportService.buildReceiptHtml({
      public_reference: "GRV-2026-SAFE1234",
      submission_mode: "GUEST",
      status: "Submitted",
      title: "<script>alert(1)</script> Pipe leak",
      category_id: "C003",
      category_name: "Water Supply",
      department_name: "Water Dept",
      sla_days: 3,
      submitted_at: "2026-12-26T10:00:00Z",
      resolution_due_at: "2026-12-29T10:00:00Z",
      evidence_counts: { IMAGE: 2, VIDEO: 1, PDF: 1 },
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("2 image(s), 1 video(s), 1 PDF(s)");
    expect(html).toContain("later public tracking shows status only");
  });
});
