import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (k: string) => storage.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => {
      storage.set(k, v);
    }),
  },
}));

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => {}),
  deleteItemAsync: vi.fn(async () => {}),
}));

vi.mock("expo-print", () => ({
  printToFileAsync: vi.fn(async () => ({ uri: "file:///tmp/export.pdf" })),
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

import { citizenService } from "../services/citizenService";
import { draftStorageService } from "../services/draftStorageService";
import { pdfExportService } from "../services/pdfExportService";
import { isAllowedAsyncStorageKey } from "../services/secureTokenService";

describe("Phase M7 Citizen Workspace, Drafts & Public Tracker", () => {
  beforeEach(() => {
    storage.clear();
    vi.restoreAllMocks();
  });

  it("sanitizes spaced lowercase Grievance IDs on public-status lookup", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: "success",
            message: "ok",
            data: {
              public_reference: "GRV-2026-A1B2C3D4",
              status: "IN_PROGRESS",
              department_name: "Water Supply",
              category_name: "Drinking Water",
              submitted_at: "2026-12-26T10:00:00Z",
              resolution_due_at: "2026-12-29T10:00:00Z",
              timeline: [],
            },
            error_code: null,
            metadata: { timestamp: "", correlation_id: "c-pub" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await citizenService.fetchPublicStatus(" grv-2026-a1b2c3d4 ");
    const calledUrl = (fetchMock.mock.calls[0] as [string])[0];
    expect(calledUrl).toContain("/api/v1/grievances/GRV-2026-A1B2C3D4/public-status");
    expect(res.data?.public_reference).toBe("GRV-2026-A1B2C3D4");
  });

  it("stores offline citizen drafts strictly under the AsyncStorage allowlist and strips extra fields", async () => {
    const key = draftStorageService.keyForCitizen("cit-42");
    expect(isAllowedAsyncStorageKey(key)).toBe(true);

    await draftStorageService.saveDraft("cit-42", {
      localId: "d-1",
      citizenId: "cit-42",
      locale: "mr",
      title: "पाणी गळती",
      description: "मुख्य रस्त्यावर पाणी वाहत आहे.",
      updatedAt: "2026-12-26T10:00:00Z",
      idempotencyKey: "idem-d1",
      // @ts-expect-error testing runtime stripping of unexpected secret field
      password: "MUST_NOT_BE_STORED",
    });

    const raw = storage.get(key) ?? "";
    expect(raw).not.toContain("MUST_NOT_BE_STORED");
    const loaded = await draftStorageService.loadDrafts("cit-42");
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.title).toBe("पाणी गळती");

    await draftStorageService.removeDraft("cit-42", "d-1");
    expect(await draftStorageService.loadDrafts("cit-42")).toHaveLength(0);
  });

  it("HTML-escapes multi-select PDF export tables safely", () => {
    const html = pdfExportService.buildMultiExportHtml({
      generated_at: "2026-12-26T10:00:00Z",
      count: 1,
      privacy_note: "Public-safe summary only.",
      items: [
        {
          public_reference: "GRV-2026-X1",
          title: "<b>Road</b> damage",
          status: "SUBMITTED",
          department_name: "Roads",
          submitted_at: "2026-12-26T10:00:00Z",
        },
      ],
    });
    expect(html).not.toContain("<b>Road</b>");
    expect(html).toContain("&lt;b&gt;Road&lt;/b&gt;");
    expect(html).toContain("GRV-2026-X1");
  });
});
