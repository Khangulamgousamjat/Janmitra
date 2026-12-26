import AsyncStorage from "@react-native-async-storage/async-storage";
import { CITIZEN_DRAFT_KEY_PREFIX, type OfflineDraft } from "@janmitra/shared";

function draftStorageKey(citizenId: string): string {
  const safeId = citizenId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "anon";
  return `${CITIZEN_DRAFT_KEY_PREFIX}${safeId}_v1`;
}

/**
 * Local non-sensitive citizen draft storage (MOB-S01 / MOB-B11).
 * Strictly strips any unexpected sensitive fields — ZERO tokens, OTPs, passwords, or offline Grievance IDs!
 */
export const draftStorageService = {
  keyForCitizen(citizenId: string): string {
    return draftStorageKey(citizenId);
  },

  async loadDrafts(citizenId: string): Promise<OfflineDraft[]> {
    try {
      const raw = await AsyncStorage.getItem(draftStorageKey(citizenId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as OfflineDraft[]) : [];
    } catch {
      return [];
    }
  },

  async saveDraft(citizenId: string, draft: OfflineDraft): Promise<OfflineDraft[]> {
    const safeDraft: OfflineDraft = {
      localId: draft.localId,
      citizenId,
      locale: draft.locale,
      title: String(draft.title || "").slice(0, 200),
      description: String(draft.description || "").slice(0, 2000),
      categoryId: draft.categoryId,
      talukaCode: draft.talukaCode,
      address: draft.address ? String(draft.address).slice(0, 250) : undefined,
      landmark: draft.landmark ? String(draft.landmark).slice(0, 200) : undefined,
      updatedAt: draft.updatedAt || new Date().toISOString(),
      idempotencyKey: draft.idempotencyKey,
    };
    const existing = await this.loadDrafts(citizenId);
    const next = [safeDraft, ...existing.filter((d) => d.localId !== safeDraft.localId)].slice(0, 20);
    await AsyncStorage.setItem(draftStorageKey(citizenId), JSON.stringify(next));
    return next;
  },

  async removeDraft(citizenId: string, localId: string): Promise<OfflineDraft[]> {
    const existing = await this.loadDrafts(citizenId);
    const next = existing.filter((d) => d.localId !== localId);
    await AsyncStorage.setItem(draftStorageKey(citizenId), JSON.stringify(next));
    return next;
  },
};
